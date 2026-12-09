const jwt = require('jsonwebtoken');

function getToken(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

// Requires a valid login token. Sets req.user = { id, role }.
function requireAuth(req, res, next) {
  const token = getToken(req);

  if (!token) {
    return res.status(401).json({ error: 'Please log in first.' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = { id: payload.id, role: payload.role };
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Your session is invalid or has expired.' });
  }
}

// Use after requireAuth: only allows the listed roles.
function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'You do not have permission to do that.' });
    }
    next();
  };
}

// Like requireAuth, but never blocks: lets us mark which labs are "mine".
function optionalAuth(req, res, next) {
  const token = getToken(req);
  if (token) {
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      req.user = { id: payload.id, role: payload.role };
    } catch (err) {
      // invalid token: treat as logged out
    }
  }
  next();
}

module.exports = { requireAuth, requireRole, optionalAuth };