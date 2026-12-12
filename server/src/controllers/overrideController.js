const Override = require('../models/Override');
const Member = require('../models/Member');
const { notFound, httpError } = require('../utils/httpErrors');
const { allInTeam } = require('../utils/teamScope');
const pagination = require('../utils/pagination');

// Admins manage everyone's overrides; engineers only their own.
function canManage(user, memberId) {
  return user.role === 'admin' || (user.memberId && String(user.memberId) === String(memberId).toLowerCase());
}

async function list(req, res) {
  const { skip, limit } = pagination(req.query);
  const overrides = await Override.find({ teamId: req.user.teamId }).skip(skip).limit(limit);
  res.json(overrides);
}

async function getById(req, res, next) {
  const override = await Override.findOne({ _id: req.params.id, teamId: req.user.teamId });
  if (!override) return next(notFound('Override not found'));
  res.json(override);
}

async function create(req, res, next) {
  if (!(await allInTeam(Member, [req.body.memberId], req.user.teamId))) {
    return next(notFound('Member not found'));
  }
  if (!canManage(req.user, req.body.memberId)) {
    return next(httpError(403, 'You can only add your own overrides'));
  }
  const override = await Override.create(req.body);
  res.status(201).json(override);
}

async function update(req, res, next) {
  const override = await Override.findOne({ _id: req.params.id, teamId: req.user.teamId });
  if (!override) return next(notFound('Override not found'));
  if (req.body.memberId && !(await allInTeam(Member, [req.body.memberId], req.user.teamId))) {
    return next(notFound('Member not found'));
  }
  override.set(req.body);
  await override.save();
  res.json(override);
}

async function remove(req, res, next) {
  const override = await Override.findOne({ _id: req.params.id, teamId: req.user.teamId });
  if (!override) return next(notFound('Override not found'));
  if (!canManage(req.user, override.memberId)) {
    return next(httpError(403, 'You can only delete your own overrides'));
  }
  await override.deleteOne();
  res.status(204).end();
}

module.exports = { list, getById, create, update, remove };
