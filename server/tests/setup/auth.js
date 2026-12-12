const request = require('supertest');
const app = require('../../src/app');

process.env.JWT_SECRET = 'test-secret';

const PASSWORD = 'password123';

// Both return an agent that keeps the session cookie, plus the signed-in user.
async function signup(email, teamName = 'Team') {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/signup').send({ name: 'Admin', email, password: PASSWORD, teamName });
  if (res.status !== 201) throw new Error(`signup failed: ${res.status} ${JSON.stringify(res.body)}`);
  return { agent, user: res.body.user };
}

async function addEngineer(admin, email, fields = {}) {
  const created = await admin.agent
    .post('/api/members')
    .send({ name: 'Engineer', email, password: PASSWORD, ...fields });
  if (created.status !== 201) throw new Error(`add member failed: ${created.status} ${JSON.stringify(created.body)}`);
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/login').send({ email, password: PASSWORD });
  if (res.status !== 200) throw new Error(`login failed: ${res.status}`);
  return { agent, user: res.body.user };
}

module.exports = { PASSWORD, signup, addEngineer };
