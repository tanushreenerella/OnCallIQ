const { simulateEscalation } = require('../src/engine/escalation');

describe('simulateEscalation', () => {
  test('primary acks in time', () => {
    const firedAt = new Date('2026-01-01T00:00:00.000Z');
    const policy = {
      levels: [
        { role: 'primary', timeoutMin: 15 },
        { role: 'secondary', timeoutMin: 15 },
      ],
    };
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice', 'bob', 'carol'],
    };
    const overrides = [];
    const team = { managerId: 'mgr1' };
    const responseDelaysMin = { alice: 5 };

    const result = simulateEscalation({ policy, rotation, overrides, team, firedAt, responseDelaysMin });

    expect(result.status).toBe('acknowledged');
    expect(result.ackedBy).toBe('alice');
    expect(result.ackedAt).toEqual(new Date('2026-01-01T00:05:00.000Z'));
    expect(result.timeToAckMin).toBe(5);
    expect(result.pages).toEqual([
      { memberId: 'alice', role: 'primary', pagedAt: firedAt },
    ]);
  });

  test('exactly at the timeout is too late', () => {
    const firedAt = new Date('2026-01-01T00:00:00.000Z');
    const policy = {
      levels: [{ role: 'primary', timeoutMin: 15 }],
    };
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice', 'bob', 'carol'],
    };
    const overrides = [];
    const team = {};
    const responseDelaysMin = { alice: 15 };

    const result = simulateEscalation({ policy, rotation, overrides, team, firedAt, responseDelaysMin });

    expect(result.status).toBe('unacknowledged');
    expect(result.ackedBy).toBeNull();
    expect(result.ackedAt).toBeNull();
    expect(result.timeToAckMin).toBeNull();
    expect(result.pages).toEqual([
      { memberId: 'alice', role: 'primary', pagedAt: firedAt },
    ]);
  });

  test('escalates to secondary', () => {
    const firedAt = new Date('2026-01-01T00:00:00.000Z');
    const policy = {
      levels: [
        { role: 'primary', timeoutMin: 15 },
        { role: 'secondary', timeoutMin: 20 },
      ],
    };
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice', 'bob', 'carol'],
    };
    const overrides = [];
    const team = {};
    const responseDelaysMin = { bob: 10 };

    const result = simulateEscalation({ policy, rotation, overrides, team, firedAt, responseDelaysMin });

    const secondaryPagedAt = new Date('2026-01-01T00:15:00.000Z');
    expect(result.pages).toEqual([
      { memberId: 'alice', role: 'primary', pagedAt: firedAt },
      { memberId: 'bob', role: 'secondary', pagedAt: secondaryPagedAt },
    ]);
    expect(result.status).toBe('acknowledged');
    expect(result.ackedBy).toBe('bob');
    expect(result.ackedAt).toEqual(new Date('2026-01-01T00:25:00.000Z'));
    expect(result.timeToAckMin).toBe(10);
  });

  test('escalates to manager', () => {
    const firedAt = new Date('2026-01-01T00:00:00.000Z');
    const policy = {
      levels: [
        { role: 'primary', timeoutMin: 15 },
        { role: 'secondary', timeoutMin: 20 },
        { role: 'manager', timeoutMin: 30 },
      ],
    };
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice', 'bob', 'carol'],
    };
    const overrides = [];
    const team = { managerId: 'mgr1' };
    const responseDelaysMin = { mgr1: 5 };

    const result = simulateEscalation({ policy, rotation, overrides, team, firedAt, responseDelaysMin });

    const managerPagedAt = new Date('2026-01-01T00:35:00.000Z');
    expect(result.pages).toEqual([
      { memberId: 'alice', role: 'primary', pagedAt: firedAt },
      { memberId: 'bob', role: 'secondary', pagedAt: new Date('2026-01-01T00:15:00.000Z') },
      { memberId: 'mgr1', role: 'manager', pagedAt: managerPagedAt },
    ]);
    expect(result.status).toBe('acknowledged');
    expect(result.ackedBy).toBe('mgr1');
    expect(result.ackedAt).toEqual(new Date('2026-01-01T00:40:00.000Z'));
    expect(result.timeToAckMin).toBe(5);
  });

  test('nobody acks', () => {
    const firedAt = new Date('2026-01-01T00:00:00.000Z');
    const policy = {
      levels: [
        { role: 'primary', timeoutMin: 15 },
        { role: 'secondary', timeoutMin: 20 },
        { role: 'manager', timeoutMin: 30 },
      ],
    };
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice', 'bob', 'carol'],
    };
    const overrides = [];
    const team = { managerId: 'mgr1' };
    const responseDelaysMin = {};

    const result = simulateEscalation({ policy, rotation, overrides, team, firedAt, responseDelaysMin });

    expect(result.status).toBe('unacknowledged');
    expect(result.pages.length).toBe(3);
    expect(result.ackedBy).toBeNull();
    expect(result.ackedAt).toBeNull();
    expect(result.timeToAckMin).toBeNull();
  });

  test('no primary (gap) goes to secondary', () => {
    const firedAt = new Date('2026-01-01T00:00:00.000Z');
    const policy = {
      levels: [
        { role: 'primary', timeoutMin: 15 },
        { role: 'secondary', timeoutMin: 20 },
      ],
    };
    const rotation = {
      startAt: new Date('2026-02-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice', 'bob', 'carol'],
    };
    const overrides = [];
    const team = {};
    const responseDelaysMin = { alice: 5 };

    const result = simulateEscalation({ policy, rotation, overrides, team, firedAt, responseDelaysMin });

    const secondaryPagedAt = new Date('2026-01-01T00:15:00.000Z');
    expect(result.pages).toEqual([
      { memberId: 'alice', role: 'secondary', pagedAt: secondaryPagedAt },
    ]);
    expect(result.status).toBe('acknowledged');
    expect(result.ackedBy).toBe('alice');
  });

  test('secondary equals primary is skipped', () => {
    const firedAt = new Date('2026-01-01T00:00:00.000Z');
    const policy = {
      levels: [
        { role: 'primary', timeoutMin: 15 },
        { role: 'secondary', timeoutMin: 20 },
      ],
    };
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice'],
    };
    const overrides = [];
    const team = {};
    const responseDelaysMin = {};

    const result = simulateEscalation({ policy, rotation, overrides, team, firedAt, responseDelaysMin });

    expect(result.pages).toEqual([
      { memberId: 'alice', role: 'primary', pagedAt: firedAt },
    ]);
    expect(result.status).toBe('unacknowledged');
    expect(result.ackedBy).toBeNull();
  });

  test('no manager configured', () => {
    const firedAt = new Date('2026-01-01T00:00:00.000Z');
    const policy = {
      levels: [
        { role: 'primary', timeoutMin: 15 },
        { role: 'secondary', timeoutMin: 20 },
        { role: 'manager', timeoutMin: 30 },
      ],
    };
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice', 'bob', 'carol'],
    };
    const overrides = [];
    const team = {};
    const responseDelaysMin = {};

    const result = simulateEscalation({ policy, rotation, overrides, team, firedAt, responseDelaysMin });

    expect(result.pages).toEqual([
      { memberId: 'alice', role: 'primary', pagedAt: firedAt },
      { memberId: 'bob', role: 'secondary', pagedAt: new Date('2026-01-01T00:15:00.000Z') },
    ]);
    expect(result.status).toBe('unacknowledged');
    expect(result.ackedBy).toBeNull();
    expect(result.ackedAt).toBeNull();
    expect(result.timeToAckMin).toBeNull();
  });

  test('deterministic', () => {
    const buildInput = () => ({
      policy: {
        levels: [
          { role: 'primary', timeoutMin: 15 },
          { role: 'secondary', timeoutMin: 20 },
          { role: 'manager', timeoutMin: 30 },
        ],
      },
      rotation: {
        startAt: new Date('2026-01-01T00:00:00.000Z'),
        type: 'daily',
        memberOrder: ['alice', 'bob', 'carol'],
      },
      overrides: [],
      team: { managerId: 'mgr1' },
      firedAt: new Date('2026-01-01T00:00:00.000Z'),
      responseDelaysMin: { bob: 10 },
    });

    const resultOne = simulateEscalation(buildInput());
    const resultTwo = simulateEscalation(buildInput());

    expect(resultOne).toEqual(resultTwo);
  });

  test('input not mutated', () => {
    const policy = {
      levels: [
        { role: 'primary', timeoutMin: 15 },
        { role: 'secondary', timeoutMin: 20 },
        { role: 'manager', timeoutMin: 30 },
      ],
    };
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice', 'bob', 'carol'],
    };
    const overrides = [
      {
        memberId: 'carol',
        kind: 'leave',
        from: new Date('2026-01-01T00:00:00.000Z'),
        to: new Date('2026-01-02T00:00:00.000Z'),
        createdAt: new Date('2025-12-01T00:00:00.000Z'),
      },
    ];
    const team = { managerId: 'mgr1' };
    const firedAt = new Date('2026-01-01T00:00:00.000Z');
    const responseDelaysMin = { bob: 10 };

    const clonePolicy = JSON.parse(JSON.stringify(policy));
    const cloneRotation = {
      ...JSON.parse(JSON.stringify(rotation)),
      startAt: new Date(rotation.startAt),
    };
    const cloneOverrides = JSON.parse(JSON.stringify(overrides)).map((o, i) => ({
      ...o,
      from: new Date(overrides[i].from),
      to: new Date(overrides[i].to),
      createdAt: new Date(overrides[i].createdAt),
    }));
    const cloneTeam = JSON.parse(JSON.stringify(team));
    const cloneResponseDelaysMin = JSON.parse(JSON.stringify(responseDelaysMin));

    simulateEscalation({ policy, rotation, overrides, team, firedAt, responseDelaysMin });

    expect(policy).toEqual(clonePolicy);
    expect(rotation).toEqual(cloneRotation);
    expect(overrides).toEqual(cloneOverrides);
    expect(team).toEqual(cloneTeam);
    expect(responseDelaysMin).toEqual(cloneResponseDelaysMin);
  });
});
