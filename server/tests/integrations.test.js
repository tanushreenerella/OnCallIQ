const IntegrationKey = require('../src/models/IntegrationKey');
const Incident = require('../src/models/Incident');
const request = require('supertest');
const app = require('../src/app');
const db = require('./setup/db');
const { signup } = require('./setup/auth');

jest.setTimeout(60000);

let admin;
let otherAdmin;
let teamId;
let ownService;
let otherService;
let rawKey;

beforeAll(async () => {
  await db.connect();
  await IntegrationKey.init();
});

beforeEach(async () => {
  await db.clearDatabase();
  admin = await signup('integration-admin@example.test', 'Team A');
  teamId = admin.user.teamId;
  otherAdmin = await signup('integration-other@example.test', 'Team B');
  ownService = await createService(admin, 'API');
  otherService = await createService(otherAdmin, 'Other API');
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
});
