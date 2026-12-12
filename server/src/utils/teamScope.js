// True when every id refers to a document of the given team.
async function allInTeam(Model, ids, teamId, teamField = 'teamId') {
  const unique = [...new Set((ids || []).map((id) => String(id).toLowerCase()))];
  if (unique.length === 0) return true;
  const count = await Model.countDocuments({ _id: { $in: unique }, [teamField]: teamId });
  return count === unique.length;
}

module.exports = { allInTeam };
