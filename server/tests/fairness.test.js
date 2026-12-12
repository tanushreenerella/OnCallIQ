const { fairnessScores, suggestSwap } = require('../src/engine/fairness');

const members = ['a', 'b', 'c'].map((memberId) => ({ memberId }));
const page = (at, extra = {}) => ({ memberId: 'a', at: new Date(at), severity: 'high', ...extra });
const scoreOf = (...pages) => fairnessScores(pages, members).find((row) => row.memberId === 'a').score;

// 2026-01-05 is a Monday.
describe('fairnessScores', () => {
  test.each([
    ['weekday daytime', page('2026-01-05T12:00:00Z'), 1],
    ['21:59 is not night', page('2026-01-05T21:59:59Z'), 1],
    ['22:00 is night', page('2026-01-05T22:00:00Z'), 2],
    ['05:59 is night', page('2026-01-05T05:59:59Z'), 2],
    ['06:00 is not night', page('2026-01-05T06:00:00Z'), 1],
    ['Saturday', page('2026-01-03T12:00:00Z'), 1.5],
    ['Sunday', page('2026-01-04T12:00:00Z'), 1.5],
    ['critical', page('2026-01-05T12:00:00Z', { severity: 'critical' }), 2],
    ['escalated', page('2026-01-05T12:00:00Z', { escalated: true }), 1.5],
    ['all four multiply', page('2026-01-04T23:00:00Z', { severity: 'critical', escalated: true }), 9],
  ])('%s', (_name, input, expected) => {
    expect(scoreOf(input)).toBe(expected);
  });

  test('sums pages, keeps unpaged members at 0, sorts by score and ignores unknown members', () => {
    const rows = fairnessScores(
      [
        page('2026-01-05T12:00:00Z'),
        page('2026-01-05T23:00:00Z', { memberId: 'b' }),
        page('2026-01-05T12:00:00Z', { memberId: 'b' }),
        page('2026-01-05T12:00:00Z', { memberId: 'gone' }),
      ],
      members
    );
    expect(rows.map((r) => [r.memberId, r.pages, r.night, r.score])).toEqual([
      ['b', 2, 1, 3],
      ['a', 1, 0, 1],
      ['c', 0, 0, 0],
    ]);
  });
});

describe('suggestSwap', () => {
  // Daily from Monday 5 Jan: a, b, c, a, ...
  const rotation = { type: 'daily', startAt: '2026-01-05T00:00:00Z', memberOrder: ['a', 'b', 'c'] };
  const scores = [
    { memberId: 'a', score: 9 },
    { memberId: 'b', score: 3 },
    { memberId: 'c', score: 1 },
  ];
  const now = new Date('2026-01-05T12:00:00Z'); // a is on call right now
  const day = (d, hour = '00') => new Date(`2026-01-${d}T${hour}:00:00Z`);
  const leave = (memberId, from, to) => ({ memberId, kind: 'leave', from, to, createdAt: day('01') });
  const suggest = (overrides = [], rows = scores) => suggestSwap(rows, { rotation, overrides }, now);

  test("gives the most-loaded member's next shift, not the current one, to the least-loaded", () => {
    expect(suggest()).toEqual({ fromMemberId: 'a', toMemberId: 'c', from: day('08'), to: day('09') });
  });

  test('skips a candidate whose leave overlaps any part of the shift', () => {
    expect(suggest([leave('c', day('08', '20'), day('10'))]).toMemberId).toBe('b');
    expect(suggest([leave('c', day('09'), day('10'))]).toMemberId).toBe('c');
  });

  test("uses the turn after when the most-loaded member is away for the next one", () => {
    expect(suggest([leave('a', day('08'), day('09'))])).toMatchObject({ from: day('11'), to: day('12') });
  });

  test('an override edge in the middle of a shift does not split it', () => {
    const edges = [leave('b', day('05', '18'), day('08', '10'))];
    expect(suggest(edges)).toMatchObject({ toMemberId: 'c', from: day('08'), to: day('09') });
  });

  test('returns null when load is even, nobody is free, or there is no rotation', () => {
    expect(suggest([], scores.map((row) => ({ ...row, score: 2 })))).toBeNull();
    expect(suggest([leave('b', day('08'), day('09')), leave('c', day('08'), day('09'))])).toBeNull();
    expect(suggestSwap(scores, { rotation: null, overrides: [] }, now)).toBeNull();
  });

  test('members outside the rotation neither give nor take shifts', () => {
    const rows = [{ memberId: 'boss', score: 50 }, ...scores, { memberId: 'new', score: 0 }];
    expect(suggest([], rows)).toMatchObject({ fromMemberId: 'a', toMemberId: 'c' });
  });
});
