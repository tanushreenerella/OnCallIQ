const Incident = require('../src/models/Incident');
const User = require('../src/models/User');
const db = require('./setup/db');
const { signup, addEngineer } = require('./setup/auth');

jest.setTimeout(60000);

const MIN = 60 * 1000;

let admin;
let alice;
let bob;
let path;

beforeAll(async () => {
  await db.connect();
  await User.init();
  admin = await signup('admin@example.com');
  alice = await addEngineer(admin, 'alice@example.com', { name: 'Alice' });
  bob = await addEngineer(admin, 'bob@example.com', { name: 'Bob' });
  path = `/api/teams/${admin.user.teamId}/analytics`;
});

afterAll(async () => {
  await db.closeDatabase();
});

test('a new team gets zeros and no suggestion', async () => {
  const res = await admin.agent.get(path);
  expect(res.status).toBe(200);
  expect(res.body).toMatchObject({ totalIncidents: 0, mttaMin: null, slaBreaches: 0, suggestedSwap: null });
  expect(res.body.fairness.map((row) => row.score)).toEqual([0, 0, 0]);
});

test('summarises stored incidents, including an escalation that is due but not yet applied', async () => {
  const [a, b] = [alice.user.memberId, bob.user.memberId];
  const policy = await admin.agent.post('/api/policies').send({
    version: 1,
    levels: [{ role: 'primary', timeoutMin: 5 }, { role: 'secondary', timeoutMin: 5 }],
  });
  const started = new Date(Date.now() - 24 * 60 * MIN);
  await admin.agent.post('/api/rotations').send({ type: 'weekly', startAt: started, memberOrder: [a, b] });

  const incident = (key, at, severity, extra, events = []) => {
    const firedAt = new Date(at);
    return {
      teamId: admin.user.teamId,
      serviceId: policy.body._id,
      policyId: policy.body._id,
      idempotencyKey: key,
      severity,
      firedAt,
      pagedMemberIds: [a],
      events: [
        { type: 'triggered', at: firedAt },
        { type: 'assigned', at: firedAt, note: a },
        ...events.map(([type, min, note, actor]) => ({ type, at: new Date(firedAt.getTime() + min * MIN), note, actor })),
      ],
      ...extra,
    };
  };
  // 2026-01-05 is a Monday.
  await Incident.create([
    // Night + critical = 4; acknowledged after 4 min, inside the 5 min target.
    incident('1', '2026-01-05T23:00:00Z', 'critical', { status: 'acknowledged' }, [['acknowledged', 4, null, alice.user.id]]),
    // Weekday = 1; acknowledged after 20 min, past the 15 min target.
    incident('2', '2026-01-06T12:00:00Z', 'high', { status: 'resolved' }, [['acknowledged', 20], ['resolved', 30]]),
    // Weekday = 1 for Alice; its escalation to Bob (1.5) is overdue. Low severity has no SLA target.
    incident('3', '2026-01-07T12:00:00Z', 'low', {
      status: 'triggered',
      escalateAt: new Date('2026-01-07T12:05:00Z'),
      escalationTargets: [a, b],
    }),
  ]);

  const res = await admin.agent.get(path);
  expect(res.status).toBe(200);
  expect(res.body).toMatchObject({
    totalIncidents: 3,
    mttaMin: 12,
    slaBreaches: 1,
    pagesPerMember: { [a]: 3, [b]: 1, [admin.user.memberId]: 0 },
    suggestedSwap: {
      fromMemberId: a,
      toMemberId: b,
      from: new Date(started.getTime() + 14 * 24 * 60 * MIN).toISOString(),
      to: new Date(started.getTime() + 21 * 24 * 60 * MIN).toISOString(),
    },
  });
  expect(res.body.fairness.map((row) => [row.name, row.score])).toEqual([['Alice', 6], ['Bob', 1.5], ['Admin', 0]]);
});

test('engineers get 403 for team analytics and only their own numbers from /mine', async () => {
  expect((await alice.agent.get(path)).status).toBe(403);
  const mine = await alice.agent.get(`${path}/mine`);
  expect(mine.status).toBe(200);
  expect(mine.body).toEqual({
    // Alice acknowledged only the first incident herself, after 4 minutes.
    mttaMin: 4,
    workload: {
      memberId: alice.user.memberId, pages: 3, night: 1, weekend: 0, critical: 1, escalated: 0, score: 6,
    },
  });
  expect((await bob.agent.get(`${path}/mine`)).body).toMatchObject({ mttaMin: null, workload: { score: 1.5 } });
});

test('/shifts/mine lists the caller\'s next three shifts, the current one first', async () => {
  const { shifts } = (await alice.agent.get(path.replace('analytics', 'shifts/mine'))).body;
  expect(shifts.map((shift) => shift.inProgress)).toEqual([true, false, false]);
  const bobs = (await bob.agent.get(path.replace('analytics', 'shifts/mine'))).body.shifts;
  expect(bobs[0]).toEqual({ from: shifts[0].to, to: shifts[1].from, inProgress: false });
});

test("another team's analytics are a 404", async () => {
  const other = await signup('other@example.com', 'Other');
  for (const url of [path, `${path}/mine`, path.replace('analytics', 'shifts/mine')]) {
    expect((await other.agent.get(url)).status).toBe(404);
  }
});
