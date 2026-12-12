const advanceIncident = require('../engine/advanceIncident');
const { newIncidentFields } = require('./incidentFactory');

const MIN_MS = 60 * 1000;

// daysAgo and time (UTC) say when it fired; there is one on every day, so some
// always fall on a weekend. ack and resolve are minutes after firing. The demo
// policy escalates after 15 and 30 minutes, so a later ack means it escalated.
// No ack: everyone was paged and nobody answered.
const HISTORY = [
  { daysAgo: 13, time: '09:20', service: 'Payments', severity: 'high', ack: 6, resolve: 48 },
  { daysAgo: 13, time: '23:40', service: 'Database', severity: 'critical', ack: 4, resolve: 75 },
  { daysAgo: 12, time: '14:05', service: 'Auth', severity: 'medium', ack: 12, resolve: 40 },
  { daysAgo: 11, time: '02:30', service: 'Database', severity: 'critical', ack: 22, resolve: 110 },
  { daysAgo: 11, time: '16:45', service: 'Payments', severity: 'low', ack: 9, resolve: 30 },
  { daysAgo: 10, time: '11:10', service: 'Database', severity: 'high', ack: 8, resolve: 55 },
  { daysAgo: 9, time: '22:15', service: 'Auth', severity: 'high', ack: 19, resolve: 65 },
  { daysAgo: 8, time: '10:00', service: 'Payments', severity: 'medium', ack: 7, resolve: 35 },
  { daysAgo: 7, time: '03:50', service: 'Payments', severity: 'critical', ack: 3, resolve: 90 },
  { daysAgo: 7, time: '13:25', service: 'Database', severity: 'medium' },
  { daysAgo: 6, time: '15:30', service: 'Auth', severity: 'low', ack: 11, resolve: 25 },
  { daysAgo: 5, time: '04:10', service: 'Database', severity: 'critical', ack: 38, resolve: 140 },
  { daysAgo: 5, time: '17:20', service: 'Payments', severity: 'high', ack: 5, resolve: 42 },
  { daysAgo: 4, time: '12:35', service: 'Database', severity: 'high', ack: 13, resolve: 60 },
  { daysAgo: 3, time: '23:05', service: 'Database', severity: 'critical', ack: 4, resolve: 85 },
  { daysAgo: 3, time: '08:40', service: 'Auth', severity: 'medium', ack: 25, resolve: 70 },
  { daysAgo: 2, time: '05:15', service: 'Payments', severity: 'high' },
  { daysAgo: 2, time: '10:50', service: 'Database', severity: 'medium', ack: 10, resolve: 33 },
  { daysAgo: 1, time: '01:30', service: 'Auth', severity: 'critical', ack: 2, resolve: 50 },
];

function firedAtFor({ daysAgo, time }, now) {
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - daysAgo, hours, minutes)
  );
}

// 19 past incidents plus one that fired 3 minutes ago and is still waiting for
// an answer. `context` holds the team's documents: team, members, rotation,
// overrides, policy, services and users (whose ids sign the events).
function buildDemoIncidents({ services, users, ...context }, now) {
  const open = (spec, index, firedAt) =>
    newIncidentFields({
      ...context,
      service: services.find((service) => service.name === spec.service),
      severity: spec.severity,
      idempotencyKey: `demo-${index + 1}`,
      firedAt,
    });

  const history = HISTORY.map((spec, index) => {
    const firedAt = firedAtFor(spec, now);
    const after = (minutes) => new Date(firedAt.getTime() + minutes * MIN_MS);
    const opened = open(spec, index, firedAt);
    if (spec.ack == null) return advanceIncident(opened, context.policy, now);

    const incident = advanceIncident(opened, context.policy, after(spec.ack));
    const responder = users.find((user) => String(user.memberId) === String(incident.assignedTo));
    incident.events.push(
      { type: 'acknowledged', actor: responder._id, at: after(spec.ack), note: null },
      { type: 'resolved', actor: responder._id, at: after(spec.resolve), note: null }
    );
    return { ...incident, status: 'resolved', escalateAt: null };
  });

  const live = { service: 'Payments', severity: 'high' };
  return [...history, open(live, HISTORY.length, new Date(now.getTime() - 3 * MIN_MS))];
}

module.exports = { buildDemoIncidents };
