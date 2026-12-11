const { findCoverageGaps } = require('../src/engine/coverage');

describe('findCoverageGaps', () => {
  test('gap before rotation.startAt', () => {
    const rotation = {
      startAt: new Date('2026-01-02T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice', 'bob'],
    };

    const gaps = findCoverageGaps(
      { rotation, overrides: [] },
      new Date('2026-01-01T00:00:00.000Z'),
      new Date('2026-01-03T00:00:00.000Z')
    );

    expect(gaps).toEqual([
      { from: new Date('2026-01-01T00:00:00.000Z'), to: new Date('2026-01-02T00:00:00.000Z') },
    ]);
  });

  test('a leave window with nobody else to cover becomes a gap', () => {
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice'],
    };
    const overrides = [
      {
        memberId: 'alice',
        kind: 'leave',
        from: new Date('2026-01-01T06:00:00.000Z'),
        to: new Date('2026-01-01T12:00:00.000Z'),
        createdAt: new Date('2025-12-01T00:00:00.000Z'),
      },
    ];

    const gaps = findCoverageGaps(
      { rotation, overrides },
      new Date('2026-01-01T00:00:00.000Z'),
      new Date('2026-01-02T00:00:00.000Z')
    );

    expect(gaps).toEqual([
      { from: new Date('2026-01-01T06:00:00.000Z'), to: new Date('2026-01-01T12:00:00.000Z') },
    ]);
  });

  test('a swap partially fills what would otherwise be a longer gap', () => {
    const rotation = {
      startAt: new Date('2026-01-02T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice', 'bob'],
    };
    const overrides = [
      {
        memberId: 'zoe',
        kind: 'swap',
        from: new Date('2026-01-01T00:00:00.000Z'),
        to: new Date('2026-01-01T12:00:00.000Z'),
        createdAt: new Date('2025-12-01T00:00:00.000Z'),
      },
    ];

    const gaps = findCoverageGaps(
      { rotation, overrides },
      new Date('2026-01-01T00:00:00.000Z'),
      new Date('2026-01-03T00:00:00.000Z')
    );

    expect(gaps).toEqual([
      { from: new Date('2026-01-01T12:00:00.000Z'), to: new Date('2026-01-02T00:00:00.000Z') },
    ]);
  });

  test('fully covered range returns no gaps', () => {
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice'],
    };

    const gaps = findCoverageGaps(
      { rotation, overrides: [] },
      new Date('2026-01-01T00:00:00.000Z'),
      new Date('2026-01-02T00:00:00.000Z')
    );

    expect(gaps).toEqual([]);
  });

  test('empty memberOrder makes the whole queried range one gap', () => {
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: [],
    };

    const gaps = findCoverageGaps(
      { rotation, overrides: [] },
      new Date('2026-01-01T00:00:00.000Z'),
      new Date('2026-01-02T00:00:00.000Z')
    );

    expect(gaps).toEqual([
      { from: new Date('2026-01-01T00:00:00.000Z'), to: new Date('2026-01-02T00:00:00.000Z') },
    ]);
  });

  test('throws RangeError when to <= from', () => {
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice'],
    };

    expect(() =>
      findCoverageGaps(
        { rotation, overrides: [] },
        new Date('2026-01-02T00:00:00.000Z'),
        new Date('2026-01-01T00:00:00.000Z')
      )
    ).toThrow(RangeError);
  });

  test('throws RangeError when the range exceeds 90 days', () => {
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice'],
    };

    expect(() =>
      findCoverageGaps(
        { rotation, overrides: [] },
        new Date('2026-01-01T00:00:00.000Z'),
        new Date('2026-05-01T00:00:00.000Z')
      )
    ).toThrow(RangeError);
  });
});
