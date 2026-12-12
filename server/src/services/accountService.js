const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const Member = require('../models/Member');
const Team = require('../models/Team');
const User = require('../models/User');
const { isDemoEmail } = require('../config/demo');
const { conflict } = require('../utils/httpErrors');

// The User is written first: its unique email index decides races, so a
// duplicate fails before anything else exists. Later failures are undone by
// hand because transactions need a replica set.
async function createUser(fields, password) {
  if (isDemoEmail(fields.email) || (await User.exists({ email: fields.email }))) {
    throw conflict('An account with this email already exists');
  }
  const passwordHash = await bcrypt.hash(password, 10);
  try {
    return await User.create({ ...fields, passwordHash });
  } catch (err) {
    if (err.code === 11000) throw conflict('An account with this email already exists');
    throw err;
  }
}

async function createTeamWithAdmin({ name, email, password, teamName }) {
  const teamId = new mongoose.Types.ObjectId();
  const memberId = new mongoose.Types.ObjectId();
  const user = await createUser({ name, email, role: 'admin', memberId, teamId }, password);
  try {
    await Member.create({ _id: memberId, name, teamId, timezone: 'UTC' });
    await Team.create({ _id: teamId, name: teamName, memberIds: [memberId], managerId: memberId });
  } catch (err) {
    await Promise.allSettled([User.deleteOne({ _id: user._id }), Member.deleteOne({ _id: memberId })]);
    throw err;
  }
  return user;
}

async function createMemberWithUser({ email, password, ...memberFields }, teamId) {
  const memberId = new mongoose.Types.ObjectId();
  const user = await createUser(
    { name: memberFields.name, email, role: 'engineer', memberId, teamId },
    password
  );
  try {
    const member = await Member.create({ ...memberFields, _id: memberId, teamId });
    await Team.updateOne({ _id: teamId }, { $addToSet: { memberIds: memberId } });
    return { ...member.toObject(), email: user.email };
  } catch (err) {
    await Promise.allSettled([User.deleteOne({ _id: user._id }), Member.deleteOne({ _id: memberId })]);
    throw err;
  }
}

module.exports = { createTeamWithAdmin, createMemberWithUser };
