const { upcomingShifts } = require('./shifts');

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
  const shift = upcomingShifts(most.memberId, { rotation, overrides }, now).find((s) => !s.inProgress);
  if (!shift) return null;

  const least = inRotation
    .filter((row) => row.score < most.score && isFree(row.memberId, overrides, shift))
    .sort((a, b) => a.score - b.score)[0];
  if (!least) return null;

  return { fromMemberId: most.memberId, toMemberId: least.memberId, from: shift.from, to: shift.to };
}

module.exports = { fairnessScores, suggestSwap, WEIGHTS };
