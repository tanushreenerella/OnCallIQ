const DAY_MS = 24 * 60 * 60 * 1000;

function periodMs(type) {
  return type === 'weekly' ? 7 * DAY_MS : DAY_MS;
}

function coerceDate(value) {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) {
    throw new TypeError('atTime must be a valid Date');
  }
  return d;
}

function isActive(override, atTime) {
  const from = new Date(override.from).getTime();
  const to = new Date(override.to).getTime();
  const t = atTime.getTime();
  return t >= from && t < to;
}

// Ties on createdAt are broken by memberId (lexicographically greater wins),
// so the result never depends on the input array's order.
function pickLatest(candidates) {
  return candidates.reduce((winner, candidate) => {
    const winnerCreatedAt = new Date(winner.createdAt).getTime();
    const candidateCreatedAt = new Date(candidate.createdAt).getTime();
    if (candidateCreatedAt > winnerCreatedAt) return candidate;
    if (candidateCreatedAt < winnerCreatedAt) return winner;
    return candidate.memberId > winner.memberId ? candidate : winner;
  });
}

function resolveSwap(overrides, atTime) {
  const swaps = overrides.filter((o) => o.kind === 'swap' && isActive(o, atTime));
  if (swaps.length === 0) return null;
  return pickLatest(swaps);
}

function isOnLeave(overrides, memberId, atTime) {
  return overrides.some(
    (o) => o.kind === 'leave' && o.memberId === memberId && isActive(o, atTime)
  );
}

function resolveRotation(rotation, overrides, atTime) {
  if (!rotation) return null;
  const { startAt, type, memberOrder } = rotation;

  if (!memberOrder || memberOrder.length === 0) return null;

  const start = new Date(startAt);
  if (atTime.getTime() < start.getTime()) return null;

  const n = memberOrder.length;
  const elapsed = atTime.getTime() - start.getTime();
  const periodIndex = Math.floor(elapsed / periodMs(type));
  const scheduledIndex = periodIndex % n;
  const scheduledMemberId = memberOrder[scheduledIndex];

  if (!isOnLeave(overrides, scheduledMemberId, atTime)) {
    return { memberId: scheduledMemberId, source: 'rotation' };
  }

  for (let offset = 1; offset < n; offset++) {
    const candidate = memberOrder[(scheduledIndex + offset) % n];
    if (!isOnLeave(overrides, candidate, atTime)) {
      return { memberId: candidate, source: 'rotation', coveredFor: scheduledMemberId };
    }
  }

  return null;
}

function whoIsOnCall({ rotation, overrides }, atTime) {
  const t = coerceDate(atTime);
  const activeOverrides = overrides || [];

  const swap = resolveSwap(activeOverrides, t);
  if (swap) {
    return { memberId: swap.memberId, source: 'override' };
  }

  return resolveRotation(rotation, activeOverrides, t);
}

module.exports = { whoIsOnCall, isOnLeave };
