const EscalationPolicy = require('../models/EscalationPolicy');
const { notFound } = require('../utils/httpErrors');
const pagination = require('../utils/pagination');

async function list(req, res) {
  const { skip, limit } = pagination(req.query);
  const policies = await EscalationPolicy.find().skip(skip).limit(limit);
  res.json(policies);
}

async function getById(req, res, next) {
  const policy = await EscalationPolicy.findById(req.params.id);
  if (!policy) return next(notFound('Policy not found'));
  res.json(policy);
}

async function create(req, res) {
  const policy = await EscalationPolicy.create(req.body);
  res.status(201).json(policy);
}

async function update(req, res, next) {
  const policy = await EscalationPolicy.findById(req.params.id);
  if (!policy) return next(notFound('Policy not found'));
  policy.set(req.body);
  await policy.save();
  res.json(policy);
}

async function remove(req, res, next) {
  const policy = await EscalationPolicy.findByIdAndDelete(req.params.id);
  if (!policy) return next(notFound('Policy not found'));
  res.status(204).end();
}

module.exports = { list, getById, create, update, remove };
