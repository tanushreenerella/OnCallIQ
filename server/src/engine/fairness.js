const { whoIsOnCall } = require('./resolver');
const { rotationBreakpoints, overrideBreakpoints, periodMs } = require('./coverage');

const WEIGHTS = Object.freeze({ night: 2, weekend: 1.5, critical: 2, escalated: 1.5 });

function pageFlags(page) {
  const at = new Date(page.at);
  const hour = at.getUTCHours();
  const day = at.getUTCDay();
  return {
    night: hour >= 22 || hour < 6,
    weekend: day === 0 || day === 6,
    critical: page.severity === 'critical',
    escalated: Boolean(page.escalated),
  };
}

// pages: [{ memberId, at, severity, escalated }]. A page starts at 1 and its
// weights multiply, so a critical page on a Sunday night counts 2 x 1.5 x 2 = 6.
// Returns one row per member, highest score first; ties keep the order of
// `members`. Pages to anyone not in `members` are ignored.
function fairnessScores(pages, members) {
  const rows = new Map(
    (members || []).map(({ memberId }) => [
      memberId,
      { memberId, pages: 0, night: 0, weekend: 0, critical: 0, escalated: 0, score: 0 },
    ])
  );

  (pages || []).forEach((page) => {
    const row = rows.get(page.memberId);
    if (!row) return;
    const flags = pageFlags(page);
    let weight = 1;
    Object.keys(WEIGHTS).forEach((key) => {
      if (!flags[key]) return;
      row[key] += 1;
      weight *= WEIGHTS[key];
    });
    row.pages += 1;
    row.score += weight;
  });

  return [...rows.values()].sort((a, b) => b.score - a.score);
}

// First shift that starts after `now`, looking two full rotation cycles ahead.
// A shift already in progress doesn't count, and a shift never runs past a
// rotation handover.
function nextShift(memberId, { rotation, overrides }, now) {
  const from = new Date(now);
  const start = new Date(rotation.startAt).getTime();
  const period = periodMs(rotation.type);
  const firstPeriod = Math.max(0, Math.ceil((from.getTime() - start) / period));
  const to = new Date(start + (firstPeriod + 2 * rotation.memberOrder.length) * period);

  const handovers = new Set(rotationBreakpoints(rotation, from, to));
  const points = [
    ...new Set([from.getTime(), to.getTime(), ...handovers, ...overrideBreakpoints(overrides, from, to)]),
  ].sort((a, b) => a - b);

  let shiftStart = null;
  for (const point of points) {
    const onCall = whoIsOnCall({ rotation, overrides }, new Date(point));
    const isOn = point < to.getTime() && onCall != null && onCall.memberId === memberId;

    if (shiftStart != null && (!isOn || handovers.has(point))) {
      if (shiftStart > from.getTime()) return { from: new Date(shiftStart), to: new Date(point) };
      shiftStart = null;
    }
    if (isOn && shiftStart == null) shiftStart = point;
  }
  return null;
}

function isFree(memberId, overrides, shift) {
  return !(overrides || []).some(
    (o) =>
      o.kind === 'leave' &&
      o.memberId === memberId &&
      new Date(o.from) < shift.to &&
      new Date(o.to) > shift.from
  );
}

// Moves the most-loaded member's next shift to the least-loaded member who has
// no leave during it. `scores` is fairnessScores() output. Only members in the
// rotation take part. Null when there is nothing to move or it wouldn't help.
function suggestSwap(scores, { rotation, overrides }, now) {
  if (!rotation) return null;
  const inRotation = (scores || [])
    .filter(({ memberId }) => rotation.memberOrder.includes(memberId))
    .sort((a, b) => b.score - a.score);
  if (inRotation.length < 2) return null;

  const [most] = inRotation;
  const shift = nextShift(most.memberId, { rotation, overrides }, now);
  if (!shift) return null;

  const least = inRotation
    .filter((row) => row.score < most.score && isFree(row.memberId, overrides, shift))
    .sort((a, b) => a.score - b.score)[0];
  if (!least) return null;

  return { fromMemberId: most.memberId, toMemberId: least.memberId, ...shift };
}

module.exports = { fairnessScores, suggestSwap, WEIGHTS };
