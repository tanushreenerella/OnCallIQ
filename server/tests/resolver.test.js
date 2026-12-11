const { whoIsOnCall } = require('../src/engine/resolver');

const DAY_MS = 24 * 60 * 60 * 1000;

describe('whoIsOnCall', () => {
  test('exact handover boundary resolves to the new member, not the old one', () => {
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice', 'bob', 'carol'],
    };

    const justBeforeHandover = new Date(rotation.startAt.getTime() + DAY_MS - 1);
    const atHandover = new Date(rotation.startAt.getTime() + DAY_MS);

    expect(whoIsOnCall({ rotation, overrides: [] }, justBeforeHandover)).toEqual({
      memberId: 'alice',
      source: 'rotation',
    });
    expect(whoIsOnCall({ rotation, overrides: [] }, atHandover)).toEqual({
      memberId: 'bob',
      source: 'rotation',
    });
  });

  test('override start boundary is inclusive', () => {
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice', 'bob', 'carol'],
    };
    const overrides = [
      {
        memberId: 'dave',
        kind: 'swap',
        from: new Date('2026-01-02T00:00:00.000Z'),
        to: new Date('2026-01-03T00:00:00.000Z'),
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    ];

    const atOverrideStart = new Date('2026-01-02T00:00:00.000Z');

    expect(whoIsOnCall({ rotation, overrides }, atOverrideStart)).toEqual({
      memberId: 'dave',
      source: 'override',
    });
  });

  test('override end boundary is exclusive, falling back to rotation', () => {
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice', 'bob', 'carol'],
    };
    const overrides = [
      {
        memberId: 'dave',
        kind: 'swap',
        from: new Date('2026-01-02T00:00:00.000Z'),
        to: new Date('2026-01-03T00:00:00.000Z'),
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      },
    ];

    const atOverrideEnd = new Date('2026-01-03T00:00:00.000Z');

    // At this instant, elapsed = 2 days of a daily rotation -> memberOrder[2] = 'carol'.
    expect(whoIsOnCall({ rotation, overrides }, atOverrideEnd)).toEqual({
      memberId: 'carol',
      source: 'rotation',
    });
  });

  test('overlapping swap overrides: the one with the later createdAt wins', () => {
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice', 'bob', 'carol'],
    };
    const overrides = [
      {
        memberId: 'eve',
        kind: 'swap',
        from: new Date('2026-01-02T00:00:00.000Z'),
        to: new Date('2026-01-03T00:00:00.000Z'),
        createdAt: new Date('2026-01-01T00:00:00.000Z'),
      },
      {
        memberId: 'frank',
        kind: 'swap',
        from: new Date('2026-01-02T06:00:00.000Z'),
        to: new Date('2026-01-02T18:00:00.000Z'),
        createdAt: new Date('2026-01-01T12:00:00.000Z'),
      },
    ];

    const atOverlap = new Date('2026-01-02T12:00:00.000Z');

    expect(whoIsOnCall({ rotation, overrides }, atOverlap)).toEqual({
      memberId: 'frank',
      source: 'override',
    });
  });

  test('returns null when atTime is before rotation.startAt and no override matches', () => {
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice', 'bob', 'carol'],
    };

    const beforeStart = new Date('2025-12-31T23:59:59.999Z');

    expect(whoIsOnCall({ rotation, overrides: [] }, beforeStart)).toBeNull();
  });

  test('returns null when rotation.memberOrder is empty and no override matches', () => {
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: [],
    };

    const atTime = new Date('2026-01-05T00:00:00.000Z');

    expect(whoIsOnCall({ rotation, overrides: [] }, atTime)).toBeNull();
  });

  test('daily vs weekly rotations produce different on-call members for the same atTime', () => {
    const startAt = new Date('2026-01-01T00:00:00.000Z');
    const memberOrder = ['m1', 'm2', 'm3'];
    const atTime = new Date('2026-01-09T00:00:00.000Z'); // 8 days after startAt

    const dailyRotation = { startAt, type: 'daily', memberOrder };
    const weeklyRotation = { startAt, type: 'weekly', memberOrder };

    // Daily: elapsed = 8 days -> periodIndex 8 -> memberOrder[8 % 3] = memberOrder[2] = 'm3'
    expect(whoIsOnCall({ rotation: dailyRotation, overrides: [] }, atTime)).toEqual({
      memberId: 'm3',
      source: 'rotation',
    });

    // Weekly: elapsed = 8 days -> periodIndex floor(8/7)=1 -> memberOrder[1 % 3] = memberOrder[1] = 'm2'
    expect(whoIsOnCall({ rotation: weeklyRotation, overrides: [] }, atTime)).toEqual({
      memberId: 'm2',
      source: 'rotation',
    });
  });

  test('wraps around to an earlier member once the period index exceeds memberOrder.length - 1', () => {
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice', 'bob', 'carol'],
    };

    // periodIndex 1 -> memberOrder[1] = 'bob'
    const firstPass = new Date(rotation.startAt.getTime() + 1 * DAY_MS);
    // periodIndex 4 -> 4 % 3 = 1 -> wraps back to memberOrder[1] = 'bob'
    const wrappedPass = new Date(rotation.startAt.getTime() + 4 * DAY_MS);

    const firstResult = whoIsOnCall({ rotation, overrides: [] }, firstPass);
    const wrappedResult = whoIsOnCall({ rotation, overrides: [] }, wrappedPass);

    expect(firstResult).toEqual({ memberId: 'bob', source: 'rotation' });
    expect(wrappedResult).toEqual({ memberId: 'bob', source: 'rotation' });
  });

  test('leave skips to the next member in memberOrder', () => {
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice', 'bob', 'carol'],
    };
    const overrides = [
      {
        memberId: 'alice',
        kind: 'leave',
        from: new Date('2026-01-01T00:00:00.000Z'),
        to: new Date('2026-01-02T00:00:00.000Z'),
        createdAt: new Date('2025-12-01T00:00:00.000Z'),
      },
    ];

    // periodIndex 0 -> scheduled member is 'alice', who is on leave -> skip to 'bob'.
    const atTime = rotation.startAt;

    expect(whoIsOnCall({ rotation, overrides }, atTime)).toEqual({
      memberId: 'bob',
      source: 'rotation',
      coveredFor: 'alice',
    });
  });

  test('consecutive leaves skip past both members to the third', () => {
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice', 'bob', 'carol'],
    };
    const overrides = [
      {
        memberId: 'alice',
        kind: 'leave',
        from: new Date('2026-01-01T00:00:00.000Z'),
        to: new Date('2026-01-02T00:00:00.000Z'),
        createdAt: new Date('2025-12-01T00:00:00.000Z'),
      },
      {
        memberId: 'bob',
        kind: 'leave',
        from: new Date('2026-01-01T00:00:00.000Z'),
        to: new Date('2026-01-02T00:00:00.000Z'),
        createdAt: new Date('2025-12-01T00:00:00.000Z'),
      },
    ];

    // periodIndex 0 -> scheduled member is 'alice'; alice and bob are both on leave -> lands on 'carol'.
    const atTime = rotation.startAt;

    expect(whoIsOnCall({ rotation, overrides }, atTime)).toEqual({
      memberId: 'carol',
      source: 'rotation',
      coveredFor: 'alice',
    });
  });

  test('returns null when every member in memberOrder is on leave', () => {
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice', 'bob', 'carol'],
    };
    const leaveWindow = {
      from: new Date('2026-01-01T00:00:00.000Z'),
      to: new Date('2026-01-02T00:00:00.000Z'),
      createdAt: new Date('2025-12-01T00:00:00.000Z'),
    };
    const overrides = rotation.memberOrder.map((memberId) => ({
      memberId,
      kind: 'leave',
      ...leaveWindow,
    }));

    const atTime = rotation.startAt;

    expect(whoIsOnCall({ rotation, overrides }, atTime)).toBeNull();
  });

  test('wraps around at periodIndex 3 back to the first member', () => {
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice', 'bob', 'carol'],
    };

    // periodIndex 3 -> 3 % 3 = 0 -> memberOrder[0] = 'alice'
    const atTime = new Date(rotation.startAt.getTime() + 3 * DAY_MS);

    expect(whoIsOnCall({ rotation, overrides: [] }, atTime)).toEqual({
      memberId: 'alice',
      source: 'rotation',
    });
  });

  test('weekly handover boundary at exactly 7 days moves to the next member', () => {
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'weekly',
      memberOrder: ['alice', 'bob', 'carol'],
    };

    const justBeforeHandover = new Date(rotation.startAt.getTime() + 7 * DAY_MS - 1);
    const atHandover = new Date(rotation.startAt.getTime() + 7 * DAY_MS);

    expect(whoIsOnCall({ rotation, overrides: [] }, justBeforeHandover)).toEqual({
      memberId: 'alice',
      source: 'rotation',
    });
    expect(whoIsOnCall({ rotation, overrides: [] }, atHandover)).toEqual({
      memberId: 'bob',
      source: 'rotation',
    });
  });

  test('throws TypeError when atTime cannot be coerced to a valid Date', () => {
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice', 'bob', 'carol'],
    };

    expect(() => whoIsOnCall({ rotation, overrides: [] }, new Date('not-a-date'))).toThrow(
      TypeError
    );
    expect(() => whoIsOnCall({ rotation, overrides: [] }, 'garbage')).toThrow(TypeError);
    expect(() => whoIsOnCall({ rotation, overrides: [] }, {})).toThrow(TypeError);
  });

  test('tie-breaking on equal createdAt: lexicographically greater memberId wins', () => {
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice', 'bob', 'carol'],
    };
    const sameCreatedAt = new Date('2025-12-01T00:00:00.000Z');
    const overrides = [
      // 'zara' is lexicographically greater and placed first, so a buggy
      // "last in array wins" implementation would wrongly pick 'adam'.
      {
        memberId: 'zara',
        kind: 'swap',
        from: new Date('2026-01-02T00:00:00.000Z'),
        to: new Date('2026-01-03T00:00:00.000Z'),
        createdAt: sameCreatedAt,
      },
      {
        memberId: 'adam',
        kind: 'swap',
        from: new Date('2026-01-02T00:00:00.000Z'),
        to: new Date('2026-01-03T00:00:00.000Z'),
        createdAt: sameCreatedAt,
      },
    ];

    const atTime = new Date('2026-01-02T12:00:00.000Z');

    expect(whoIsOnCall({ rotation, overrides }, atTime)).toEqual({
      memberId: 'zara',
      source: 'override',
    });
  });
});
