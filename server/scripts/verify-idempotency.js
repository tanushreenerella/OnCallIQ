// Fires 10 identical alerts at once at the real app, backed by an in-memory
// MongoDB, and checks that only one incident is stored. Repeats with fresh keys
// because a single round can miss a race by luck. Exits 1 on failure.
//   npm run verify:idempotency
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'verify-idempotency';

const app = require('../src/app');
const Incident = require('../src/models/Incident');

const CONCURRENT_ALERTS = 10;
const ROUNDS = 5; // 50 alerts in total; the API allows 60 a minute

async function main() {
  const mongod = await MongoMemoryServer.create({ binary: { version: '7.0.14' } });
  let server;
  try {
    await mongoose.connect(mongod.getUri());
    // The unique (teamId, idempotencyKey) index is what decides the race.
    await Incident.init();
    server = app.listen(0, '127.0.0.1');
    await new Promise((resolve, reject) => {
      server.once('listening', resolve);
      server.once('error', reject);
    });

    const baseUrl = `http://127.0.0.1:${server.address().port}/api`;
    let cookie = '';
    const post = async (path, body) => {
      const res = await fetch(baseUrl + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Cookie: cookie },
        body: JSON.stringify(body),
      });
      return { status: res.status, body: await res.json(), setCookie: res.headers.get('set-cookie') };
    };

    const signup = await post('/auth/signup', {
      name: 'Admin', email: 'admin@example.com', password: 'password123', teamName: 'Team',
    });
    assert.equal(signup.status, 201, `signup failed: ${JSON.stringify(signup.body)}`);
    cookie = signup.setCookie.split(';')[0];

    const service = await post('/services', { name: 'Database', requiredSkill: 'db', runbook: 'r' });
    assert.equal(service.status, 201, `creating a service failed: ${JSON.stringify(service.body)}`);

    const alert = {
      serviceId: service.body._id,
      severity: 'high',
      firedAt: new Date().toISOString(),
    };
    const path = `/teams/${signup.body.user.teamId}/alerts`;
    const atOnce = (send) => Promise.all(Array.from({ length: CONCURRENT_ALERTS }, send));

    // Open the HTTP and database connections first. Otherwise they open one by
    // one, the alerts run nearly in sequence, and the race is never tested.
    for (let i = 0; i < 3; i += 1) {
      await atOnce(async () => (await fetch(`${baseUrl}/incidents`, { headers: { Cookie: cookie } })).json());
    }

    for (let round = 1; round <= ROUNDS; round += 1) {
      const idempotencyKey = `alert-${round}`;
      const responses = await atOnce(() => post(path, { ...alert, idempotencyKey }));

      const incidents = await Incident.countDocuments({ idempotencyKey });
      assert.equal(incidents, 1, `round ${round}: expected exactly 1 incident, found ${incidents}`);
      assert.deepEqual(responses.map((res) => res.status), Array(CONCURRENT_ALERTS).fill(200));
      assert.equal(new Set(responses.map((res) => res.body._id)).size, 1, 'responses name different incidents');
    }

    console.log(
      `PASS: ${CONCURRENT_ALERTS} concurrent identical alerts created 1 incident, in each of ${ROUNDS} rounds`
    );
  } finally {
    if (server) {
      server.closeAllConnections();
      server.close();
    }
    await mongoose.disconnect();
    await mongod.stop();
  }
}

main().catch((err) => {
  console.error(`FAIL: ${err.message}`);
  process.exitCode = 1;
});
