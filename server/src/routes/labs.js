const express = require('express');
const mongoose = require('mongoose');
const Lab = require('../models/Lab');
const User = require('../models/User');
const OccupancyLog = require('../models/OccupancyLog');
const ResourceLog = require('../models/ResourceLog');
const { requireAuth, requireRole, optionalAuth } = require('../middleware/auth');

const router = express.Router();
const STALE_MINUTES = 30;
const ALLOWED_EQUIPMENT = ['GPU', 'Printer', 'Mac'];

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// The assigned engineer's id as a string, whether or not the field is populated
function engineerId(lab) {
  if (!lab.engineer) return null;
  return String(lab.engineer._id || lab.engineer);
}

function isAssignedEngineer(lab, user) {
  return user.role === 'engineer' && engineerId(lab) === String(user.id);
}

function present(lab, user) {
  const freeSeats = lab.capacity - lab.occupied;
  const ageMs = Date.now() - lab.occupancyUpdatedAt.getTime();
  const assigned = lab.engineer && lab.engineer.name ? lab.engineer : null;

  return {
    id: lab._id,
    name: lab.name,
    building: lab.building,
    capacity: lab.capacity,
    occupied: lab.occupied,
    freeSeats,
    accessibleSeats: lab.accessibleSeats,
    freeAccessibleSeats: Math.min(lab.accessibleSeats, freeSeats),
    equipment: lab.equipment,
    occupancyUpdatedAt: lab.occupancyUpdatedAt,
    isStale: ageMs > STALE_MINUTES * 60 * 1000,
    engineer: assigned ? { id: String(assigned._id), name: assigned.name } : null,
    canReportOccupancy: !!user && isAssignedEngineer(lab, user),
    canEditResources: !!user && isAssignedEngineer(lab, user),
  };
}

// GET /api/labs?q=&equipment=GPU,Printer&accessible=true&fresh=true
router.get('/', optionalAuth, async (req, res) => {
  const filter = {};

  const q = String(req.query.q || '').trim();
  if (q) {
    const pattern = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ name: pattern }, { building: pattern }];
  }

  const equipment = String(req.query.equipment || '')
    .split(',')
    .map((e) => e.trim())
    .filter(Boolean);
  if (equipment.some((e) => !ALLOWED_EQUIPMENT.includes(e))) {
    return res.status(400).json({ error: 'Unknown equipment filter.' });
  }
  if (equipment.length) filter.equipment = { $all: equipment };

  if (req.query.fresh === 'true') {
    filter.occupancyUpdatedAt = {
      $gte: new Date(Date.now() - STALE_MINUTES * 60 * 1000),
    };
  }

  const docs = await Lab.find(filter).sort({ name: 1 }).populate('engineer', 'name');
  let labs = docs.map((d) => present(d, req.user));

  if (req.query.accessible === 'true') {
    labs = labs.filter((l) => l.freeAccessibleSeats > 0);
  }

  const summary = {
    labCount: labs.length,
    totalFreeSeats: labs.reduce((sum, l) => sum + l.freeSeats, 0),
  };

  res.json({ labs, summary });
});

// Loads a lab with its engineer's name, or sends 404 and returns null
function findLabOr404(id, res) {
  if (!mongoose.isValidObjectId(id)) {
    res.status(404).json({ error: 'Lab not found.' });
    return null;
  }
  return Lab.findById(id)
    .populate('engineer', 'name')
    .then((lab) => {
      if (!lab) res.status(404).json({ error: 'Lab not found.' });
      return lab;
    });
}

// POST /api/labs: admin creates a lab
router.post('/', requireAuth, requireRole('admin'), async (req, res) => {
  const body = req.body || {};
  const capacity = Number(body.capacity);
  const accessibleSeats = body.accessibleSeats === undefined ? 0 : Number(body.accessibleSeats);

  if (accessibleSeats > capacity) {
    return res.status(422).json({ error: 'Accessible seats cannot exceed capacity.' });
  }

  const lab = await Lab.create({
    name: body.name,
    building: body.building,
    capacity,
    accessibleSeats,
    equipment: Array.isArray(body.equipment) ? body.equipment : [],
    occupied: 0,
  });
  res.status(201).json(present(lab, req.user));
});

// PATCH /api/labs/:id: admin edits lab name, building, and other identity fields
router.patch('/:id', requireAuth, requireRole('admin'), async (req, res) => {
  const lab = await findLabOr404(req.params.id, res);
  if (!lab) return;

  const body = req.body || {};
  if (body.capacity !== undefined && Number(body.capacity) < lab.occupied) {
    return res.status(422).json({ error: `Capacity cannot be below the current ${lab.occupied} occupied seats.` });
  }

  if (body.name !== undefined) lab.name = body.name;
  if (body.building !== undefined) lab.building = body.building;
  if (body.capacity !== undefined) lab.capacity = Number(body.capacity);
  if (body.accessibleSeats !== undefined) lab.accessibleSeats = Number(body.accessibleSeats);
  if (body.equipment !== undefined) {
    lab.equipment = Array.isArray(body.equipment) ? body.equipment : [];
  }

  await lab.save();
  res.json(present(lab, req.user));
});

// DELETE /api/labs/:id: admin deletes a lab and its logs
router.delete('/:id', requireAuth, requireRole('admin'), async (req, res) => {
  const lab = await findLabOr404(req.params.id, res);
  if (!lab) return;

  await OccupancyLog.deleteMany({ lab: lab._id });
  await ResourceLog.deleteMany({ lab: lab._id });
  await lab.deleteOne();
  res.status(204).end();
});

// PUT /api/labs/:id/engineer: admin assigns one lab engineer (or null to unassign)
router.put('/:id/engineer', requireAuth, requireRole('admin'), async (req, res) => {
  const lab = await findLabOr404(req.params.id, res);
  if (!lab) return;

  const body = req.body || {};
  if (body.engineerId === undefined) {
    return res.status(422).json({ error: 'Send an engineerId, or null to unassign.' });
  }

  if (body.engineerId === null || body.engineerId === '') {
    lab.engineer = null;
  } else {
    if (!mongoose.isValidObjectId(body.engineerId)) {
      return res.status(422).json({ error: 'Choose a valid lab engineer.' });
    }
    const engineer = await User.findById(body.engineerId);
    if (!engineer || engineer.role !== 'engineer') {
      return res.status(422).json({ error: 'Choose a valid lab engineer.' });
    }
    lab.engineer = engineer._id;
  }

  await lab.save();
  await lab.populate('engineer', 'name');
  res.json(present(lab, req.user));
});

// PATCH /api/labs/:id/occupancy: only the assigned lab engineer can report
router.patch('/:id/occupancy', requireAuth, requireRole('engineer'), async (req, res) => {
  const lab = await findLabOr404(req.params.id, res);
  if (!lab) return;

  if (!isAssignedEngineer(lab, req.user)) {
    return res.status(403).json({ error: 'You are not the lab engineer for this lab.' });
  }

  const occupied = Number((req.body || {}).occupied);
  if (!Number.isInteger(occupied) || occupied < 0) {
    return res.status(422).json({ error: 'Enter a whole number of occupied seats (0 or more).' });
  }
  if (occupied > lab.capacity) {
    return res.status(422).json({ error: `This lab only has ${lab.capacity} seats.` });
  }

  const previousOccupied = lab.occupied;
  lab.occupied = occupied;
  lab.occupancyUpdatedAt = new Date();
  await lab.save();

  await OccupancyLog.create({
    lab: lab._id,
    engineer: req.user.id,
    previousOccupied,
    newOccupied: occupied,
  });

  res.json(present(lab, req.user));
});

// PATCH /api/labs/:id/resources: assigned lab engineer updates equipment, capacity, accessible seats
router.patch('/:id/resources', requireAuth, requireRole('engineer'), async (req, res) => {
  const lab = await findLabOr404(req.params.id, res);
  if (!lab) return;

  if (!isAssignedEngineer(lab, req.user)) {
    return res.status(403).json({ error: 'You are not the lab engineer for this lab.' });
  }

  const body = req.body || {};
  const capacity = body.capacity === undefined ? lab.capacity : Number(body.capacity);
  const accessibleSeats = body.accessibleSeats === undefined ? lab.accessibleSeats : Number(body.accessibleSeats);
  const equipment = body.equipment === undefined ? [...lab.equipment] : body.equipment;

  if (!Number.isInteger(capacity) || capacity < 1) {
    return res.status(422).json({ error: 'Capacity must be a whole number of at least 1.' });
  }
  if (capacity < lab.occupied) {
    return res.status(422).json({ error: `Capacity cannot be below the current ${lab.occupied} occupied seats.` });
  }
  if (!Number.isInteger(accessibleSeats) || accessibleSeats < 0 || accessibleSeats > capacity) {
    return res.status(422).json({ error: 'Accessible seats must be between 0 and the capacity.' });
  }
  if (!Array.isArray(equipment) || equipment.some((e) => !ALLOWED_EQUIPMENT.includes(e))) {
    return res.status(422).json({ error: 'Equipment must be a list of GPU, Printer, or Mac.' });
  }

  const newEquipment = [...new Set(equipment)];
  const changes = {};

  if (capacity !== lab.capacity) {
    changes.capacity = { from: lab.capacity, to: capacity };
  }
  if (accessibleSeats !== lab.accessibleSeats) {
    changes.accessibleSeats = { from: lab.accessibleSeats, to: accessibleSeats };
  }
  if ([...lab.equipment].sort().join(',') !== [...newEquipment].sort().join(',')) {
    changes.equipment = { from: [...lab.equipment], to: newEquipment };
  }

  if (Object.keys(changes).length === 0) {
    return res.json(present(lab, req.user));
  }

  lab.capacity = capacity;
  lab.accessibleSeats = accessibleSeats;
  lab.equipment = newEquipment;
  await lab.save();

  await ResourceLog.create({
    lab: lab._id,
    engineer: req.user.id,
    changes,
  });

  res.json(present(lab, req.user));
});

// GET /api/labs/:id/history: occupancy history, for admin or the assigned engineer
router.get('/:id/history', requireAuth, requireRole('admin', 'engineer'), async (req, res) => {
  const lab = await findLabOr404(req.params.id, res);
  if (!lab) return;

  if (req.user.role === 'engineer' && !isAssignedEngineer(lab, req.user)) {
    return res.status(403).json({ error: 'You are not the lab engineer for this lab.' });
  }

  const logs = await OccupancyLog.find({ lab: lab._id })
    .sort({ changedAt: -1 })
    .limit(50)
    .populate('engineer', 'name');

  res.json({
    logs: logs.map((log) => ({
      id: log._id,
      previousOccupied: log.previousOccupied,
      newOccupied: log.newOccupied,
      changedAt: log.changedAt,
      engineer: log.engineer ? { id: String(log.engineer._id), name: log.engineer.name } : null,
    })),
  });
});

// GET /api/labs/:id/resource-history: resource changes, for admin or the assigned engineer
router.get('/:id/resource-history', requireAuth, requireRole('admin', 'engineer'), async (req, res) => {
  const lab = await findLabOr404(req.params.id, res);
  if (!lab) return;

  if (req.user.role === 'engineer' && !isAssignedEngineer(lab, req.user)) {
    return res.status(403).json({ error: 'You are not the lab engineer for this lab.' });
  }

  const logs = await ResourceLog.find({ lab: lab._id })
    .sort({ changedAt: -1 })
    .limit(50)
    .populate('engineer', 'name');

  res.json({
    logs: logs.map((log) => ({
      id: log._id,
      changes: log.changes,
      changedAt: log.changedAt,
      engineer: log.engineer ? { id: String(log.engineer._id), name: log.engineer.name } : null,
    })),
  });
});

module.exports = router;