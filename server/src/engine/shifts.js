const { whoIsOnCall } = require('./resolver');
const { rotationBreakpoints, overrideBreakpoints, periodMs } = require('./coverage');

const MIN_HORIZON_MS = 90 * 24 * 60 * 60 * 1000;

// Looks ahead 90 days or two full rotation cycles, whichever is longer, and
// ends on a handover so the last shift isn't cut short.
function horizon(rotation, from) {
  if (!rotation) return new Date(from.getTime() + MIN_HORIZON_MS);
  const start = new Date(rotation.startAt).getTime();
  const period = periodMs(rotation.type);
  const span = Math.max(MIN_HORIZON_MS, 2 * rotation.memberOrder.length * period);
  const target = Math.max(from.getTime(), start) + span;
  return new Date(start + Math.ceil((target - start) / period) * period);
}

// The member's shifts from `now` on, soonest first. A shift never runs past a
// rotation handover. One already running has inProgress: true and from = now.
function upcomingShifts(memberId, { rotation, overrides }, now) {
  const from = new Date(now);
  const to = horizon(rotation, from);
  const handovers = new Set(rotationBreakpoints(rotation, from, to));
  const points = [
    ...new Set([from.getTime(), to.getTime(), ...handovers, ...overrideBreakpoints(overrides, from, to)]),
  ].sort((a, b) => a - b);

  const shifts = [];
  let shiftStart = null;
  for (const point of points) {
    const onCall = whoIsOnCall({ rotation, overrides }, new Date(point));
    const isOn = point < to.getTime() && onCall != null && onCall.memberId === memberId;

    if (shiftStart != null && (!isOn || handovers.has(point))) {
      shifts.push({
        from: new Date(shiftStart),
        to: new Date(point),
        inProgress: shiftStart === from.getTime(),
      });
      shiftStart = null;
    }
    if (isOn && shiftStart == null) shiftStart = point;
  }
  return shifts;
}

module.exports = { upcomingShifts };
