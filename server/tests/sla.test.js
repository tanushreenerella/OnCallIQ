const { slaStatus } = require('../src/engine/sla');

test('computes an unacknowledged critical incident deadline from the injected time', () => {
  const result = slaStatus(
    { severity: 'critical', firedAt: new Date('2026-01-01T00:00:00.000Z'), events: [] },
    { critical: 5, high: 15, medium: 30 },
    new Date('2026-01-01T00:03:00.000Z')
  );

  expect(result).toEqual({
    ackDueAt: new Date('2026-01-01T00:05:00.000Z'),
    remainingMs: 2 * 60 * 1000,
    breached: false,
  });
});
