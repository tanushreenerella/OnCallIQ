const { notFound } = require('../utils/httpErrors');

// Pins the body's team reference to the caller's team. Naming another team is a
// 404, the same answer as reading one.
function ownTeam(field = 'teamId') {
  return (req, res, next) => {
    const requested = req.body[field];
    if (requested && requested.toLowerCase() !== String(req.user.teamId)) {
      return next(notFound('Team not found'));
    }
    req.body[field] = String(req.user.teamId);
    return next();
  };
}

module.exports = { ownTeam };
