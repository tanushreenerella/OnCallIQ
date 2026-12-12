const Team = require('../models/Team');
const Rotation = require('../models/Rotation');
const Override = require('../models/Override');
const Member = require('../models/Member');
const Service = require('../models/Service');
const EscalationPolicy = require('../models/EscalationPolicy');
const Incident = require('../models/Incident');
const { advanceAndPersist, notifyMember } = require('../services/incidentAdvancement');

const { whoIsOnCall } = require('../engine/resolver');
const { findCoverageGaps } = require('../engine/coverage');
const { simulateAlerts, comparePolicies } = require('../engine/simulate');
const { resolveTarget } = require('../engine/escalation');
const { pickResponder } = require('../engine/routing');
const { fairnessScores, suggestSwap } = require('../engine/fairness');
const { slaStatus, SLA_TARGETS } = require('../engine/sla');

const {
  toEngineRotation,
  toEngineOverrides,
  toEngineMembers,
  toEngineServices,
  toEngineTeam,
  toEnginePolicy,
  toEnginePages,
} = require('../utils/engineAdapters');
const { notFound, httpError } = require('../utils/httpErrors');

function findOwnTeam(req) {
  return Team.findOne({ $and: [{ _id: req.params.id }, { _id: req.user.teamId }] });
}

async function loadTeamAndRotation(req) {
  const team = await findOwnTeam(req);
  if (!team) return { error: notFound('Team not found') };

  const rotation = await Rotation.findOne({ teamId: team._id });
  if (!rotation) return { error: notFound('Rotation not found for team') };

  return { team, rotation };
}

async function getOncall(req, res, next) {
  const team = await findOwnTeam(req);
  if (!team) return next(notFound('Team not found'));

  // A new team has no rotation yet: nobody is on call, which is not an error.
  const rotation = await Rotation.findOne({ teamId: team._id });

  const overrides = await Override.find({ teamId: team._id });

  const result = whoIsOnCall(
    { rotation: rotation && toEngineRotation(rotation), overrides: toEngineOverrides(overrides) },
    req.query.at
  );

  res.json(result);
}

async function getGaps(req, res, next) {
  const team = await findOwnTeam(req);
  if (!team) return next(notFound('Team not found'));

  // A new team has no rotation yet: nobody is on call, which is not an error.
  const rotation = await Rotation.findOne({ teamId: team._id });

  const overrides = await Override.find({ teamId: team._id });

  let gaps;
  try {
    gaps = findCoverageGaps(
      { rotation: rotation && toEngineRotation(rotation), overrides: toEngineOverrides(overrides) },
      req.query.from,
      req.query.to
    );
  } catch (err) {
    if (err instanceof RangeError) return next(httpError(400, err.message));
    throw err;
  }

  res.json({ gaps });
}

// Mean minutes from firing to acknowledgement; null if nothing was acknowledged.
function mttaMinutes(incidents) {
  const times = incidents.flatMap(({ firedAt, events }) => {
    const ack = events.find((event) => event.type === 'acknowledged');
    return ack ? [(ack.at - firedAt) / 60000] : [];
  });
  return times.length ? times.reduce((sum, time) => sum + time, 0) / times.length : null;
}

async function getAnalytics(req, res, next) {
  const team = await findOwnTeam(req);
  if (!team) return next(notFound('Team not found'));

  const now = new Date();
  // Escalations are applied lazily, so bring overdue incidents up to date first.
  const due = await Incident.find({ teamId: team._id, status: 'triggered', escalateAt: { $lte: now } });
  await Promise.all(due.map((incident) => advanceAndPersist(incident, now)));

  const [incidents, members, rotation, overrides] = await Promise.all([
    Incident.find({ teamId: team._id }).select('severity status firedAt events').lean(),
    Member.find({ teamId: team._id }),
    Rotation.findOne({ teamId: team._id }),
    Override.find({ teamId: team._id }),
  ]);

  const names = new Map(members.map((member) => [member._id.toString(), member.name]));
  const scores = fairnessScores(toEnginePages(incidents), toEngineMembers(members));

  res.json({
    totalIncidents: incidents.length,
    pagesPerMember: Object.fromEntries(scores.map((row) => [row.memberId, row.pages])),
    mttaMin: mttaMinutes(incidents),
    slaBreaches: incidents.filter((incident) => slaStatus(incident, SLA_TARGETS, now).breached).length,
    fairness: scores.map((row) => ({ ...row, name: names.get(row.memberId) })),
    suggestedSwap: suggestSwap(
      scores,
      { rotation: rotation && toEngineRotation(rotation), overrides: toEngineOverrides(overrides) },
      now
    ),
  });
}

async function simulate(req, res, next) {
  const { team, rotation, error } = await loadTeamAndRotation(req);
  if (error) return next(error);

  const policy = await EscalationPolicy.findOne({ _id: req.body.policyId, teamId: team._id });
  if (!policy) return next(notFound('Policy not found for team'));

  const overrides = await Override.find({ teamId: team._id });
  const members = await Member.find({ teamId: team._id });
  const services = await Service.find({ ownerTeamId: team._id });

  const result = simulateAlerts({
    alerts: req.body.alerts,
    services: toEngineServices(services),
    members: toEngineMembers(members),
    team: toEngineTeam(team),
    rotation: toEngineRotation(rotation),
    overrides: toEngineOverrides(overrides),
    policy: toEnginePolicy(policy),
    responseDelaysMin: req.body.responseDelaysMin,
  });

  res.json(result);
}

async function compare(req, res, next) {
  const { team, rotation, error } = await loadTeamAndRotation(req);
  if (error) return next(error);

  const [policyA, policyB] = await Promise.all([
    EscalationPolicy.findOne({ _id: req.body.policyAId, teamId: team._id }),
    EscalationPolicy.findOne({ _id: req.body.policyBId, teamId: team._id }),
  ]);
  if (!policyA) return next(notFound('Policy A not found for team'));
  if (!policyB) return next(notFound('Policy B not found for team'));

  const overrides = await Override.find({ teamId: team._id });
  const members = await Member.find({ teamId: team._id });
  const services = await Service.find({ ownerTeamId: team._id });

  const result = comparePolicies(
    {
      alerts: req.body.alerts,
      services: toEngineServices(services),
      members: toEngineMembers(members),
      team: toEngineTeam(team),
      rotation: toEngineRotation(rotation),
      overrides: toEngineOverrides(overrides),
      responseDelaysMin: req.body.responseDelaysMin,
    },
    toEnginePolicy(policyA),
    toEnginePolicy(policyB)
  );

  res.json(result);
}

async function createAlert(req, res, next) {
  const team = await findOwnTeam(req);
  if (!team) return next(notFound('Team not found'));

  const service = await Service.findOne({ _id: req.body.serviceId, ownerTeamId: team._id });
  if (!service) return next(notFound('Service not found for team'));

  const rotation = await Rotation.findOne({ teamId: team._id });
  const overrides = await Override.find({ teamId: team._id });
  const members = await Member.find({ teamId: team._id });
  const policy = await EscalationPolicy.findOne({ teamId: team._id }).sort({ version: -1 });
  const firedAt = new Date();
  const engineRotation = rotation && toEngineRotation(rotation);
  const engineOverrides = toEngineOverrides(overrides);
  const engineTeam = toEngineTeam(team);

  let assignedTo = null;
  if (engineRotation) {
    const responder = pickResponder(
      {
        service: toEngineServices([service])[0],
        members: toEngineMembers(members),
        rotation: engineRotation,
        overrides: engineOverrides,
      },
      firedAt
    );
    assignedTo = responder ? responder.memberId : null;
  }

  const escalationTargets = policy
    ? policy.levels.map((level) =>
        resolveTarget(level.role, {
          rotation: engineRotation,
          overrides: engineOverrides,
          team: engineTeam,
          firedAt,
          primaryMemberId: assignedTo,
        })
      )
    : [];
  const events = [{ type: 'triggered', actor: null, at: firedAt, note: null }];
  if (assignedTo) {
    events.push({ type: 'assigned', actor: null, at: firedAt, note: String(assignedTo) });
  }

  const incidentKey = { teamId: team._id, idempotencyKey: req.body.idempotencyKey };
  let incident = await Incident.findOne(incidentKey);
  let created = false;
  if (!incident) {
    try {
      incident = await Incident.create({
        teamId: team._id,
        serviceId: service._id,
        policyId: policy ? policy._id : null,
        idempotencyKey: req.body.idempotencyKey,
        severity: req.body.severity,
        firedAt,
        status: 'triggered',
        assignedTo,
        level: 0,
        escalateAt: policy && policy.levels[0]
          ? new Date(firedAt.getTime() + policy.levels[0].timeoutMin * 60 * 1000)
          : null,
        pagedMemberIds: assignedTo ? [assignedTo] : [],
        escalationTargets,
        events,
      });
      created = true;
    } catch (err) {
      if (err.code !== 11000) throw err;
      incident = await Incident.findOne(incidentKey);
    }
  }

  if (created && assignedTo) {
    try {
      await notifyMember(
        assignedTo,
        team._id,
        incident._id,
        'assigned',
        `${service.name} incident assigned to you.`
      );
    } catch (err) {
      console.error('Failed to notify assigned incident recipient', err);
    }
  }

  incident.events.sort((a, b) => new Date(a.at) - new Date(b.at));
  res.status(200).json(incident);
}

module.exports = { getOncall, getGaps, getAnalytics, simulate, compare, createAlert };
