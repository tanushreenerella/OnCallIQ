const Team = require('../models/Team');
const { notFound } = require('../utils/httpErrors');

async function list(req, res) {
  const teams = await Team.find();
  res.json(teams);
}

async function getById(req, res, next) {
  const team = await Team.findById(req.params.id);
  if (!team) return next(notFound('Team not found'));
  res.json(team);
}

async function create(req, res) {
  const team = await Team.create(req.body);
  res.status(201).json(team);
}

async function update(req, res, next) {
  const team = await Team.findById(req.params.id);
  if (!team) return next(notFound('Team not found'));
  team.set(req.body);
  await team.save();
  res.json(team);
}

async function remove(req, res, next) {
  const team = await Team.findByIdAndDelete(req.params.id);
  if (!team) return next(notFound('Team not found'));
  res.status(204).end();
}

module.exports = { list, getById, create, update, remove };
