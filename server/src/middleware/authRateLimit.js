const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

const shared = { standardHeaders: 'draft-8', legacyHeaders: false };

// Only failed attempts count, so normal sign-ins never lock anyone out.
const loginRateLimit = rateLimit({
  ...shared,
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  message: { error: 'Too many failed sign-in attempts. Please try again in 15 minutes.' },
});

const signupRateLimit = rateLimit({
  ...shared,
  windowMs: 60 * 60 * 1000,
  limit: 10,
  message: { error: 'Too many sign-up attempts. Please try again later.' },
});

const passwordChangeRateLimit = rateLimit({
  ...shared,
  windowMs: 15 * 60 * 1000,
  limit: 5,
  keyGenerator: (req) => `${req.user._id || req.user.id}:${ipKeyGenerator(req.ip)}`,
  message: { error: 'Too many password change attempts. Please try again in 15 minutes.' },
});

module.exports = { loginRateLimit, signupRateLimit, passwordChangeRateLimit };
