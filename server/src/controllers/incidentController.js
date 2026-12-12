const Incident = require('../models/Incident');
const { notFound, conflict } = require('../utils/httpErrors');

async function list(req, res) {
  const incidents = await Incident.find();
  res.json(incidents);
}

async function getById(req, res, next) {
  const incident = await Incident.findById(req.params.id);
  if (!incident) return next(notFound('Incident not found'));
  res.json(incident);
}

async function ack(req, res, next) {
  const incident = await Incident.findById(req.params.id);
  if (!incident) return next(notFound('Incident not found'));
  if (incident.status !== 'triggered') {
    return next(conflict(`Cannot acknowledge an incident with status "${incident.status}"`));
  }

  incident.set({ status: 'acknowledged', assignedTo: req.body.memberId });
  incident.events.push({ type: 'acknowledged', memberId: req.body.memberId, at: new Date() });
  await incident.save();
  res.json(incident);
}

async function resolve(req, res, next) {
  const incident = await Incident.findById(req.params.id);
  if (!incident) return next(notFound('Incident not found'));
  if (incident.status !== 'triggered' && incident.status !== 'acknowledged') {
    return next(conflict(`Cannot resolve an incident with status "${incident.status}"`));
  }

  incident.set({ status: 'resolved' });
  incident.events.push({ type: 'resolved', memberId: req.body.memberId, at: new Date() });
  await incident.save();
  res.json(incident);
}

module.exports = { list, getById, ack, resolve };
