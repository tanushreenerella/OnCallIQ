const Incident = require('../models/Incident');
const EscalationPolicy = require('../models/EscalationPolicy');
const { notFound, conflict, httpError } = require('../utils/httpErrors');
const pagination = require('../utils/pagination');
const advanceIncident = require('../engine/advanceIncident');
const { slaStatus, SLA_TARGETS } = require('../engine/sla');

function presentIncident(incident) {
  const response = typeof incident.toObject === 'function' ? incident.toObject() : { ...incident };
  response.events.sort((a, b) => new Date(a.at) - new Date(b.at));
  response.sla = slaStatus(response, SLA_TARGETS, new Date());
  return response;
}

async function loadPolicy(incident) {
  if (incident.policyId) return EscalationPolicy.findById(incident.policyId);
  return EscalationPolicy.findOne({ teamId: incident.teamId }).sort({ version: -1 });
}

async function advanceAndPersist(incident) {
  let current = incident;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const policy = await loadPolicy(current);
    const updated = advanceIncident(current, policy, new Date());
    const oldEvents = current.events || [];
    const changed =
      updated.level !== current.level ||
      String(updated.assignedTo || '') !== String(current.assignedTo || '') ||
      String(updated.escalateAt || '') !== String(current.escalateAt || '') ||
      updated.events.length !== oldEvents.length ||
      updated.pagedMemberIds.length !== (current.pagedMemberIds || []).length;
    if (!changed) return current;

    const saved = await Incident.findOneAndUpdate(
      { _id: current._id, status: current.status, level: current.level },
      {
        $set: {
          assignedTo: updated.assignedTo,
          level: updated.level,
          escalateAt: updated.escalateAt,
          pagedMemberIds: updated.pagedMemberIds,
          events: updated.events,
        },
      },
      { new: true, runValidators: true }
    );
    if (saved) return saved;
    current = await Incident.findById(current._id);
    if (!current) return null;
  }
  return current;
}

async function listForQuery(filter, req, res) {
  const { skip, limit } = pagination(req.query);
  const incidents = await Incident.find(filter).skip(skip).limit(limit);
  const advanced = await Promise.all(incidents.map(advanceAndPersist));
  res.json(advanced.filter(Boolean).map(presentIncident));
}

async function list(req, res) {
  return listForQuery({}, req, res);
}

async function mine(req, res) {
  const memberId = req.user.memberId;
  if (!memberId) return res.json([]);
  return listForQuery({ teamId: req.user.teamId, pagedMemberIds: memberId }, req, res);
}

async function getById(req, res, next) {
  let incident = await Incident.findById(req.params.id);
  if (!incident) return next(notFound('Incident not found'));
  incident = await advanceAndPersist(incident);
  if (!incident) return next(notFound('Incident not found'));
  res.json(presentIncident(incident));
}

async function ack(req, res, next) {
  let incident = await Incident.findById(req.params.id);
  if (!incident) return next(notFound('Incident not found'));
  incident = await advanceAndPersist(incident);
  if (!incident) return next(notFound('Incident not found'));

  const memberId = req.user.memberId;
  const paged = (incident.pagedMemberIds || []).some((id) => String(id) === String(memberId));
  if (!memberId || !paged) return next(httpError(403, 'Only paged members can acknowledge this incident'));
  if (incident.status !== 'triggered') {
    return next(conflict(`Cannot acknowledge an incident with status "${incident.status}"`));
  }

  const now = new Date();
  const acknowledged = await Incident.findOneAndUpdate(
    { _id: incident._id, status: 'triggered', level: incident.level },
    {
      $set: { status: 'acknowledged', assignedTo: memberId, escalateAt: null },
      $push: { events: { type: 'acknowledged', actor: req.user._id, at: now, note: null } },
    },
    { new: true, runValidators: true }
  );
  if (!acknowledged) return next(conflict('Incident changed; retry the acknowledgement'));
  res.json(presentIncident(acknowledged));
}

async function resolve(req, res, next) {
  let incident = await Incident.findById(req.params.id);
  if (!incident) return next(notFound('Incident not found'));
  incident = await advanceAndPersist(incident);
  if (!incident) return next(notFound('Incident not found'));

  const memberId = req.user.memberId;
  const paged = memberId && (incident.pagedMemberIds || []).some((id) => String(id) === String(memberId));
  if (req.user.role !== 'admin' && !paged) {
    return next(httpError(403, 'Only paged members or admins can resolve this incident'));
  }
  if (incident.status !== 'triggered' && incident.status !== 'acknowledged') {
    return next(conflict(`Cannot resolve an incident with status "${incident.status}"`));
  }

  const now = new Date();
  const resolved = await Incident.findOneAndUpdate(
    { _id: incident._id, status: { $in: ['triggered', 'acknowledged'] }, level: incident.level },
    {
      $set: { status: 'resolved', escalateAt: null },
      $push: { events: { type: 'resolved', actor: req.user._id, at: now, note: null } },
    },
    { new: true, runValidators: true }
  );
  if (!resolved) return next(conflict('Incident changed; retry the resolution'));
  res.json(presentIncident(resolved));
}

async function addNote(req, res, next) {
  let incident = await Incident.findById(req.params.id);
  if (!incident) return next(notFound('Incident not found'));
  incident = await advanceAndPersist(incident);
  if (!incident) return next(notFound('Incident not found'));

  const updated = await Incident.findOneAndUpdate(
    { _id: incident._id },
    {
      $push: {
        events: { type: 'note', actor: req.user._id, at: new Date(), note: req.body.text },
      },
    },
    { new: true, runValidators: true }
  );
  if (!updated) return next(notFound('Incident not found'));
  res.json(presentIncident(updated));
}

module.exports = { list, mine, getById, ack, resolve, addNote };
