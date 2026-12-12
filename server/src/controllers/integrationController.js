const crypto = require('node:crypto');
const mongoose = require('mongoose');
const IntegrationKey = require('../models/IntegrationKey');
const Service = require('../models/Service');
const User = require('../models/User');
const { DEMO_EMAILS } = require('../config/demo');
const { hashApiKey } = require('../middleware/integrationApiKey');
const { createIncidentForAlert } = require('../services/alertIntake');
const { notFound, httpError } = require('../utils/httpErrors');
const pagination = require('../utils/pagination');

function keySummary(key) {
  return {
    _id: key._id,
    name: key.name,
    environment: key.environment,
    lastUsedAt: key.lastUsedAt,
    createdAt: key.createdAt,
  };
}

async function listKeys(req, res) {
  const { skip, limit } = pagination(req.query);
  const keys = await IntegrationKey.find({ teamId: req.user.teamId })
    .select('name environment lastUsedAt createdAt')
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();
  res.json(keys.map(keySummary));
}

async function createKey(req, res, next) {
  if (req.body.environment === 'sandbox') {
    const demoTeam = await User.exists({ teamId: req.user.teamId, email: { $in: DEMO_EMAILS } });
    if (!demoTeam) return next(httpError(403, 'Sandbox keys are restricted to the demo team'));
  }

  const rawKey = crypto.randomBytes(32).toString('hex');
  const key = await IntegrationKey.create({
    teamId: req.user.teamId,
    name: req.body.name,
    environment: req.body.environment,
    keyHash: hashApiKey(rawKey),
  });
  res.status(201).json({ ...keySummary(key), key: rawKey });
}

async function revokeKey(req, res, next) {
  if (!mongoose.isValidObjectId(req.params.id)) return next(notFound('Integration key not found'));
  const key = await IntegrationKey.findOneAndDelete({ _id: req.params.id, teamId: req.user.teamId });
  if (!key) return next(notFound('Integration key not found'));
  res.status(204).end();
}

async function receiveAlert(req, res, next) {
  const team = req.integrationTeam;
  const serviceSelector = mongoose.isValidObjectId(req.body.service)
    ? { _id: req.body.service }
    : { name: req.body.service };
  const service = await Service.findOne({ ...serviceSelector, ownerTeamId: team._id });
  if (!service) return next(notFound('Service not found for this team'));

  const { incident, duplicate } = await createIncidentForAlert({
    team,
    service,
    severity: req.body.severity,
    title: req.body.title,
    metadata: req.body.metadata,
    idempotencyKey: req.body.idempotencyKey,
    source: req.integrationKey.environment === 'sandbox' ? 'sandbox' : undefined,
  });

  res.status(200).json({
    incidentId: incident._id,
    status: incident.status,
    assignedTo: incident.assignedTo,
    duplicate,
  });
}

module.exports = { listKeys, createKey, revokeKey, receiveAlert };
