const { rateLimit } = require('express-rate-limit');

module.exports = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many incident requests. Please try again shortly.' },
});
