const path = require('node:path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const mongoSanitize = require('express-mongo-sanitize');
const cookieParser = require('cookie-parser');
const { authenticate } = require('./middleware/auth');

const app = express();

// The host's proxy terminates TLS. Trusting one hop gives rate limiting the
// client's address instead of the proxy's.
app.set('trust proxy', 1);

app.use(helmet());
app.use(cors({
  origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  credentials: true,
}));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
// Express 5 exposes req.query as a getter only, but express-mongo-sanitize
// assigns to it and would throw on every request. Make it writable first.
app.use((req, res, next) => {
  Object.defineProperty(req, 'query', { value: req.query, writable: true, configurable: true, enumerable: true });
  next();
});
app.use(mongoSanitize());
app.use(morgan('dev'));

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/integrations/v1', require('./routes/integrationInbound.routes'));
app.use('/api', authenticate, require('./routes'));

// In production this server also serves the built client. Unknown paths get
// index.html so client-side routes survive a refresh; API and Socket.IO paths don't.
if (process.env.NODE_ENV === 'production') {
  const clientDist = path.join(__dirname, '../../client/dist');
  app.use(express.static(clientDist));
  app.get(/^\/(?!(?:api|socket\.io)(?:\/|$))/i, (req, res) => {
    res.sendFile('index.html', { root: clientDist });
  });
}

app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

app.use((err, req, res, next) => {
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return res.status(409).json({ error: `Duplicate value for ${field}` });
  }

  const status = err.status || 500;
  res.status(status).json({ error: err.message || 'Internal server error' });
});

module.exports = app;
