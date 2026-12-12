const fc = require('fast-check');
const { whoIsOnCall } = require('../src/engine/resolver');
const { simulateAlerts } = require('../src/engine/simulate');

// Dates share one small window so overrides, handovers and alerts often overlap.
const DAY_MS = 24 * 60 * 60 * 1000;
const START = Date.parse('2026-01-01T00:00:00Z');
const date = fc.integer({ min: 0, max: 30 * DAY_MS }).map((ms) => new Date(START + ms));

// 'x' and 'y' are never in a rotation, so an override can name an outsider.
const ROTATION_IDS = ['a', 'b', 'c', 'd'];
const rotationMember = fc.constantFrom(...ROTATION_IDS);
const anyMember = fc.constantFrom(...ROTATION_IDS, 'x', 'y');
const skill = fc.constantFrom('db', 'api');

const rotation = fc.record({
  type: fc.constantFrom('daily', 'weekly'),
  startAt: date,
  memberOrder: fc.uniqueArray(rotationMember),
});

const overrides = fc.array(
  fc.record({
    memberId: anyMember,
    kind: fc.constantFrom('leave', 'swap'),
    from: date,
    durationMs: fc.integer({ min: 1, max: 10 * DAY_MS }),
    createdAt: date,
  }).map(({ durationMs, ...override }) => ({
    ...override,
    to: new Date(override.from.getTime() + durationMs),
  })),
  { maxLength: 6 }
);

test('whoIsOnCall only returns a rotation member or the member of an active swap', () => {
  fc.assert(
    fc.property(fc.option(rotation), overrides, date, (rota, overrideList, at) => {
      const result = whoIsOnCall({ rotation: rota, overrides: overrideList }, at);
      if (result === null) return;

      const allowed =
        result.source === 'override'
          ? overrideList.filter((o) => o.kind === 'swap' && o.from <= at && at < o.to).map((o) => o.memberId)
          : rota.memberOrder;
      expect(allowed).toContain(result.memberId);
    }),
    { numRuns: 1000 }
  );
});

const simulation = fc.record({
  alerts: fc.array(
    fc.record({ id: fc.uuid(), serviceId: fc.constantFrom('s1', 's2', 'unknown'), firedAt: date }),
    { maxLength: 8 }
  ),
  services: fc.tuple(skill, skill).map(([first, second]) => [
    { id: 's1', requiredSkill: first },
    { id: 's2', requiredSkill: second },
  ]),
  members: fc.tuple(...ROTATION_IDS.map(() => fc.uniqueArray(skill))).map((skills) =>
    ROTATION_IDS.map((memberId, i) => ({ memberId, skills: skills[i] }))
  ),
  team: fc.record({ managerId: fc.option(anyMember) }),
  rotation,
  overrides,
  policy: fc.record({
    levels: fc.array(
      fc.record({
        role: fc.constantFrom('primary', 'secondary', 'manager'),
        timeoutMin: fc.integer({ min: 1, max: 60 }),
      }),
      { minLength: 1, maxLength: 4 }
    ),
  }),
  responseDelaysMin: fc.dictionary(anyMember, fc.integer({ min: 0, max: 90 })),
});

test('simulateAlerts gives identical output for identical input and leaves the input alone', () => {
  fc.assert(
    fc.property(simulation, (input) => {
      const copy = structuredClone(input);
      const first = simulateAlerts(input);
      const firstOutput = structuredClone(first);

      expect(simulateAlerts(input)).toEqual(firstOutput);
      expect(simulateAlerts(copy)).toEqual(firstOutput);
      expect(input).toEqual(copy);
    }),
    { numRuns: 500 }
  );
});
