const crypto = require('node:crypto');
const IntegrationKey = require('../models/IntegrationKey');
const Team = require('../models/Team');
const User = require('../models/User');
const { DEMO_EMAILS } = require('../config/demo');
const { httpError } = require('../utils/httpErrors');

function hashApiKey(key) {
  return crypto.createHash('sha256').update(key, 'utf8').digest('hex');
}

async function authenticateIntegrationKey(req, res, next) {
  const rawKey = req.get('X-API-Key');
  if (!rawKey) return next(httpError(401, 'A valid X-API-Key header is required'));

  const key = await IntegrationKey.findOne({ keyHash: hashApiKey(rawKey) }).select('+keyHash');
  if (!key) return next(httpError(401, 'A valid X-API-Key header is required'));

  const team = await Team.findById(key.teamId);
  if (!team) return next(httpError(401, 'A valid X-API-Key header is required'));

  if (key.environment === 'sandbox') {
    const demoTeam = await User.exists({ teamId: key.teamId, email: { $in: DEMO_EMAILS } });
    if (!demoTeam) return next(httpError(403, 'Sandbox keys are restricted to the demo team'));
  }

  await IntegrationKey.updateOne({ _id: key._id }, { $set: { lastUsedAt: new Date() } });
  req.integrationKey = key;
  req.integrationTeam = team;
  next();
}

module.exports = { hashApiKey, authenticateIntegrationKey };
