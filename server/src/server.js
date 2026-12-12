require('dotenv').config();
const http = require('node:http');
const mongoose = require('mongoose');
const app = require('./app');
const { attachSocketServer } = require('./services/notificationService');
const { advanceOpenIncidents } = require('./services/incidentAdvancement');

const PORT = process.env.PORT || 5000;
const MONGO_URI = process.env.MONGO_URI;
const server = http.createServer(app);

mongoose
  .connect(MONGO_URI)
  .then(() => {
    attachSocketServer(server);
    if (process.env.NODE_ENV !== 'test') {
      const escalationTimer = setInterval(() => {
        advanceOpenIncidents().catch((err) => console.error('Incident escalation poll failed', err));
      }, 30 * 1000);
      escalationTimer.unref();
    }
    server.listen(PORT, () => {
      console.log(`Server listening on port ${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to connect to MongoDB', err);
    process.exit(1);
  });
