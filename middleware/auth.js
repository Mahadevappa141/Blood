const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'lifeline-dev-secret-change-in-production';

function signToken(user) {
  return jwt.sign(
    { id: user.id, role: user.role, bank_id: user.bank_id || null },
    JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function sanitizeUser(user) {
  if (!user) return null;
  const { password, ...rest } = user;
  return rest;
}

function extractToken(req) {
  const header = req.headers.authorization || '';
  if (header.startsWith('Bearer ')) {
    return header.slice(7).trim();
  }
  return null;
}

function requireAuth(role = null) {
  return (req, res, next) => {
    const token = extractToken(req);
    if (!token) {
      return res.status(401).json({ error: 'Authentication required. Please log in.' });
    }
    try {
      const payload = jwt.verify(token, JWT_SECRET);
      req.user = payload;
    } catch {
      return res.status(401).json({ error: 'Session expired or invalid token. Please log in again.' });
    }

    if (role && req.user.role !== role) {
      return res.status(403).json({ error: 'Access denied. Insufficient permissions for this action.' });
    }
    return next();
  };
}

function optionalAuth(req, _res, next) {
  const token = extractToken(req);
  if (token) {
    try {
      req.user = jwt.verify(token, JWT_SECRET);
    } catch {
      req.user = null;
    }
  }
  next();
}

module.exports = {
  signToken,
  sanitizeUser,
  requireAuth,
  optionalAuth
};
