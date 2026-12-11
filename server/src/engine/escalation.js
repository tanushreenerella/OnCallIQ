const { whoIsOnCall } = require('./resolver');

function addMinutes(date, minutes) {
  return new Date(date.getTime() + minutes * 60 * 1000);
}

function isOnLeaveAt(overrides, memberId, atTime) {
  return (overrides || []).some(
    (o) =>
      o.kind === 'leave' &&
      o.memberId === memberId &&
      atTime.getTime() >= new Date(o.from).getTime() &&
      atTime.getTime() < new Date(o.to).getTime()
  );
}

function resolvePrimary(rotation, overrides, firedAt) {
  const result = whoIsOnCall({ rotation, overrides }, firedAt);
  return result ? result.memberId : null;
}

// Walks memberOrder cyclically starting right after primary's position (or
// from the front, if there is no primary) and returns the first member who
// isn't on leave at firedAt. Leave status is evaluated at firedAt, the same
// instant used to resolve primary, not at the (later) time this level is
// actually paged.
function resolveSecondary(rotation, overrides, firedAt, primaryMemberId) {
  const memberOrder = rotation.memberOrder || [];
  const n = memberOrder.length;
  if (n === 0) return null;

  const primaryIndex = primaryMemberId == null ? -1 : memberOrder.indexOf(primaryMemberId);
  const start = primaryIndex === -1 ? 0 : primaryIndex + 1;

  for (let offset = 0; offset < n; offset++) {
    const candidate = memberOrder[(start + offset) % n];
    if (!isOnLeaveAt(overrides, candidate, firedAt)) {
      return candidate;
    }
  }

  return null;
}

function resolveManager(team) {
  return (team && team.managerId) || null;
}

function resolveTarget(role, { rotation, overrides, team, firedAt, primaryMemberId }) {
  if (role === 'primary') return resolvePrimary(rotation, overrides, firedAt);
  if (role === 'secondary') return resolveSecondary(rotation, overrides, firedAt, primaryMemberId);
  if (role === 'manager') return resolveManager(team);
  return null;
}

function simulateEscalation({ policy, rotation, overrides, team, firedAt, responseDelaysMin }) {
  const primaryMemberId = resolvePrimary(rotation, overrides, firedAt);
  const fired = new Date(firedAt);
  const delays = responseDelaysMin || {};

  const pages = [];
  const pagedMemberIds = new Set();
  let elapsedMin = 0;

  for (const level of policy.levels) {
    const pagedAt = addMinutes(fired, elapsedMin);
    const targetMemberId = resolveTarget(level.role, {
      rotation,
      overrides,
      team,
      firedAt,
      primaryMemberId,
    });

    if (targetMemberId == null || pagedMemberIds.has(targetMemberId)) {
      elapsedMin += level.timeoutMin;
      continue;
    }

    pages.push({ memberId: targetMemberId, role: level.role, pagedAt });
    pagedMemberIds.add(targetMemberId);

    const delay = delays[targetMemberId];
    if (delay != null && delay < level.timeoutMin) {
      return {
        pages,
        status: 'acknowledged',
        ackedBy: targetMemberId,
        ackedAt: addMinutes(pagedAt, delay),
        timeToAckMin: delay,
      };
    }

    elapsedMin += level.timeoutMin;
  }

  if (pages.length === 0) {
    return { pages, status: 'no_coverage', ackedBy: null, ackedAt: null, timeToAckMin: null };
  }

  return { pages, status: 'unacknowledged', ackedBy: null, ackedAt: null, timeToAckMin: null };
}

module.exports = { simulateEscalation };
