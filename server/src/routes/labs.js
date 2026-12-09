const express = require('express');
const Lab = require('../models/Lab');
const { optionalAuth } = require('../middleware/auth');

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

module.exports = router;