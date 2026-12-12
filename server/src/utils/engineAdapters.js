// Converts Mongoose documents to the plain, string-keyed shapes the pure
// engine (resolver/escalation/routing/coverage/simulate) expects. Those
// modules compare member ids with ===, which silently fails between two
// ObjectId instances of the same id — every id must become a string here.

function toEngineRotation(rotation) {
  return {
    startAt: rotation.startAt,
    type: rotation.type,
    memberOrder: (rotation.memberOrder || []).map((id) => id.toString()),
  };
}

function toEngineOverrides(overrides) {
  return (overrides || []).map((o) => ({
    memberId: o.memberId.toString(),
    from: o.from,
    to: o.to,
    kind: o.kind,
    createdAt: o.createdAt,
  }));
}

function toEngineMembers(members) {
  return (members || []).map((m) => ({
    memberId: m._id.toString(),
    skills: m.skills || [],
  }));
}

function toEngineServices(services) {
  return (services || []).map((s) => ({
    id: s._id.toString(),
    requiredSkill: s.requiredSkill,
    dependsOn: (s.dependsOn || []).map((id) => id.toString()),
  }));
}

function toEngineTeam(team) {
  return {
    managerId: team.managerId ? team.managerId.toString() : null,
  };
}

function toEnginePolicy(policy) {
  return {
    levels: policy.levels.map((l) => ({ role: l.role, timeoutMin: l.timeoutMin })),
  };
}

// One entry per page actually sent. The paged member's id is in the event note.
function toEnginePages(incidents) {
  return (incidents || []).flatMap((incident) =>
    (incident.events || [])
      .filter((event) => (event.type === 'assigned' || event.type === 'escalated') && event.note)
      .map((event) => ({
        memberId: String(event.note),
        at: event.at,
        severity: incident.severity,
        escalated: event.type === 'escalated',
      }))
  );
}

module.exports = {
  toEnginePages,
  toEngineRotation,
  toEngineOverrides,
  toEngineMembers,
  toEngineServices,
  toEngineTeam,
  toEnginePolicy,
};
