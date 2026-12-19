const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

// Every route in this file is admin only
router.use(requireAuth, requireRole('admin'));

const CREATABLE_ROLES = ['student', 'engineer'];

function publicUser(user) {
  return { id: user._id, name: user.name, email: user.email, role: user.role };
}

// GET /api/users?role=engineer
router.get('/', async (req, res) => {
  const filter = {};
  if (req.query.role) filter.role = String(req.query.role);

  const users = await User.find(filter).sort({ name: 1 });
  res.json({ users: users.map(publicUser) });
});

// POST /api/users: create a student or lab engineer account
router.post('/', async (req, res) => {
  const body = req.body || {};
  const name = String(body.name || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const role = String(body.role || '');

  if (!name || !email || !password) {
    return res.status(422).json({ error: 'Name, email and password are required.' });
  }
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    return res.status(422).json({ error: 'Enter a valid email address.' });
  }
  if (password.length < 8) {
    return res.status(422).json({ error: 'Password must be at least 8 characters.' });
  }
  if (!CREATABLE_ROLES.includes(role)) {
    return res.status(422).json({ error: 'Role must be student or engineer.' });
  }

  const existing = await User.findOne({ email });
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }

  const user = await User.create({
    name,
    email,
    role,
    passwordHash: await bcrypt.hash(password, 10),
  });
  res.status(201).json({ user: publicUser(user) });
});

module.exports = router;