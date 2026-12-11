const { pickResponder } = require('../src/engine/routing');

describe('pickResponder', () => {
  test('on-call member qualifies outright', () => {
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice', 'bob', 'carol'],
    };
    const members = [
      { memberId: 'alice', skills: ['net'] },
      { memberId: 'bob', skills: ['db'] },
      { memberId: 'carol', skills: ['db', 'net'] },
    ];
    const service = { requiredSkill: 'net' };
    const atTime = new Date('2026-01-01T00:00:00.000Z');

    const result = pickResponder({ service, members, rotation, overrides: [] }, atTime);

    expect(result).toEqual({ memberId: 'alice', reason: 'oncall', skipped: [] });
  });

  test('on-call lacks the required skill, falls back to the next member who has it', () => {
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice', 'bob', 'carol'],
    };
    const members = [
      { memberId: 'alice', skills: ['net'] },
      { memberId: 'bob', skills: ['db'] },
      { memberId: 'carol', skills: ['db', 'net'] },
    ];
    const service = { requiredSkill: 'db' };
    const atTime = new Date('2026-01-01T00:00:00.000Z');

    const result = pickResponder({ service, members, rotation, overrides: [] }, atTime);

    expect(result).toEqual({
      memberId: 'bob',
      reason: 'backup',
      skipped: [{ memberId: 'alice', why: 'no_skill' }],
    });
  });

  test('on-call is on an active leave override, falls back to a backup', () => {
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice', 'bob', 'carol'],
    };
    const members = [
      { memberId: 'alice', skills: ['net'] },
      { memberId: 'bob', skills: ['db'] },
      { memberId: 'dave', skills: ['db'] },
    ];
    const service = { requiredSkill: 'db' };
    const atTime = new Date('2026-01-01T00:00:00.000Z');
    // dave takes the shift via swap, but is also independently on leave for it.
    const overrides = [
      {
        memberId: 'dave',
        kind: 'swap',
        from: atTime,
        to: new Date('2026-01-02T00:00:00.000Z'),
        createdAt: new Date('2025-12-01T00:00:00.000Z'),
      },
      {
        memberId: 'dave',
        kind: 'leave',
        from: atTime,
        to: new Date('2026-01-02T00:00:00.000Z'),
        createdAt: new Date('2025-12-01T00:00:00.000Z'),
      },
    ];

    const result = pickResponder({ service, members, rotation, overrides }, atTime);

    expect(result.skipped[0]).toEqual({ memberId: 'dave', why: 'on_leave' });
    expect(result.reason).toBe('backup');
    expect(result.memberId).toBe('bob');
  });

  test('returns null when nobody has the required skill', () => {
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice', 'bob', 'carol'],
    };
    const members = [
      { memberId: 'alice', skills: ['net'] },
      { memberId: 'bob', skills: ['db'] },
      { memberId: 'carol', skills: ['db', 'net'] },
    ];
    const service = { requiredSkill: 'rust' };
    const atTime = new Date('2026-01-01T00:00:00.000Z');

    const result = pickResponder({ service, members, rotation, overrides: [] }, atTime);

    expect(result).toBeNull();
  });

  test('returns null when rotation.memberOrder is empty', () => {
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: [],
    };
    const members = [{ memberId: 'alice', skills: ['db'] }];
    const service = { requiredSkill: 'db' };
    const atTime = new Date('2026-01-01T00:00:00.000Z');

    const result = pickResponder({ service, members, rotation, overrides: [] }, atTime);

    expect(result).toBeNull();
  });

  test('skips two failing candidates in order before landing on a third who qualifies', () => {
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice', 'bob', 'carol'],
    };
    const members = [
      { memberId: 'alice', skills: ['net'] },
      { memberId: 'bob', skills: ['db'] },
      { memberId: 'carol', skills: ['db'] },
    ];
    const service = { requiredSkill: 'db' };
    const atTime = new Date('2026-01-01T00:00:00.000Z');
    const overrides = [
      {
        memberId: 'bob',
        kind: 'leave',
        from: atTime,
        to: new Date('2026-01-02T00:00:00.000Z'),
        createdAt: new Date('2025-12-01T00:00:00.000Z'),
      },
    ];

    const result = pickResponder({ service, members, rotation, overrides }, atTime);

    expect(result).toEqual({
      memberId: 'carol',
      reason: 'backup',
      skipped: [
        { memberId: 'alice', why: 'no_skill' },
        { memberId: 'bob', why: 'on_leave' },
      ],
    });
  });
});
