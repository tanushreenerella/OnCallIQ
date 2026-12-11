const { simulateAlerts, comparePolicies } = require('../src/engine/simulate');

describe('simulateAlerts', () => {
  const rotation = {
    startAt: new Date('2026-01-01T00:00:00.000Z'),
    type: 'daily',
    memberOrder: ['alice', 'bob', 'carol'],
  };
  const members = [
    { memberId: 'alice', skills: ['db'] },
    { memberId: 'bob', skills: ['db'] },
    { memberId: 'carol', skills: ['db'] },
  ];
  const services = [{ id: 'svc1', requiredSkill: 'db' }];
  const team = { managerId: 'mgr1' };
  const policy = {
    levels: [
      { role: 'primary', timeoutMin: 15 },
      { role: 'secondary', timeoutMin: 15 },
    ],
  };

  test('routes to the picked responder and escalates them as primary', () => {
    const alerts = [{ id: 'a1', serviceId: 'svc1', firedAt: new Date('2026-01-01T00:00:00.000Z') }];
    const responseDelaysMin = { alice: 5 };

    const { results, summary } = simulateAlerts({
      alerts,
      services,
      members,
      team,
      rotation,
      overrides: [],
      policy,
      responseDelaysMin,
    });

    expect(results).toHaveLength(1);
    expect(results[0].alertId).toBe('a1');
    expect(results[0].responder).toEqual({ memberId: 'alice', reason: 'oncall', skipped: [] });
    expect(results[0].escalation.status).toBe('acknowledged');
    expect(results[0].escalation.ackedBy).toBe('alice');
    expect(results[0].escalation.pages[0]).toEqual({
      memberId: 'alice',
      role: 'primary',
      pagedAt: alerts[0].firedAt,
    });
    expect(summary).toEqual({
      total: 1,
      acked: 1,
      unacked: 0,
      noCoverage: 0,
      mttaMin: 5,
      pagesPerMember: { alice: 1 },
    });
  });

  test('an alert for an unknown serviceId has no responder but still escalates as a gap', () => {
    const alerts = [{ id: 'a1', serviceId: 'does-not-exist', firedAt: new Date('2026-01-01T00:00:00.000Z') }];
    const responseDelaysMin = { alice: 5 };

    const { results } = simulateAlerts({
      alerts,
      services,
      members,
      team,
      rotation,
      overrides: [],
      policy,
      responseDelaysMin,
    });

    expect(results[0].responder).toBeNull();
    // Primary is skipped (no responder), escalation falls through to secondary,
    // which starts from the front of memberOrder since there's no primary.
    expect(results[0].escalation.pages).toEqual([
      { memberId: 'alice', role: 'secondary', pagedAt: new Date('2026-01-01T00:15:00.000Z') },
    ]);
    expect(results[0].escalation.status).toBe('acknowledged');
  });

  test('summary reports no_coverage when nobody can be paged at all', () => {
    const emptyRotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: [],
    };
    const alerts = [{ id: 'a1', serviceId: 'svc1', firedAt: new Date('2026-01-01T00:00:00.000Z') }];
    const policyWithManager = {
      levels: [
        { role: 'primary', timeoutMin: 15 },
        { role: 'secondary', timeoutMin: 15 },
        { role: 'manager', timeoutMin: 15 },
      ],
    };

    const { summary } = simulateAlerts({
      alerts,
      services,
      members: [],
      team: {},
      rotation: emptyRotation,
      overrides: [],
      policy: policyWithManager,
      responseDelaysMin: {},
    });

    expect(summary).toEqual({
      total: 1,
      acked: 0,
      unacked: 0,
      noCoverage: 1,
      mttaMin: null,
      pagesPerMember: {},
    });
  });

  test('pagesPerMember tallies across multiple alerts, and mttaMin averages only the acked ones', () => {
    const alerts = [
      { id: 'a1', serviceId: 'svc1', firedAt: new Date('2026-01-01T00:00:00.000Z') }, // alice primary, acks @5
      { id: 'a2', serviceId: 'svc1', firedAt: new Date('2026-01-02T00:00:00.000Z') }, // bob primary, nobody acks
    ];
    const responseDelaysMin = { alice: 5 };

    const { summary } = simulateAlerts({
      alerts,
      services,
      members,
      team,
      rotation,
      overrides: [],
      policy,
      responseDelaysMin,
    });

    expect(summary.total).toBe(2);
    expect(summary.acked).toBe(1);
    expect(summary.unacked).toBe(1);
    expect(summary.mttaMin).toBe(5);
    // a2 escalates bob -> carol (both paged, neither acks).
    expect(summary.pagesPerMember).toEqual({ alice: 1, bob: 1, carol: 1 });
  });

  test('does not mutate any of its inputs', () => {
    const alerts = [{ id: 'a1', serviceId: 'svc1', firedAt: new Date('2026-01-01T00:00:00.000Z') }];
    const responseDelaysMin = { alice: 5 };
    const input = { alerts, services, members, team, rotation, overrides: [], policy, responseDelaysMin };
    const before = JSON.stringify(input);

    simulateAlerts(input);

    expect(JSON.stringify(input)).toBe(before);
  });
});

describe('comparePolicies', () => {
  test("returns independent summaries reflecting each policy's own timeouts", () => {
    const rotation = {
      startAt: new Date('2026-01-01T00:00:00.000Z'),
      type: 'daily',
      memberOrder: ['alice'],
    };
    const members = [{ memberId: 'alice', skills: ['db'] }];
    const services = [{ id: 'svc1', requiredSkill: 'db' }];
    const alerts = [{ id: 'a1', serviceId: 'svc1', firedAt: new Date('2026-01-01T00:00:00.000Z') }];
    const policyTooStrict = { levels: [{ role: 'primary', timeoutMin: 10 }] };
    const policyLenient = { levels: [{ role: 'primary', timeoutMin: 30 }] };

    const { a, b } = comparePolicies(
      { alerts, services, members, team: {}, rotation, overrides: [], responseDelaysMin: { alice: 20 } },
      policyTooStrict,
      policyLenient
    );

    expect(a).toEqual({
      total: 1,
      acked: 0,
      unacked: 1,
      noCoverage: 0,
      mttaMin: null,
      pagesPerMember: { alice: 1 },
    });
    expect(b).toEqual({
      total: 1,
      acked: 1,
      unacked: 0,
      noCoverage: 0,
      mttaMin: 20,
      pagesPerMember: { alice: 1 },
    });
  });
});
