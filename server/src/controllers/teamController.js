const Team = require('../models/Team');
const Member = require('../models/Member');
const IntegrationKey = require('../models/IntegrationKey');
const { notFound } = require('../utils/httpErrors');
const { allInTeam } = require('../utils/teamScope');
const pagination = require('../utils/pagination');

// A user's only team is their own; any other id looks like it doesn't exist.
const ownTeam = (req) => ({ $and: [{ _id: req.params.id }, { _id: req.user.teamId }] });

async function list(req, res) {
  const { skip, limit } = pagination(req.query);
  const teams = await Team.find({ _id: req.user.teamId }).skip(skip).limit(limit);
  res.json(teams);
}

async function getById(req, res, next) {
  const team = await Team.findOne(ownTeam(req));
  if (!team) return next(notFound('Team not found'));
  res.json(team);
}

async function create(req, res) {
  const team = await Team.create(req.body);
  res.status(201).json(team);
}

async function update(req, res, next) {
  const team = await Team.findOne(ownTeam(req));
  if (!team) return next(notFound('Team not found'));
  if (req.body.managerId && !(await allInTeam(Member, [req.body.managerId], req.user.teamId))) {
    return next(notFound('Member not found'));
  }
  team.set(req.body);
  await team.save();
  res.json(team);
}

async function remove(req, res, next) {
  const team = await Team.findOneAndDelete(ownTeam(req));
  if (!team) return next(notFound('Team not found'));
  await IntegrationKey.deleteMany({ teamId: team._id });
  res.status(204).end();
}

module.exports = { list, getById, create, update, remove };
