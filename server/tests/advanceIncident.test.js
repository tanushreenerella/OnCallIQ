const advanceIncident = require('../src/engine/advanceIncident');

describe('advanceIncident', () => {
  test('applies each overdue policy level and records the target members', () => {
    const incident = {
      status: 'triggered',
      level: 0,
      assignedTo: 'alice',
      escalateAt: new Date('2026-01-01T00:05:00.000Z'),
      pagedMemberIds: ['alice'],
      escalationTargets: ['alice', 'bob', 'carol'],
      events: [],
    };
    const policy = {
      levels: [
        { role: 'primary', timeoutMin: 5 },
        { role: 'secondary', timeoutMin: 10 },
        { role: 'manager', timeoutMin: 15 },
      ],
    };

    const advanced = advanceIncident(incident, policy, new Date('2026-01-01T00:30:00.000Z'));

    expect(advanced.level).toBe(2);
    expect(advanced.assignedTo).toBe('carol');
    expect(advanced.pagedMemberIds).toEqual(['alice', 'bob', 'carol']);
    expect(advanced.events).toEqual([
      { type: 'escalated', actor: null, at: new Date('2026-01-01T00:05:00.000Z'), note: 'bob' },
      { type: 'escalated', actor: null, at: new Date('2026-01-01T00:15:00.000Z'), note: 'carol' },
    ]);
    expect(advanced.escalateAt).toBeNull();
    expect(incident.level).toBe(0);
    expect(incident.events).toEqual([]);
  });
});
