const Member = require('../models/Member');
const { notFound } = require('../utils/httpErrors');

async function list(req, res) {
  const members = await Member.find();
  res.json(members);
}

async function getById(req, res, next) {
  const member = await Member.findById(req.params.id);
  if (!member) return next(notFound('Member not found'));
  res.json(member);
}

async function create(req, res) {
  const member = await Member.create(req.body);
  res.status(201).json(member);
}

async function update(req, res, next) {
  const member = await Member.findById(req.params.id);
  if (!member) return next(notFound('Member not found'));
  member.set(req.body);
  await member.save();
  res.json(member);
}

async function remove(req, res, next) {
  const member = await Member.findByIdAndDelete(req.params.id);
  if (!member) return next(notFound('Member not found'));
  res.status(204).end();
}

module.exports = { list, getById, create, update, remove };
