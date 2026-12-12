const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const Notification = require('../models/Notification');
const Incident = require('../models/Incident');
const { COOKIE_NAME } = require('../middleware/auth');

let io;

function cookieToken(cookieHeader, cookieName) {
  if (!cookieHeader) return null;
  for (const entry of cookieHeader.split(';')) {
    const separator = entry.indexOf('=');
    if (separator < 0) continue;
    const name = entry.slice(0, separator).trim();
    if (name === cookieName) {
      try {
        return decodeURIComponent(entry.slice(separator + 1).trim());
      } catch {
        return null;
      }
    }
  }
  return null;
}

function attachSocketServer(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
      credentials: true,
    },
  });

  io.use((socket, next) => {
    const token = cookieToken(socket.handshake.headers.cookie, COOKIE_NAME);
    if (!token) return next(new Error('Authentication required'));
    try {
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      if (!payload.sub) return next(new Error('Authentication required'));
      socket.data.userId = String(payload.sub);
      return next();
    } catch {
      return next(new Error('Authentication required'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.data.userId}`);
  });

  return io;
}

async function notify(userId, payload) {
  // Suppress at the delivery boundary so every caller (assignment, escalation,
  // or future notification type) honors the incident's sandbox isolation.
  const incident = await Incident.findById(payload.incidentId).select('source');
  if (incident?.source === 'sandbox') return null;

  const notification = await Notification.create({
    userId,
    incidentId: payload.incidentId,
    type: payload.type,
    message: payload.message,
  });
  if (io) io.to(`user:${String(userId)}`).emit('notification', notification.toObject());
  return notification;
}

module.exports = { attachSocketServer, notify };
