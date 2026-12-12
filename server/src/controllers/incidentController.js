const Incident = require('../models/Incident');
const { notFound, conflict } = require('../utils/httpErrors');
const pagination = require('../utils/pagination');

function sortEvents(incident) {
  incident.events.sort((a, b) => new Date(a.at) - new Date(b.at));
  return incident;
}

async function list(req, res) {
  const { skip, limit } = pagination(req.query);
  const incidents = await Incident.find().skip(skip).limit(limit);
  res.json(incidents.map(sortEvents));
}

async function getById(req, res, next) {
  const incident = await Incident.findById(req.params.id);
  if (!incident) return next(notFound('Incident not found'));
  res.json(sortEvents(incident));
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
  res.json(sortEvents(incident));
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
  res.json(sortEvents(incident));
}

module.exports = { list, getById, ack, resolve };
