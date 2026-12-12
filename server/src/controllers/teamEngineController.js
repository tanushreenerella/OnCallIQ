const Team = require('../models/Team');
const Rotation = require('../models/Rotation');
const Override = require('../models/Override');
const Member = require('../models/Member');
const Service = require('../models/Service');
const EscalationPolicy = require('../models/EscalationPolicy');

const { whoIsOnCall } = require('../engine/resolver');
const { findCoverageGaps } = require('../engine/coverage');
const { simulateAlerts, comparePolicies } = require('../engine/simulate');

const {
  toEngineRotation,
  toEngineOverrides,
  toEngineMembers,
  toEngineServices,
  toEngineTeam,
  toEnginePolicy,
} = require('../utils/engineAdapters');
const { notFound, httpError } = require('../utils/httpErrors');

async function loadTeamAndRotation(teamId) {
  const team = await Team.findById(teamId);
  if (!team) return { error: notFound('Team not found') };

  const rotation = await Rotation.findOne({ teamId: team._id });
  if (!rotation) return { error: notFound('Rotation not found for team') };

  return { team, rotation };
}

async function getOncall(req, res, next) {
  const { team, rotation, error } = await loadTeamAndRotation(req.params.id);
  if (error) return next(error);

  const overrides = await Override.find({ teamId: team._id });

  const result = whoIsOnCall(
    { rotation: toEngineRotation(rotation), overrides: toEngineOverrides(overrides) },
    req.query.at
  );

  res.json(result);
}

async function getGaps(req, res, next) {
  const { team, rotation, error } = await loadTeamAndRotation(req.params.id);
  if (error) return next(error);

  const overrides = await Override.find({ teamId: team._id });

  let gaps;
  try {
    gaps = findCoverageGaps(
      { rotation: toEngineRotation(rotation), overrides: toEngineOverrides(overrides) },
      req.query.from,
      req.query.to
    );
  } catch (err) {
    if (err instanceof RangeError) return next(httpError(400, err.message));
    throw err;
  }

  res.json({ gaps });
}

async function simulate(req, res, next) {
  const { team, rotation, error } = await loadTeamAndRotation(req.params.id);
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
  const { team, rotation, error } = await loadTeamAndRotation(req.params.id);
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

module.exports = { getOncall, getGaps, simulate, compare };
