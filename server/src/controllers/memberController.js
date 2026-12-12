const Member = require('../models/Member');
const Team = require('../models/Team');
const User = require('../models/User');
const { createMemberWithUser } = require('../services/accountService');
const { notFound, conflict } = require('../utils/httpErrors');
const pagination = require('../utils/pagination');

async function list(req, res) {
  const { skip, limit } = pagination(req.query);
  const members = await Member.find({ teamId: req.user.teamId }).skip(skip).limit(limit);
  res.json(members);
}

async function getById(req, res, next) {
  const member = await Member.findOne({ _id: req.params.id, teamId: req.user.teamId });
  if (!member) return next(notFound('Member not found'));
  res.json(member);
}

async function create(req, res) {
  const member = await createMemberWithUser(req.body, req.user.teamId);
  res.status(201).json(member);
}

async function update(req, res, next) {
  const member = await Member.findOne({ _id: req.params.id, teamId: req.user.teamId });
  if (!member) return next(notFound('Member not found'));
  member.set(req.body);
  await member.save();
  res.json(member);
}

async function remove(req, res, next) {
  const teamId = req.user.teamId;
  const member = await Member.findOne({ _id: req.params.id, teamId });
  if (!member) return next(notFound('Member not found'));
  if (String(member._id) === String(req.user.memberId)) {
    return next(conflict('You cannot remove yourself'));
  }
  // The login goes first, so a removed member can never keep access.
  await User.deleteMany({ memberId: member._id, teamId });
  await Member.deleteOne({ _id: member._id, teamId });
  await Team.updateOne({ _id: teamId }, { $pull: { memberIds: member._id } });
  res.status(204).end();
}

module.exports = { list, getById, create, update, remove };
