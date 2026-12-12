const MS_PER_MINUTE = 60 * 1000;
const SLA_TARGETS = Object.freeze({ critical: 5, high: 15, medium: 30 });

function slaStatus(incident, targets, now) {
  const targetMin = targets[incident.severity];
  if (!Number.isFinite(targetMin) || !incident.firedAt) {
    return { ackDueAt: null, remainingMs: null, breached: false };
  }

  const ackDueAt = new Date(new Date(incident.firedAt).getTime() + targetMin * MS_PER_MINUTE);
  const events = incident.events || [];
  const settledEvent =
    events.find((event) => event.type === 'acknowledged') ||
    (incident.status === 'resolved' ? events.find((event) => event.type === 'resolved') : null);
  const evaluatedAt = settledEvent ? new Date(settledEvent.at) : new Date(now);
  const remainingMs = ackDueAt.getTime() - evaluatedAt.getTime();

  return { ackDueAt, remainingMs, breached: remainingMs < 0 };
}

module.exports = { slaStatus, SLA_TARGETS };
