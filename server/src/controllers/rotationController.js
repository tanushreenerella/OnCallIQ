const Rotation = require('../models/Rotation');
const { notFound, conflict } = require('../utils/httpErrors');
const pagination = require('../utils/pagination');

async function list(req, res) {
  const { skip, limit } = pagination(req.query);
  const rotations = await Rotation.find().skip(skip).limit(limit);
  res.json(rotations);
}

async function getById(req, res, next) {
  const rotation = await Rotation.findById(req.params.id);
  if (!rotation) return next(notFound('Rotation not found'));
  res.json(rotation);
}

async function create(req, res, next) {
  const existing = await Rotation.findOne({ teamId: req.body.teamId });
  if (existing) return next(conflict('Team already has a rotation'));

  const rotation = await Rotation.create(req.body);
  res.status(201).json(rotation);
}

async function update(req, res, next) {
  const rotation = await Rotation.findById(req.params.id);
  if (!rotation) return next(notFound('Rotation not found'));
  rotation.set(req.body);
  await rotation.save();
  res.json(rotation);
}

async function remove(req, res, next) {
  const rotation = await Rotation.findByIdAndDelete(req.params.id);
  if (!rotation) return next(notFound('Rotation not found'));
  res.status(204).end();
}

module.exports = { list, getById, create, update, remove };
