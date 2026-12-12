const IntegrationKey = require('../src/models/IntegrationKey');
const Incident = require('../src/models/Incident');
const Notification = require('../src/models/Notification');
const Team = require('../src/models/Team');
const Member = require('../src/models/Member');
const User = require('../src/models/User');
const Rotation = require('../src/models/Rotation');
const EscalationPolicy = require('../src/models/EscalationPolicy');
const Service = require('../src/models/Service');
const request = require('supertest');
const app = require('../src/app');
const db = require('./setup/db');
const { signup, addEngineer } = require('./setup/auth');
const { hashApiKey } = require('../src/middleware/integrationApiKey');
const { advanceAndPersist } = require('../src/services/incidentAdvancement');
const { DEMO_EMAILS } = require('../src/config/demo');
const { attachSocketServer } = require('../src/services/notificationService');
const http = require('node:http');

jest.setTimeout(60000);

let admin;
let otherAdmin;
let teamId;
let ownService;
let otherService;
let rawKey;
let socketIo;
let socketEmit;

beforeAll(async () => {
  await db.connect();
  await IntegrationKey.init();
  socketIo = attachSocketServer(http.createServer());
  socketEmit = jest.fn();
  jest.spyOn(socketIo, 'to').mockReturnValue({ emit: socketEmit });
});

beforeEach(async () => {
  await db.clearDatabase();
  admin = await signup('integration-admin@example.test', 'Team A');
  teamId = admin.user.teamId;
  ownService = await createService(admin, 'API');
  const created = await admin.agent.post('/api/integrations/keys').send({
    name: 'Test integration',
    environment: 'production',
  });
  expect(created.status).toBe(201);
  rawKey = created.body.key;
});

afterEach(async () => {
  await db.clearDatabase();
});

afterAll(async () => {
  await db.closeDatabase();
  socketIo.close();
});

async function createService(account, name) {
  const response = await account.agent.post('/api/services').send({
    name,
    ownerTeamId: account.user.teamId,
    requiredSkill: 'api',
    runbook: 'Check the service.',
  });
  expect(response.status).toBe(201);
  return response.body;
}

function sendAlert(payload, key = rawKey) {
  return request(app)
    .post('/api/integrations/v1/alerts')
    .set('X-API-Key', key)
    .send(payload);
}

describe('inbound integration API', () => {
  test('rejects a bad key with 401', async () => {
    const response = await sendAlert({
      service: ownService._id,
      severity: 'high',
      title: 'Database unavailable',
      idempotencyKey: 'bad-key-alert',
    }, 'not-a-valid-key');

    expect(response.status).toBe(401);
  });

  test('rejects an invalid alert with 400', async () => {
    const response = await sendAlert({
      service: ownService._id,
      severity: 'urgent',
      title: '',
      idempotencyKey: 'invalid-alert',
    });

    expect(response.status).toBe(400);
  });

  test('does not allow a key to target a service from another team', async () => {
    otherAdmin = await signup('integration-other@example.test', 'Team B');
    otherService = await createService(otherAdmin, 'Other API');
    const response = await sendAlert({
      service: otherService._id,
      severity: 'high',
      title: 'Cross-team alert',
      idempotencyKey: 'cross-team-alert',
    });

    expect(response.status).toBe(404);
  });

  test('returns the same incident for a repeated idempotency key', async () => {
    const payload = {
      service: ownService._id,
      severity: 'critical',
      title: 'Database unavailable',
      metadata: { region: 'test' },
      idempotencyKey: 'same-alert-key',
    };
    const first = await sendAlert(payload);
    const duplicate = await sendAlert(payload);

    expect(first.status).toBe(200);
    expect(first.body).toEqual(expect.objectContaining({
      status: 'triggered',
      duplicate: false,
    }));
    expect(duplicate.status).toBe(200);
    expect(duplicate.body).toEqual(expect.objectContaining({
      incidentId: first.body.incidentId,
      status: first.body.status,
      assignedTo: first.body.assignedTo,
      duplicate: true,
    }));
    expect(await Incident.countDocuments({ teamId, idempotencyKey: 'same-alert-key' })).toBe(1);
    const saved = await Incident.findById(first.body.incidentId);
    expect(saved.title).toBe(payload.title);
    expect(saved.metadata).toEqual(payload.metadata);
  });

  test('creates keys with 32 random bytes and stores only their SHA-256 hash', async () => {
    expect(rawKey).toMatch(/^[a-f0-9]{64}$/);
    const stored = await IntegrationKey.findOne({ teamId }).select('+keyHash');
    expect(stored.keyHash).not.toBe(rawKey);
    expect(stored.keyHash).toMatch(/^[a-f0-9]{64}$/);
    const listed = await admin.agent.get('/api/integrations/keys');
    expect(listed.status).toBe(200);
    expect(listed.body[0]).not.toHaveProperty('key');
    expect(listed.body[0]).not.toHaveProperty('keyHash');
  });

  test('sandbox alert assignment and escalation do not create notifications', async () => {
    socketIo.to.mockClear();
    socketEmit.mockClear();
    const { team, service, members, key } = await createDemoSandboxFixture();
    const response = await sendAlert({
      service: service._id,
      severity: 'high',
      title: 'Sandbox alert',
      idempotencyKey: 'sandbox-notification-isolation',
    }, key);

    expect(response.status).toBe(200);
    const created = await Incident.findById(response.body.incidentId);
    expect(created.source).toBe('sandbox');
    expect(String(created.assignedTo)).toBe(String(members[0]._id));
    expect(created.events.map((event) => event.type)).toEqual(['triggered', 'assigned']);
    expect(await Notification.countDocuments({ incidentId: created._id })).toBe(0);
    expect(socketIo.to).not.toHaveBeenCalled();
    expect(socketEmit).not.toHaveBeenCalled();

    await Incident.updateOne({ _id: created._id }, { $set: { escalateAt: new Date(Date.now() - 60_000) } });
    const escalated = await advanceAndPersist(await Incident.findById(created._id));

    expect(escalated.level).toBe(1);
    expect(String(escalated.assignedTo)).toBe(String(members[1]._id));
    expect(escalated.events.map((event) => event.type)).toEqual(['triggered', 'assigned', 'escalated']);
    expect(await Notification.countDocuments({ incidentId: created._id })).toBe(0);
    expect(socketIo.to).not.toHaveBeenCalled();
    expect(socketEmit).not.toHaveBeenCalled();
    expect(String(escalated.teamId)).toBe(String(team._id));
  });

  test('production alerts still create assignment and escalation notifications', async () => {
    socketIo.to.mockClear();
    socketEmit.mockClear();
    const alice = await addEngineer(admin, 'delivery-alice@example.test', { name: 'Alice', skills: ['api'] });
    const bob = await addEngineer(admin, 'delivery-bob@example.test', { name: 'Bob', skills: ['api'] });
    const rotation = await admin.agent.post('/api/rotations').send({
      type: 'daily',
      startAt: new Date(Date.now() - 60_000).toISOString(),
      memberOrder: [alice.user.memberId, bob.user.memberId],
    });
    expect(rotation.status).toBe(201);
    const policy = await admin.agent.post('/api/policies').send({
      version: 1,
      levels: [{ role: 'primary', timeoutMin: 5 }, { role: 'secondary', timeoutMin: 5 }],
    });
    expect(policy.status).toBe(201);

    const response = await sendAlert({
      service: ownService._id,
      severity: 'high',
      title: 'Production alert',
      idempotencyKey: 'production-notification-delivery',
    });
    expect(response.status).toBe(200);
    const incidentId = response.body.incidentId;
    expect(response.body.assignedTo).toBe(alice.user.memberId);
    expect(await Notification.countDocuments({ incidentId })).toBe(1);
    expect(await Notification.findOne({ incidentId }).lean()).toMatchObject({
      userId: expect.anything(),
      type: 'assigned',
    });

    await Incident.updateOne({ _id: incidentId }, { $set: { escalateAt: new Date(Date.now() - 60_000) } });
    const escalated = await advanceAndPersist(await Incident.findById(incidentId));
    expect(escalated.level).toBe(1);
    expect(String(escalated.assignedTo)).toBe(String(bob.user.memberId));
    expect(await Notification.countDocuments({ incidentId })).toBe(2);
    expect(await Notification.find({ incidentId }).distinct('type')).toEqual(expect.arrayContaining(['assigned', 'escalated']));
    expect(socketIo.to).toHaveBeenCalledTimes(2);
    expect(socketEmit).toHaveBeenCalledTimes(2);
  });
});

async function createDemoSandboxFixture() {
  const team = await Team.create({ name: 'Platform' });
  const members = await Member.create([
    { name: 'Sandbox Alice', teamId: team._id, skills: ['api'], timezone: 'UTC' },
    { name: 'Sandbox Bob', teamId: team._id, skills: ['api'], timezone: 'UTC' },
  ]);
  await Team.updateOne({ _id: team._id }, { $set: { memberIds: members.map((member) => member._id) } });
  await User.create([
    { name: 'Demo Admin', email: DEMO_EMAILS[0], passwordHash: 'test-hash', role: 'admin', memberId: null, teamId: team._id },
    { name: 'Sandbox Alice', email: DEMO_EMAILS[1], passwordHash: 'test-hash', role: 'engineer', memberId: members[0]._id, teamId: team._id },
    { name: 'Sandbox Bob', email: DEMO_EMAILS[2], passwordHash: 'test-hash', role: 'engineer', memberId: members[1]._id, teamId: team._id },
  ]);
  const service = await Service.create({
    name: 'Sandbox API', ownerTeamId: team._id, requiredSkill: 'api', runbook: 'Inspect test traffic.',
  });
  await Rotation.create({
    teamId: team._id,
    type: 'daily',
    startAt: new Date(Date.now() - 60_000),
    memberOrder: members.map((member) => member._id),
  });
  await EscalationPolicy.create({
    teamId: team._id,
    version: 1,
    levels: [{ role: 'primary', timeoutMin: 1 }, { role: 'secondary', timeoutMin: 5 }],
  });
  const key = `sandbox-${'a'.repeat(48)}`;
  await IntegrationKey.create({
    teamId: team._id,
    name: 'Sandbox test key',
    environment: 'sandbox',
    keyHash: hashApiKey(key),
  });
  return { team, service, members, key };
}
