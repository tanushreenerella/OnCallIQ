const { Types } = require('mongoose');
const Incident = require('../src/models/Incident');
const { buildDemoIncidents } = require('../src/services/demoIncidents');
const { fairnessScores, suggestSwap } = require('../src/engine/fairness');
const { toEngineMembers, toEngineOverrides, toEnginePages, toEngineRotation } = require('../src/utils/engineAdapters');

const id = () => new Types.ObjectId();
const DAY_MS = 24 * 60 * 60 * 1000;

const members = [['db'], ['api'], ['frontend'], ['db', 'api']].map((skills) => ({ _id: id(), skills }));
const context = {
  team: { _id: id(), managerId: members[0]._id },
  members,
  users: members.map((member) => ({ _id: id(), memberId: member._id })),
  rotation: { type: 'weekly', startAt: new Date('2026-11-09T00:00:00Z'), memberOrder: members.map((m) => m._id) },
  overrides: [],
  services: [['Database', 'db'], ['Payments', 'api'], ['Auth', 'api']].map(([name, requiredSkill]) => ({
    _id: id(), name, requiredSkill,
  })),
  policy: {
    _id: id(),
    levels: [
      { role: 'primary', timeoutMin: 15 },
      { role: 'secondary', timeoutMin: 15 },
      { role: 'manager', timeoutMin: 30 },
    ],
  },
};

// The seed can run on any day and at any hour.
const nows = Array.from({ length: 28 }, (_, i) => new Date(Date.parse('2026-12-07T00:01:00Z') + i * (DAY_MS + 59 * 60 * 1000)));

test.each(nows)('seeded at %s the history is valid, varied and gives a swap suggestion', (now) => {
  const incidents = buildDemoIncidents(context, now);
  expect(incidents).toHaveLength(20);

  for (const incident of incidents) {
    expect(new Incident(incident).validateSync()).toBeUndefined();
    const times = incident.events.map((event) => event.at.getTime());
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(times[0]).toBeGreaterThan(now.getTime() - 14 * DAY_MS);
    expect(times.at(-1)).toBeLessThanOrEqual(now.getTime());
    const paged = incident.events.filter((e) => ['assigned', 'escalated'].includes(e.type)).map((e) => e.note);
    expect(incident.pagedMemberIds.map(String)).toEqual(paged);
  }

  const open = incidents.filter((incident) => incident.status === 'triggered');
  expect(open.map((incident) => incident.escalateAt !== null)).toEqual([false, false, true]);

  const pages = toEnginePages(incidents);
  const scores = fairnessScores(pages, toEngineMembers(members));
  for (const key of ['night', 'weekend', 'critical', 'escalated']) {
    expect(scores.some((row) => row[key] > 0)).toBe(true);
  }
  const schedule = { rotation: toEngineRotation(context.rotation), overrides: toEngineOverrides([]) };
  expect(suggestSwap(scores, schedule, now)).not.toBeNull();
});
