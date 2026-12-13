const request = require('supertest');
const app = require('../src/app');
const User = require('../src/models/User');
const Team = require('../src/models/Team');
const Member = require('../src/models/Member');
const db = require('./setup/db');
const { PASSWORD, signup, addEngineer } = require('./setup/auth');

jest.setTimeout(60000);

const SERVICE = { name: 'Database', requiredSkill: 'db', runbook: 'r' };
const RANGE = { from: '2026-01-01T00:00:00.000Z', to: '2026-01-02T00:00:00.000Z' };

let a;
let b;
let engineer;

beforeAll(async () => {
  await db.connect();
  await User.init();
  a = await signup('a@example.com', 'Team A');
  b = await signup('b@example.com', 'Team B');
  engineer = await addEngineer(a, 'eng@example.com');
});

afterAll(async () => {
  await db.closeDatabase();
});

test('signup returns 201 and creates a team, its admin and a matching member', async () => {
  const { user } = await signup('new@example.com', 'New Team');
  expect(user.role).toBe('admin');
  expect(await Team.findById(user.teamId)).toMatchObject({ name: 'New Team' });
  expect(String((await Member.findById(user.memberId)).teamId)).toBe(user.teamId);
});

test('signup rejects a duplicate email with 409, ignoring case, and a short password with 400', async () => {
  const body = { name: 'X', email: 'A@Example.com', password: PASSWORD, teamName: 'X' };
  const teams = await Team.countDocuments();
  expect((await request(app).post('/api/auth/signup').send(body)).status).toBe(409);
  const short = { ...body, email: 'short@example.com', password: '1234567' };
  expect((await request(app).post('/api/auth/signup').send(short)).status).toBe(400);
  expect(await Team.countDocuments()).toBe(teams);
});

test('wrong password and missing token return 401', async () => {
  const wrong = await request(app).post('/api/auth/login').send({ email: 'a@example.com', password: 'nope-nope' });
  expect(wrong.status).toBe(401);
  expect((await request(app).get('/api/services')).status).toBe(401);
  expect((await request(app).patch('/api/auth/password').send({ currentPassword: PASSWORD, newPassword: 'newpassword' })).status).toBe(401);
});

test('password change validates current and new passwords and updates the bcrypt credential', async () => {
  const wrongCurrent = await a.agent.patch('/api/auth/password').send({ currentPassword: 'wrong-pass', newPassword: 'different123' });
  expect(wrongCurrent.status).toBe(401);
  const weakNew = await a.agent.patch('/api/auth/password').send({ currentPassword: PASSWORD, newPassword: 'short' });
  expect(weakNew.status).toBe(400);
  const same = await a.agent.patch('/api/auth/password').send({ currentPassword: PASSWORD, newPassword: PASSWORD });
  expect(same.status).toBe(400);
  const changed = await a.agent.patch('/api/auth/password').send({ currentPassword: PASSWORD, newPassword: 'replacement123' });
  expect(changed.status).toBe(200);
  expect((await request(app).post('/api/auth/login').send({ email: 'a@example.com', password: 'replacement123' })).status).toBe(200);
  expect((await request(app).post('/api/auth/login').send({ email: 'a@example.com', password: PASSWORD })).status).toBe(401);
});

test('an engineer can read but not write admin resources', async () => {
  const service = (await a.agent.post('/api/services').send(SERVICE)).body;
  expect((await engineer.agent.get(`/api/services/${service._id}`)).status).toBe(200);
  expect((await engineer.agent.delete(`/api/services/${service._id}`)).status).toBe(403);
  for (const path of ['teams', 'members', 'services', 'rotations', 'policies']) {
    expect((await engineer.agent.post(`/api/${path}`).send({})).status).toBe(403);
    expect((await engineer.agent.patch(`/api/${path}/${service._id}`).send({})).status).toBe(403);
    expect((await engineer.agent.delete(`/api/${path}/${service._id}`)).status).toBe(403);
  }
  for (const action of ['simulate', 'compare']) {
    expect((await engineer.agent.post(`/api/teams/${a.user.teamId}/${action}`).send({})).status).toBe(403);
  }
  expect((await a.agent.get(`/api/services/${service._id}`)).status).toBe(200);
});

test('an engineer manages only their own overrides', async () => {
  const own = await engineer.agent
    .post('/api/overrides')
    .send({ ...RANGE, kind: 'leave', memberId: engineer.user.memberId });
  expect(own.status).toBe(201);
  const body = { ...RANGE, kind: 'leave', memberId: a.user.memberId };
  expect((await engineer.agent.post('/api/overrides').send(body)).status).toBe(403);
  const others = (await a.agent.post('/api/overrides').send(body)).body;
  expect((await engineer.agent.delete(`/api/overrides/${others._id}`)).status).toBe(403);
  expect((await engineer.agent.delete(`/api/overrides/${own.body._id}`)).status).toBe(204);
});

test("Team A gets 404 for every kind of Team B's data", async () => {
  const create = async (path, body) => {
    const res = await b.agent.post(`/api/${path}`).send(body);
    expect(res.status).toBe(201);
    return res.body._id;
  };
  const serviceId = await create('services', SERVICE);
  const ids = {
    services: serviceId,
    members: b.user.memberId,
    teams: b.user.teamId,
    rotations: await create('rotations', { type: 'daily', startAt: RANGE.from, memberOrder: [b.user.memberId] }),
    policies: await create('policies', { version: 1, levels: [{ role: 'primary', timeoutMin: 5 }] }),
    overrides: await create('overrides', { ...RANGE, kind: 'leave', memberId: b.user.memberId }),
  };
  const fired = await b.agent.post(`/api/teams/${b.user.teamId}/alerts`).send({
    serviceId, idempotencyKey: 'k', severity: 'high', firedAt: RANGE.from,
  });
  expect(fired.status).toBe(200);
  ids.incidents = fired.body._id;

  for (const [path, id] of Object.entries(ids)) {
    expect((await b.agent.get(`/api/${path}/${id}`)).status).toBe(200);
    expect((await a.agent.get(`/api/${path}/${id}`)).status).toBe(404);
    const list = (await a.agent.get(`/api/${path}`)).body;
    expect(list.map((item) => item._id)).not.toContain(id);
    if (path === 'incidents') continue;
    expect((await a.agent.patch(`/api/${path}/${id}`).send({})).status).toBe(404);
    expect((await a.agent.delete(`/api/${path}/${id}`)).status).toBe(404);
  }
  expect((await a.agent.get(`/api/services/${serviceId}/impact`)).status).toBe(404);
  expect((await a.agent.post(`/api/incidents/${ids.incidents}/resolve`)).status).toBe(404);
  expect((await a.agent.post(`/api/incidents/${ids.incidents}/notes`).send({ text: 'x' })).status).toBe(404);
  const gaps = await a.agent.get(`/api/teams/${b.user.teamId}/gaps`).query(RANGE);
  expect(gaps.status).toBe(404);

  // Nor can Team A write into Team B, or point its own records at B's.
  const send = (path, body) => a.agent.post(`/api/${path}`).send(body);
  expect((await send('services', { ...SERVICE, ownerTeamId: b.user.teamId })).status).toBe(404);
  expect((await send('services', { ...SERVICE, dependsOn: [serviceId] })).status).toBe(404);
  expect((await send('overrides', { ...RANGE, kind: 'swap', memberId: b.user.memberId })).status).toBe(404);
  expect((await send('rotations', { type: 'daily', startAt: RANGE.from, memberOrder: [b.user.memberId] })).status).toBe(404);
});

test('a partial service update keeps dependsOn', async () => {
  const base = (await a.agent.post('/api/services').send(SERVICE)).body;
  const child = (await a.agent.post('/api/services').send({ ...SERVICE, dependsOn: [base._id] })).body;
  const res = await a.agent.patch(`/api/services/${child._id}`).send({ name: 'Renamed' });
  expect(res.body).toMatchObject({ name: 'Renamed', dependsOn: [base._id] });
});

test('a new team without a rotation reads as uncovered, not as an error', async () => {
  const path = `/api/teams/${a.user.teamId}`;
  const oncall = await a.agent.get(`${path}/oncall`).query({ at: RANGE.from });
  expect([oncall.status, oncall.body]).toEqual([200, null]);
  const gaps = await a.agent.get(`${path}/gaps`).query(RANGE);
  expect([gaps.status, gaps.body.gaps]).toEqual([200, [RANGE]]);
});

test('removing a member ends their access, and admins cannot remove themselves', async () => {
  const leaver = await addEngineer(a, 'leaver@example.com');
  expect((await a.agent.delete(`/api/members/${leaver.user.memberId}`)).status).toBe(204);
  expect((await leaver.agent.get('/api/services')).status).toBe(401);
  expect((await a.agent.delete(`/api/members/${a.user.memberId}`)).status).toBe(409);
});

test('demo accounts only work in demo mode', async () => {
  const { passwordHash } = await User.findOne({ email: 'b@example.com' }).select('+passwordHash');
  await User.create({
    name: 'Demo', email: 'admin@oncalliq.demo', passwordHash, role: 'admin', teamId: a.user.teamId,
  });
  const credentials = { email: 'admin@oncalliq.demo', password: PASSWORD };
  const agent = request.agent(app);

  process.env.DEMO_MODE = 'true';
  expect((await agent.post('/api/auth/login').send(credentials)).status).toBe(200);
  expect((await agent.patch('/api/auth/password').send({ currentPassword: PASSWORD, newPassword: 'changed123' })).status).toBe(403);
  delete process.env.DEMO_MODE;
  expect((await agent.post('/api/auth/login').send(credentials)).status).toBe(401);
  expect((await agent.get('/api/services')).status).toBe(401);
});

// Last on purpose: it exhausts the login limiter for this file.
test('repeated failed logins are rate limited', async () => {
  let status;
  for (let i = 0; i < 11; i += 1) {
    const res = await request(app).post('/api/auth/login').send({ email: 'a@example.com', password: 'wrong-password' });
    status = res.status;
  }
  expect(status).toBe(429);
});
