const { whoIsOnCall } = require('./resolver');

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_RANGE_MS = 90 * DAY_MS;

function periodMs(type) {
  return type === 'weekly' ? 7 * DAY_MS : DAY_MS;
}

// Rotation handover instants strictly inside (from, to): rotation.startAt
// itself (the null -> scheduled transition) plus every later period boundary.
function rotationBreakpoints(rotation, from, to) {
  const memberOrder = (rotation && rotation.memberOrder) || [];
  if (memberOrder.length === 0) return [];

  const start = new Date(rotation.startAt).getTime();
  const period = periodMs(rotation.type);

  const points = [];
  let k = Math.max(0, Math.ceil((from.getTime() - start) / period));
  let bp = start + k * period;
  while (bp < to.getTime()) {
    if (bp > from.getTime()) points.push(bp);
    k += 1;
    bp = start + k * period;
  }
  return points;
}

// Override from/to edges strictly inside (from, to): leave edges change who
// the rotation skips to, swap edges change who the override itself covers.
function overrideBreakpoints(overrides, from, to) {
  const points = [];
  (overrides || []).forEach((o) => {
    const f = new Date(o.from).getTime();
    const t = new Date(o.to).getTime();
    if (f > from.getTime() && f < to.getTime()) points.push(f);
    if (t > from.getTime() && t < to.getTime()) points.push(t);
  });
  return points;
}

function findCoverageGaps({ rotation, overrides }, from, to) {
  const fromDate = new Date(from);
  const toDate = new Date(to);

  if (toDate.getTime() <= fromDate.getTime()) {
    throw new RangeError('to must be after from');
  }
  if (toDate.getTime() - fromDate.getTime() > MAX_RANGE_MS) {
    throw new RangeError('range must not exceed 90 days');
  }

  const breakpoints = Array.from(
    new Set([
      fromDate.getTime(),
      toDate.getTime(),
      ...rotationBreakpoints(rotation, fromDate, toDate),
      ...overrideBreakpoints(overrides, fromDate, toDate),
    ])
  ).sort((a, b) => a - b);

  const gaps = [];
  let openGapStart = null;

  for (let i = 0; i < breakpoints.length - 1; i++) {
    const segStart = breakpoints[i];
    const isGap = whoIsOnCall({ rotation, overrides }, new Date(segStart)) == null;

    if (isGap) {
      if (openGapStart == null) openGapStart = segStart;
    } else if (openGapStart != null) {
      gaps.push({ from: new Date(openGapStart), to: new Date(segStart) });
      openGapStart = null;
    }
  }

  if (openGapStart != null) {
    gaps.push({ from: new Date(openGapStart), to: new Date(breakpoints[breakpoints.length - 1]) });
  }

  return gaps;
}

module.exports = { findCoverageGaps, rotationBreakpoints, overrideBreakpoints, periodMs };
