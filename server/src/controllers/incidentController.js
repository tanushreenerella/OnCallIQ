const Incident = require('../models/Incident');
const User = require('../models/User');
const Notification = require('../models/Notification');
const { notFound, conflict, httpError } = require('../utils/httpErrors');
const pagination = require('../utils/pagination');
const { advanceAndPersist } = require('../services/incidentAdvancement');
const { slaStatus, SLA_TARGETS } = require('../engine/sla');

async function findActorNames(incidents, teamId) {
  const actorIds = [...new Set(incidents.flatMap((incident) => incident.events.map((event) => event.actor && String(event.actor))).filter(Boolean))];
  if (actorIds.length === 0) return new Map();
  const users = await User.find({ _id: { $in: actorIds }, teamId }).select('_id name').lean();
  return new Map(users.map((user) => [String(user._id), user.name]));
}

async function presentIncident(incident, actorNames) {
  const response = typeof incident.toObject === 'function' ? incident.toObject() : { ...incident };
  const names = actorNames || await findActorNames([response], response.teamId);
  response.events = response.events.map((event) => ({
    ...event,
    actorName: event.actor ? names.get(String(event.actor)) || null : null,
  }));
  response.events.sort((a, b) => new Date(a.at) - new Date(b.at));
  response.sla = slaStatus(response, SLA_TARGETS, new Date());
  return response;
}

async function listForQuery(filter, req, res) {
  const { skip, limit } = pagination(req.query);
  const incidents = await Incident.find(filter).sort({ firedAt: -1 }).skip(skip).limit(limit);
  const advanced = await Promise.all(incidents.map((incident) => advanceAndPersist(incident)));
  const visible = advanced.filter(Boolean);
  const actorNames = await findActorNames(visible, req.user.teamId);
  res.json(await Promise.all(visible.map((incident) => presentIncident(incident, actorNames))));
}

// Admins see the whole team's incidents, engineers only those they were paged on.
async function list(req, res) {
  if (req.user.role !== 'admin') return mine(req, res);
  return listForQuery({ teamId: req.user.teamId }, req, res);
}

async function mine(req, res) {
  const memberId = req.user.memberId;
  if (!memberId) return res.json([]);
  return listForQuery({ teamId: req.user.teamId, pagedMemberIds: memberId }, req, res);
}

async function getById(req, res, next) {
  let incident = await Incident.findOne({ _id: req.params.id, teamId: req.user.teamId });
  if (!incident) return next(notFound('Incident not found'));
  incident = await advanceAndPersist(incident);
  if (!incident) return next(notFound('Incident not found'));
  res.json(await presentIncident(incident));
}

async function ack(req, res, next) {
  let incident = await Incident.findOne({ _id: req.params.id, teamId: req.user.teamId });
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
    { _id: incident._id, teamId: req.user.teamId, status: 'triggered', level: incident.level },
    {
      $set: { status: 'acknowledged', assignedTo: memberId, escalateAt: null },
      $push: { events: { type: 'acknowledged', actor: req.user._id, at: now, note: null } },
    },
    { new: true, runValidators: true }
  );
  if (!acknowledged) return next(conflict('Incident changed; retry the acknowledgement'));
  res.json(await presentIncident(acknowledged));
}

async function resolve(req, res, next) {
  let incident = await Incident.findOne({ _id: req.params.id, teamId: req.user.teamId });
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
    { _id: incident._id, teamId: req.user.teamId, status: { $in: ['triggered', 'acknowledged'] }, level: incident.level },
    {
      $set: { status: 'resolved', escalateAt: null },
      $push: { events: { type: 'resolved', actor: req.user._id, at: now, note: null } },
    },
    { new: true, runValidators: true }
  );
  if (!resolved) return next(conflict('Incident changed; retry the resolution'));
  res.json(await presentIncident(resolved));
}

async function addNote(req, res, next) {
  let incident = await Incident.findOne({ _id: req.params.id, teamId: req.user.teamId });
  if (!incident) return next(notFound('Incident not found'));
  incident = await advanceAndPersist(incident);
  if (!incident) return next(notFound('Incident not found'));

  const updated = await Incident.findOneAndUpdate(
    { _id: incident._id, teamId: req.user.teamId },
    {
      $push: {
        events: { type: 'note', actor: req.user._id, at: new Date(), note: req.body.text },
      },
    },
    { new: true, runValidators: true }
  );
  if (!updated) return next(notFound('Incident not found'));
  res.json(await presentIncident(updated));
}

async function listNotifications(req, res) {
  const filter = { userId: req.user._id };
  if (req.query.unread === 'true') filter.readAt = null;
  const { skip, limit } = pagination(req.query);
  const notifications = await Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit);
  res.json(notifications);
}

async function markNotificationsRead(req, res) {
  const now = new Date();
  const result = await Notification.updateMany(
    { userId: req.user._id, _id: { $in: req.body.notificationIds }, readAt: null },
    { $set: { readAt: now } }
  );
  res.json({ updated: result.modifiedCount });
}

module.exports = { list, mine, getById, ack, resolve, addNote, listNotifications, markNotificationsRead };
