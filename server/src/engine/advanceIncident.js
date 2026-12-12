function sameId(left, right) {
  if (left == null || right == null) return left == null && right == null;
  return String(left) === String(right);
}

function advanceIncident(incident, policy, now) {
  const source = typeof incident.toObject === 'function' ? incident.toObject() : incident;
  const updated = {
    ...source,
    level: Number.isInteger(source.level) ? source.level : 0,
    events: [...(source.events || [])],
    pagedMemberIds: [...(source.pagedMemberIds || [])],
    escalationTargets: [...(source.escalationTargets || [])],
    escalateAt: source.escalateAt ? new Date(source.escalateAt) : null,
  };
  const currentTime = new Date(now);

  if (updated.status !== 'triggered' || !policy || !updated.escalateAt) return updated;

  while (updated.escalateAt && updated.escalateAt <= currentTime) {
    const nextLevel = updated.level + 1;
    if (nextLevel >= policy.levels.length) {
      updated.escalateAt = null;
      break;
    }

    const dueAt = new Date(updated.escalateAt);
    updated.level = nextLevel;
    const targetMemberId = updated.escalationTargets[nextLevel] || null;
    updated.assignedTo = targetMemberId;
    if (targetMemberId && !updated.pagedMemberIds.some((id) => sameId(id, targetMemberId))) {
      updated.pagedMemberIds.push(targetMemberId);
      updated.events.push({
        type: 'escalated',
        actor: null,
        at: dueAt,
        note: String(targetMemberId),
      });
    }

    const timeout = policy.levels[nextLevel]?.timeoutMin;
    updated.escalateAt = Number.isFinite(timeout)
      ? new Date(dueAt.getTime() + timeout * 60 * 1000)
      : null;
  }

  return updated;
}

module.exports = advanceIncident;
