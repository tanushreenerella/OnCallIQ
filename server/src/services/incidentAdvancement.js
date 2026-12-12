const Incident = require('../models/Incident');
const EscalationPolicy = require('../models/EscalationPolicy');
const Service = require('../models/Service');
const User = require('../models/User');
const advanceIncident = require('../engine/advanceIncident');
const { notify } = require('./notificationService');

async function notifyMember(memberId, teamId, incidentId, type, message) {
  if (!memberId) return;
  const user = await User.findOne({ memberId, teamId }).select('_id');
  if (user) await notify(user._id, { incidentId, type, message });
}

async function loadPolicy(incident) {
  if (incident.policyId) return EscalationPolicy.findById(incident.policyId);
  return EscalationPolicy.findOne({ teamId: incident.teamId }).sort({ version: -1 });
}

async function advanceAndPersist(incident, now = new Date()) {
  let current = incident;
  const currentTime = new Date(now);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const policy = await loadPolicy(current);
    const updated = advanceIncident(current, policy, currentTime);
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
    if (saved) {
      const escalations = updated.events.slice(oldEvents.length).filter((event) => event.type === 'escalated');
      if (escalations.length) {
        try {
          const service = await Service.findById(saved.serviceId).select('name');
          await Promise.all(
            escalations.map((event) =>
              notifyMember(
                event.note,
                saved.teamId,
                saved._id,
                'escalated',
                `${service ? service.name : 'An incident'} escalated to you.`
              )
            )
          );
        } catch (error) {
          console.error('Failed to notify escalated incident recipients', error);
        }
      }
      return saved;
    }
    current = await Incident.findById(current._id);
    if (!current) return null;
  }
  return current;
}

async function advanceOpenIncidents(now = new Date()) {
  const currentTime = new Date(now);
  const incidents = await Incident.find({
    status: 'triggered',
    escalateAt: { $lte: currentTime, $ne: null },
  });
  return Promise.all(incidents.map((incident) => advanceAndPersist(incident, currentTime)));
}

module.exports = { advanceAndPersist, advanceOpenIncidents, notifyMember };
