require('dotenv').config();
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const Team = require('./models/Team');
const Member = require('./models/Member');
const Rotation = require('./models/Rotation');
const Override = require('./models/Override');
const Service = require('./models/Service');
const EscalationPolicy = require('./models/EscalationPolicy');
const User = require('./models/User');
const Incident = require('./models/Incident');
const Notification = require('./models/Notification');
const IntegrationKey = require('./models/IntegrationKey');
const { buildDemoIncidents } = require('./services/demoIncidents');
const { DEMO_EMAILS, DEMO_PASSWORD, isDemoMode } = require('./config/demo');

const DAY_MS = 24 * 60 * 60 * 1000;

function lastMondayUTC(from = new Date()) {
  const d = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()));
  const daysSinceMonday = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - daysSinceMonday);
  return d;
}

// Removes only the demo accounts' team and everything in it. Other teams in the
// same database are left alone.
async function removeDemoTeam() {
  const teamIds = await User.distinct('teamId', { email: { $in: DEMO_EMAILS } });
  const inTeam = { teamId: { $in: teamIds } };
  const userIds = await User.distinct('_id', inTeam);

  await Notification.deleteMany({ userId: { $in: userIds } });
  await IntegrationKey.deleteMany(inTeam);
  await Service.deleteMany({ ownerTeamId: { $in: teamIds } });
  await Promise.all([Incident, Override, Rotation, EscalationPolicy, Member].map((Model) => Model.deleteMany(inTeam)));
  await Team.deleteMany({ _id: { $in: teamIds } });
  // Last, so an interrupted run can still find the team next time.
  await User.deleteMany(inTeam);
}

async function seed() {
  if (!isDemoMode()) {
    throw new Error('Seeding replaces the demo team and creates demo accounts; set DEMO_MODE=true to allow it');
  }
  await mongoose.connect(process.env.MONGO_URI);

  await removeDemoTeam();

  const team = await Team.create({ name: 'Platform' });

  const [alice, bob, carol, dave] = await Member.create([
    { name: 'Alice', teamId: team._id, skills: ['db'], timezone: 'UTC' },
    { name: 'Bob', teamId: team._id, skills: ['api'], timezone: 'UTC' },
    { name: 'Carol', teamId: team._id, skills: ['frontend'], timezone: 'UTC' },
    { name: 'Dave', teamId: team._id, skills: ['db', 'api'], timezone: 'UTC' },
  ]);

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const users = await User.create([
    { name: 'Admin', email: 'admin@oncalliq.demo', passwordHash, role: 'admin', memberId: null, teamId: team._id },
    { name: 'Alice', email: 'alice@oncalliq.demo', passwordHash, role: 'engineer', memberId: alice._id, teamId: team._id },
    { name: 'Bob', email: 'bob@oncalliq.demo', passwordHash, role: 'engineer', memberId: bob._id, teamId: team._id },
    { name: 'Carol', email: 'carol@oncalliq.demo', passwordHash, role: 'engineer', memberId: carol._id, teamId: team._id },
    { name: 'Dave', email: 'dave@oncalliq.demo', passwordHash, role: 'engineer', memberId: dave._id, teamId: team._id },
  ]);

  team.managerId = alice._id;
  team.memberIds = [alice._id, bob._id, carol._id, dave._id];
  await team.save();

  const rotation = await Rotation.create({
    teamId: team._id,
    type: 'weekly',
    // Four weeks back is one full cycle: it covers the incident history and
    // leaves the same person on call this week.
    startAt: new Date(lastMondayUTC().getTime() - 28 * DAY_MS),
    memberOrder: [alice._id, bob._id, carol._id, dave._id],
  });

  const now = new Date();

  const leaveOverride = await Override.create({
    teamId: team._id,
    memberId: alice._id,
    kind: 'leave',
    from: new Date(now.getTime() - 60 * 60 * 1000),
    to: new Date(now.getTime() + 60 * 60 * 1000),
  });

  const swapOverride = await Override.create({
    teamId: team._id,
    memberId: bob._id,
    kind: 'swap',
    from: new Date(now.getTime() + 7 * DAY_MS),
    to: new Date(now.getTime() + 8 * DAY_MS),
  });

  const database = await Service.create({
    name: 'Database',
    ownerTeamId: team._id,
    requiredSkill: 'db',
    runbook: 'Check connection pool saturation; fail over to the replica if the primary is unreachable.',
  });

  const payments = await Service.create({
    name: 'Payments',
    ownerTeamId: team._id,
    requiredSkill: 'api',
    dependsOn: [database._id],
    runbook: 'Check the gateway status page; retry queued transactions once the gateway is healthy.',
  });

  const auth = await Service.create({
    name: 'Auth',
    ownerTeamId: team._id,
    requiredSkill: 'api',
    runbook: 'Check the token issuer health endpoint and certificate expiry.',
  });

  const policyV1 = await EscalationPolicy.create({
    teamId: team._id,
    version: 1,
    levels: [
      { role: 'primary', timeoutMin: 5 },
      { role: 'secondary', timeoutMin: 10 },
      { role: 'manager', timeoutMin: 15 },
    ],
  });

  const policyV2 = await EscalationPolicy.create({
    teamId: team._id,
    version: 2,
    levels: [
      { role: 'primary', timeoutMin: 15 },
      { role: 'secondary', timeoutMin: 15 },
      { role: 'manager', timeoutMin: 30 },
    ],
  });

  const incidents = await Incident.create(
    buildDemoIncidents(
      {
        team,
        members: [alice, bob, carol, dave],
        users,
        rotation,
        overrides: [leaveOverride, swapOverride],
        policy: policyV2,
        services: [database, payments, auth],
      },
      now
    )
  );

  console.log(
    JSON.stringify(
      {
        team: team._id.toString(),
        demoUsers: {
          password: DEMO_PASSWORD,
          admin: 'admin@oncalliq.demo',
          engineers: [
            'alice@oncalliq.demo',
            'bob@oncalliq.demo',
            'carol@oncalliq.demo',
            'dave@oncalliq.demo',
          ],
        },
        members: {
          alice: alice._id.toString(),
          bob: bob._id.toString(),
          carol: carol._id.toString(),
          dave: dave._id.toString(),
        },
        rotation: rotation._id.toString(),
        overrides: {
          leave: leaveOverride._id.toString(),
          swap: swapOverride._id.toString(),
        },
        services: {
          database: database._id.toString(),
          payments: payments._id.toString(),
          auth: auth._id.toString(),
        },
        policies: {
          v1: policyV1._id.toString(),
          v2: policyV2._id.toString(),
        },
        incidents: incidents.length,
      },
      null,
      2
    )
  );

  await mongoose.connection.close();
  process.exit(0);
}

seed().catch((err) => {
  console.error('Seed failed', err);
  process.exit(1);
});
