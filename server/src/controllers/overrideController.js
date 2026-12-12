const Override = require('../models/Override');
const { notFound } = require('../utils/httpErrors');
const pagination = require('../utils/pagination');

async function list(req, res) {
  const { skip, limit } = pagination(req.query);
  const overrides = await Override.find().skip(skip).limit(limit);
  res.json(overrides);
}

async function getById(req, res, next) {
  const override = await Override.findById(req.params.id);
  if (!override) return next(notFound('Override not found'));
  res.json(override);
}

async function create(req, res) {
  const override = await Override.create(req.body);
  res.status(201).json(override);
}

async function update(req, res, next) {
  const override = await Override.findById(req.params.id);
  if (!override) return next(notFound('Override not found'));
  override.set(req.body);
  await override.save();
  res.json(override);
}

async function remove(req, res, next) {
  const override = await Override.findByIdAndDelete(req.params.id);
  if (!override) return next(notFound('Override not found'));
  res.status(204).end();
}

module.exports = { list, getById, create, update, remove };
