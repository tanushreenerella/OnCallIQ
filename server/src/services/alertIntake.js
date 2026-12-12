const Incident = require('../models/Incident');
const Rotation = require('../models/Rotation');
const Override = require('../models/Override');
const Member = require('../models/Member');
const EscalationPolicy = require('../models/EscalationPolicy');
const { newIncidentFields } = require('./incidentFactory');
const { notifyMember } = require('./incidentAdvancement');

async function createIncidentForAlert({ team, service, severity, idempotencyKey, firedAt = new Date(), source, title, metadata }) {
  const incidentKey = { teamId: team._id, idempotencyKey };
  const existing = await Incident.findOne(incidentKey);
  if (existing) return { incident: existing, duplicate: true };

  const [rotation, overrides, members, policy] = await Promise.all([
    Rotation.findOne({ teamId: team._id }),
    Override.find({ teamId: team._id }),
    Member.find({ teamId: team._id }),
    EscalationPolicy.findOne({ teamId: team._id }).sort({ version: -1 }),
  ]);

  const fields = newIncidentFields({
    team, service, members, rotation, overrides, policy, severity, idempotencyKey, firedAt,
  });
  if (source) fields.source = source;
  if (title) fields.title = title;
  if (metadata !== undefined) fields.metadata = metadata;

  let incident;
  let created = false;
  try {
    incident = await Incident.create(fields);
    created = true;
  } catch (error) {
    if (error.code !== 11000) throw error;
    incident = await Incident.findOne(incidentKey);
  }

  if (created && fields.assignedTo) {
    try {
      await notifyMember(
        fields.assignedTo,
        team._id,
        incident._id,
        'assigned',
        `${service.name} incident assigned to you.`
      );
    } catch (error) {
      console.error('Failed to notify assigned incident recipient', error);
    }
  }

  incident.events.sort((a, b) => new Date(a.at) - new Date(b.at));
  return { incident, duplicate: !created };
}

module.exports = { createIncidentForAlert };
