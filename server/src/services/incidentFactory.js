const { pickResponder } = require('../engine/routing');
const { resolveTarget } = require('../engine/escalation');
const {
  toEngineRotation,
  toEngineOverrides,
  toEngineMembers,
  toEngineServices,
  toEngineTeam,
} = require('../utils/engineAdapters');

// Fields of a new incident fired at `firedAt`: who is paged first, who each
// escalation level would page, and the opening events. Takes Mongoose
// documents; `rotation` and `policy` may be null.
function newIncidentFields({ team, service, members, rotation, overrides, policy, severity, idempotencyKey, firedAt }) {
  const engineRotation = rotation && toEngineRotation(rotation);
  const engineOverrides = toEngineOverrides(overrides);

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
          team: toEngineTeam(team),
          firedAt,
          primaryMemberId: assignedTo,
        })
      )
    : [];
  const events = [{ type: 'triggered', actor: null, at: firedAt, note: null }];
  if (assignedTo) {
    events.push({ type: 'assigned', actor: null, at: firedAt, note: String(assignedTo) });
  }

  return {
    teamId: team._id,
    serviceId: service._id,
    policyId: policy ? policy._id : null,
    idempotencyKey,
    severity,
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
  };
}

module.exports = { newIncidentFields };
