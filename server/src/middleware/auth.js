const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { isDisabledDemoAccount } = require('../config/demo');

const COOKIE_NAME = 'oncalliq_token';

async function authenticate(req, res, next) {
  const token = req.cookies && req.cookies[COOKIE_NAME];
  if (!token) return res.status(401).json({ error: 'Authentication required' });

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub)
      .select('name email role memberId teamId')
      .lean();
    if (!user || isDisabledDemoAccount(user.email)) return res.status(401).json({ error: 'Authentication required' });
    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ error: 'Authentication required' });
  }
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user?.role)) {
      return res.status(403).json({ error: `Requires role: ${roles.join(' or ')}` });
    }
    return next();
  };
}

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
  };
}

module.exports = { COOKIE_NAME, authenticate, requireRole, cookieOptions };
