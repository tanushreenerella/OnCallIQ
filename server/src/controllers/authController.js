const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { createTeamWithAdmin } = require('../services/accountService');
const { isDisabledDemoAccount } = require('../config/demo');
const { COOKIE_NAME, cookieOptions } = require('../middleware/auth');

const SESSION_MS = 24 * 60 * 60 * 1000;

function publicUser(user) {
  return {
    id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    memberId: user.memberId,
    teamId: user.teamId,
  };
}

function startSession(res, user) {
  const token = jwt.sign({}, process.env.JWT_SECRET, {
    subject: user._id.toString(),
    expiresIn: '24h',
  });
  res.cookie(COOKIE_NAME, token, { ...cookieOptions(), maxAge: SESSION_MS });
}

async function signup(req, res) {
  const user = await createTeamWithAdmin(req.body);
  startSession(res, user);
  return res.status(201).json({ user: publicUser(user) });
}

async function login(req, res) {
  const body = req.body || {};
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  const password = typeof body.password === 'string' ? body.password : '';
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required' });
  }

  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user || isDisabledDemoAccount(email) || !(await bcrypt.compare(password, user.passwordHash))) {
    return res.status(401).json({ error: 'Invalid email or password' });
  }

  startSession(res, user);
  return res.json({ user: publicUser(user) });
}

function me(req, res) {
  return res.json({ user: publicUser(req.user) });
}

function logout(req, res) {
  res.clearCookie(COOKIE_NAME, cookieOptions());
  return res.json({ status: 'ok' });
}

module.exports = { signup, login, me, logout };
