const express = require('express');
const mongoose = require('mongoose');
const Lab = require('../models/Lab');
const { requireAuth, optionalAuth } = require('../middleware/auth');

const router = express.Router();
const STALE_MINUTES = 30;
const ALLOWED_EQUIPMENT = ['GPU', 'Printer', 'Mac'];

function escapeRegex(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function present(lab, user) {
  const freeSeats = lab.capacity - lab.occupied;
  const ageMs = Date.now() - lab.occupancyUpdatedAt.getTime();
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
    isMine: !!(user && lab.owner && String(lab.owner) === String(user.id)),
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

  const docs = await Lab.find(filter).sort({ name: 1 });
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

function findLabOr404(id, res) {
  if (!mongoose.isValidObjectId(id)) {
    res.status(404).json({ error: 'Lab not found.' });
    return null;
  }
  return Lab.findById(id).then((lab) => {
    if (!lab) res.status(404).json({ error: 'Lab not found.' });
    return lab;
  });
}

// POST /api/labs: create a lab (logged-in users)
router.post('/', requireAuth, async (req, res) => {
  const body = req.body || {};
  // Pick fields explicitly so clients can't set owner, occupied, etc.
  const lab = await Lab.create({
    name: body.name,
    building: body.building,
    capacity: Number(body.capacity),
    accessibleSeats: body.accessibleSeats === undefined ? 0 : Number(body.accessibleSeats),
    equipment: Array.isArray(body.equipment) ? body.equipment : [],
    occupied: 0,
    owner: req.user.id,
  });
  res.status(201).json(present(lab, req.user));
});

// PATCH /api/labs/:id/occupancy: report occupancy (logged-in users)
router.patch('/:id/occupancy', requireAuth, async (req, res) => {
  const lab = await findLabOr404(req.params.id, res);
  if (!lab) return;

  const occupied = Number((req.body || {}).occupied);
  if (!Number.isInteger(occupied) || occupied < 0) {
    return res.status(422).json({ error: 'Enter a whole number of occupied seats (0 or more).' });
  }
  if (occupied > lab.capacity) {
    return res.status(422).json({ error: `This lab only has ${lab.capacity} seats.` });
  }

  lab.occupied = occupied;
  lab.occupancyUpdatedAt = new Date();
  await lab.save();
  res.json(present(lab, req.user));
});

// DELETE /api/labs/:id: owner or admin only
router.delete('/:id', requireAuth, async (req, res) => {
  const lab = await findLabOr404(req.params.id, res);
  if (!lab) return;

  const isOwner = lab.owner && String(lab.owner) === String(req.user.id);
  if (!isOwner && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'You can only delete labs you created.' });
  }

  await lab.deleteOne();
  res.status(204).end();
});

// PATCH /api/labs/:id: edit lab details (owner or admin only)
router.patch('/:id', requireAuth, async (req, res) => {
  const lab = await findLabOr404(req.params.id, res);
  if (!lab) return;

  const isOwner = lab.owner && String(lab.owner) === String(req.user.id);
  if (!isOwner && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'You can only edit labs you created.' });
  }

  const body = req.body || {};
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

module.exports = router;