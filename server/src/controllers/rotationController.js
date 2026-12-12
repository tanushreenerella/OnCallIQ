const Rotation = require('../models/Rotation');
const Member = require('../models/Member');
const { notFound, conflict } = require('../utils/httpErrors');
const { allInTeam } = require('../utils/teamScope');
const pagination = require('../utils/pagination');

async function list(req, res) {
  const { skip, limit } = pagination(req.query);
  const rotations = await Rotation.find({ teamId: req.user.teamId }).skip(skip).limit(limit);
  res.json(rotations);
}

async function getById(req, res, next) {
  const rotation = await Rotation.findOne({ _id: req.params.id, teamId: req.user.teamId });
  if (!rotation) return next(notFound('Rotation not found'));
  res.json(rotation);
}

async function create(req, res, next) {
  if (!(await allInTeam(Member, req.body.memberOrder, req.user.teamId))) {
    return next(notFound('Member not found'));
  }
  const existing = await Rotation.findOne({ teamId: req.user.teamId });
  if (existing) return next(conflict('Team already has a rotation'));

  const rotation = await Rotation.create(req.body);
  res.status(201).json(rotation);
}

async function update(req, res, next) {
  const rotation = await Rotation.findOne({ _id: req.params.id, teamId: req.user.teamId });
  if (!rotation) return next(notFound('Rotation not found'));
  if (!(await allInTeam(Member, req.body.memberOrder, req.user.teamId))) {
    return next(notFound('Member not found'));
  }
  rotation.set(req.body);
  await rotation.save();
  res.json(rotation);
}

async function remove(req, res, next) {
  const rotation = await Rotation.findOneAndDelete({ _id: req.params.id, teamId: req.user.teamId });
  if (!rotation) return next(notFound('Rotation not found'));
  res.status(204).end();
}

module.exports = { list, getById, create, update, remove };
