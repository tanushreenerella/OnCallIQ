const Incident = require('../src/models/Incident');
const User = require('../src/models/User');
const db = require('./setup/db');
const { signup, addEngineer } = require('./setup/auth');

jest.setTimeout(60000);

const PASSWORD = 'password123';
const START = '2030-01-01T00:00:00.000Z';
const FUTURE = '2030-01-01T12:00:00.000Z';

let admin;
let teamId;
let alice;
let bob;
let carol;

beforeAll(async () => {
  await db.connect();
  await User.init();
});

beforeEach(async () => {
  await db.clearDatabase();
  admin = await signup('admin@workflows.test', 'Platform');
  teamId = admin.user.teamId;
  alice = await addEngineer(admin, 'alice@workflows.test', { name: 'Alice', skills: ['db', 'api'] });
  bob = await addEngineer(admin, 'bob@workflows.test', { name: 'Bob', skills: ['db', 'api'] });
  carol = await addEngineer(admin, 'carol@workflows.test', { name: 'Carol', skills: ['db', 'api'] });
});

afterEach(async () => {
  await db.clearDatabase();
});

afterAll(async () => {
  await db.closeDatabase();
});

async function createService(agent = admin.agent, ownerTeamId = teamId, name = 'Database') {
  const response = await agent.post('/api/services').send({
    name, ownerTeamId, requiredSkill: 'db', runbook: '1. Check the database.\n2. Restore service.',
  });
  expect(response.status).toBe(201);
  return response.body;
}

async function createRotation(memberOrder, startAt = START, agent = admin.agent) {
  const response = await agent.post('/api/rotations').send({ type: 'daily', startAt, memberOrder });
  expect(response.status).toBe(201);
  return response.body;
}

async function createPolicy(levels, version = 1, agent = admin.agent) {
  const response = await agent.post('/api/policies').send({ version, levels });
  expect(response.status).toBe(201);
  return response.body;
}

describe('API user workflows', () => {
  test('admin signs up, configures a team, and reads the scheduled on-call member', async () => {
    // beforeEach signs up the admin and creates two members through the same
    // endpoints used by the workflow; the admin's own account is a team member too.
    const service = await createService();
    await createRotation([alice.user.memberId, bob.user.memberId]);
    await createPolicy([{ role: 'primary', timeoutMin: 5 }, { role: 'secondary', timeoutMin: 5 }]);

    const response = await admin.agent.get(`/api/teams/${teamId}/oncall`).query({ at: START });
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ memberId: alice.user.memberId, source: 'rotation' });
    expect(service.name).toBe('Database');
  });

  test('engineer leave is honored and invalid leave ranges return 400', async () => {
    await createRotation([alice.user.memberId, bob.user.memberId]);
    const leave = await alice.agent.post('/api/overrides').send({
      memberId: alice.user.memberId, kind: 'leave', from: START, to: FUTURE,
    });
    expect(leave.status).toBe(201);

    const oncall = await admin.agent.get(`/api/teams/${teamId}/oncall`).query({ at: '2030-01-01T06:00:00.000Z' });
    expect(oncall.status).toBe(200);
    expect(oncall.body).toEqual({ memberId: bob.user.memberId, source: 'rotation', coveredFor: alice.user.memberId });

    const invalid = await alice.agent.post('/api/overrides').send({
      memberId: alice.user.memberId, kind: 'leave', from: FUTURE, to: START,
    });
    expect(invalid.status).toBe(400);
  });

  test('alert dedupes, escalates, can be acked and resolved by a paged engineer; other engineers cannot ack', async () => {
    const service = await createService();
    await createRotation([alice.user.memberId, bob.user.memberId], new Date(Date.now() - 60_000).toISOString());
    await createPolicy([{ role: 'primary', timeoutMin: 5 }, { role: 'secondary', timeoutMin: 5 }]);
    const alert = { serviceId: service._id, idempotencyKey: 'workflow-dedupe', severity: 'high', firedAt: new Date().toISOString() };
    const first = await admin.agent.post(`/api/teams/${teamId}/alerts`).send(alert);
    const duplicate = await admin.agent.post(`/api/teams/${teamId}/alerts`).send(alert);
    expect(first.status).toBe(200);
    expect(duplicate.status).toBe(200);
    expect(duplicate.body._id).toBe(first.body._id);
    expect(first.body.assignedTo).toBe(alice.user.memberId);

    // Move the persisted timeout past the current time to inject an overdue
    // escalation while exercising the normal GET -> advance -> persist API path.
    const firedAt = new Date(Date.now() - 10 * 60_000);
    const escalatedAt = new Date(Date.now() - 5 * 60_000);
    await Incident.updateOne({ _id: first.body._id }, {
      $set: {
        firedAt,
        escalateAt: escalatedAt,
        events: [
          { type: 'triggered', actor: null, at: firedAt, note: null },
          { type: 'assigned', actor: null, at: firedAt, note: String(alice.user.memberId) },
        ],
      },
    });

    const path = `/api/incidents/${first.body._id}`;
    const escalated = await admin.agent.get(path);
    expect(escalated.status).toBe(200);
    expect(escalated.body.assignedTo).toBe(bob.user.memberId);
    expect(escalated.body.level).toBe(1);
    expect(escalated.body.events.map((event) => event.type)).toEqual(['triggered', 'assigned', 'escalated']);
    expect(escalated.body.events[2].note).toBe(bob.user.memberId);

    expect((await carol.agent.post(`${path}/ack`)).status).toBe(403);
    const acknowledged = await bob.agent.post(`${path}/ack`);
    expect(acknowledged.status).toBe(200);
    expect(acknowledged.body.status).toBe('acknowledged');

    const resolved = await bob.agent.post(`${path}/resolve`);
    expect(resolved.status).toBe(200);
    expect(resolved.body.status).toBe('resolved');
    expect(resolved.body.events.map((event) => event.type)).toEqual([
      'triggered', 'assigned', 'escalated', 'acknowledged', 'resolved',
    ]);
    expect(resolved.body.events.map((event) => new Date(event.at).getTime())).toEqual(
      [...resolved.body.events].map((event) => new Date(event.at).getTime()).sort((a, b) => a - b)
    );
    expect(resolved.body.events.find((event) => event.type === 'acknowledged').actorName).toBe('Bob');
    expect(resolved.body.events.find((event) => event.type === 'resolved').actorName).toBe('Bob');
  });

  test('a Team B user cannot read a Team A incident', async () => {
    const serviceA = await createService();
    await createRotation([alice.user.memberId, bob.user.memberId], new Date(Date.now() - 60_000).toISOString());
    await createPolicy([{ role: 'primary', timeoutMin: 5 }]);
    const created = await admin.agent.post(`/api/teams/${teamId}/alerts`).send({
      serviceId: serviceA._id, idempotencyKey: 'team-a-alert', severity: 'high', firedAt: new Date().toISOString(),
    });
    expect(created.status).toBe(200);

    const teamB = await signup('admin-b@workflows.test', 'Team B');
    const denied = await teamB.agent.get(`/api/incidents/${created.body._id}`);
    expect(denied.status).toBe(404);
  });

  test('simulate and compare produce the same summary for matching policies', async () => {
    const service = await createService();
    await createRotation([alice.user.memberId, bob.user.memberId]);
    const levels = [{ role: 'primary', timeoutMin: 5 }, { role: 'secondary', timeoutMin: 10 }];
    const policyA = await createPolicy(levels, 1);
    const policyB = await createPolicy(levels, 2);
    const alerts = [{ id: 'workflow-alert', serviceId: service._id, firedAt: START }];
    const responseDelaysMin = { [alice.user.memberId]: 2, [bob.user.memberId]: 2 };

    const simulated = await admin.agent.post(`/api/teams/${teamId}/simulate`).send({
      alerts, policyId: policyA._id, responseDelaysMin,
    });
    const compared = await admin.agent.post(`/api/teams/${teamId}/compare`).send({
      alerts, policyAId: policyA._id, policyBId: policyB._id, responseDelaysMin,
    });
    expect(simulated.status).toBe(200);
    expect(compared.status).toBe(200);
    expect(compared.body.a).toEqual(simulated.body.summary);
    expect(compared.body.b).toEqual(simulated.body.summary);
  });
});
