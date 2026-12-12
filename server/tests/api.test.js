const User = require('../src/models/User');
const db = require('./setup/db');
const { signup, addEngineer } = require('./setup/auth');

jest.setTimeout(60000);

const START = '2026-01-01T00:00:00.000Z';

let admin;
let teamId;
let alice;

beforeAll(async () => {
  await db.connect();
});

beforeEach(async () => {
  await User.init();
  admin = await signup('admin@example.com');
  teamId = admin.user.teamId;
  alice = await addEngineer(admin, 'alice@example.com', { name: 'Alice', skills: ['db'] });
});

afterEach(async () => {
  await db.clearDatabase();
});

afterAll(async () => {
  await db.closeDatabase();
});

const addRotation = () =>
  admin.agent
    .post('/api/rotations')
    .send({ teamId, type: 'daily', startAt: START, memberOrder: [alice.user.memberId] });

const addService = async () => {
  const res = await admin.agent
    .post('/api/services')
    .send({ name: 'svc', ownerTeamId: teamId, requiredSkill: 'db', runbook: 'r' });
  return res.body._id;
};

describe('Teams API', () => {
  test('creates a team with a valid body, rejects an invalid one', async () => {
    const bad = await admin.agent.post('/api/teams').send({});
    expect(bad.status).toBe(400);

    const good = await admin.agent.post('/api/teams').send({ name: 'Platform' });
    expect(good.status).toBe(201);
    expect(good.body.name).toBe('Platform');
    expect(good.body._id).toBeDefined();
  });
});

describe('Rotations API', () => {
  test('rejects a second rotation for the same team with 409', async () => {
    expect((await addRotation()).status).toBe(201);
    expect((await addRotation()).status).toBe(409);
  });
});

describe('Overrides API', () => {
  test('rejects an override whose "to" is not after "from"', async () => {
    const res = await admin.agent.post('/api/overrides').send({
      teamId,
      memberId: alice.user.memberId,
      kind: 'leave',
      from: '2026-01-02T00:00:00.000Z',
      to: START,
    });
    expect(res.status).toBe(400);
  });
});

describe('Team engine endpoints', () => {
  test('GET /teams/:id/oncall returns the on-call member', async () => {
    await addRotation();
    const res = await admin.agent.get(`/api/teams/${teamId}/oncall`).query({ at: START });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ memberId: alice.user.memberId, source: 'rotation' });
  });

  test('POST /teams/:id/simulate returns an escalation summary', async () => {
    const aliceId = alice.user.memberId;
    const serviceId = await addService();
    await addRotation();
    const policy = await admin.agent
      .post('/api/policies')
      .send({ teamId, version: 1, levels: [{ role: 'primary', timeoutMin: 15 }] });

    const res = await admin.agent.post(`/api/teams/${teamId}/simulate`).send({
      alerts: [{ id: 'a1', serviceId, firedAt: START }],
      policyId: policy.body._id,
      responseDelaysMin: { [aliceId]: 5 },
    });

    expect(res.status).toBe(200);
    expect(res.body.summary).toEqual({
      total: 1,
      acked: 1,
      unacked: 0,
      noCoverage: 0,
      mttaMin: 5,
      pagesPerMember: { [aliceId]: 1 },
    });
  });
});

describe('Incidents API', () => {
  test('engineers list only incidents they were paged on; admins list all', async () => {
    const bob = await addEngineer(admin, 'bob@example.com', { name: 'Bob', skills: ['api'] });
    const serviceId = await addService();
    await addRotation(); // Alice is the only one on call.
    const fired = await admin.agent
      .post(`/api/teams/${teamId}/alerts`)
      .send({ serviceId, idempotencyKey: 'k', severity: 'high', firedAt: START });

    const idsFor = async ({ agent }) => (await agent.get('/api/incidents')).body.map((i) => i._id);
    expect(await idsFor(alice)).toEqual([fired.body._id]);
    expect(await idsFor(admin)).toEqual([fired.body._id]);
    expect(await idsFor(bob)).toEqual([]);
  });

  test('dedupes alerts by key; the paged engineer can ack and resolve', async () => {
    const serviceId = await addService();
    await addRotation();
    const alert = { serviceId, idempotencyKey: 'dedup-key-1', severity: 'high', firedAt: START };

    const first = await admin.agent.post(`/api/teams/${teamId}/alerts`).send(alert);
    const second = await admin.agent.post(`/api/teams/${teamId}/alerts`).send(alert);
    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(second.body._id).toBe(first.body._id);

    const list = await admin.agent.get('/api/incidents');
    expect(list.body.filter((i) => i.idempotencyKey === 'dedup-key-1')).toHaveLength(1);

    const path = `/api/incidents/${first.body._id}`;
    expect((await alice.agent.post(`${path}/ack`)).status).toBe(200);
    expect((await alice.agent.post(`${path}/resolve`)).status).toBe(200);
  });
});
