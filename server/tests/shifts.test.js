const { upcomingShifts } = require('../src/engine/shifts');

const day = (d, hour = '00') => new Date(`2026-01-${d}T${hour}:00:00Z`);
const rotation = { type: 'daily', startAt: day('05'), memberOrder: ['a', 'b'] };
const now = day('05', '12');

test('lists the running shift first, then later ones, split at handovers', () => {
  expect(upcomingShifts('a', { rotation, overrides: [] }, now).slice(0, 2)).toEqual([
    { from: now, to: day('06'), inProgress: true },
    { from: day('07'), to: day('08'), inProgress: false },
  ]);
});

test('follows swaps and leave', () => {
  const overrides = [
    { memberId: 'a', kind: 'swap', from: day('06', '10'), to: day('06', '14'), createdAt: now },
    { memberId: 'a', kind: 'leave', from: day('07'), to: day('08'), createdAt: now },
  ];
  const shifts = upcomingShifts('a', { rotation, overrides }, now);
  expect(shifts[1]).toEqual({ from: day('06', '10'), to: day('06', '14'), inProgress: false });
  expect(shifts[2].from).toEqual(day('09'));
});

test('without a rotation only swaps count', () => {
  const swap = { memberId: 'a', kind: 'swap', from: day('06'), to: day('07'), createdAt: now };
  expect(upcomingShifts('a', { rotation: null, overrides: [swap] }, now)).toHaveLength(1);
  expect(upcomingShifts('b', { rotation: null, overrides: [swap] }, now)).toEqual([]);
});
