const express = require('express');
const controller = require('../controllers/integrationController');
const { validate } = require('../middleware/validate');
const { authenticateIntegrationKey } = require('../middleware/integrationApiKey');
const incidentRateLimit = require('../middleware/incidentRateLimit');
const { inboundAlert } = require('../validators/integration.validator');

const router = express.Router();

router.post('/alerts', incidentRateLimit, authenticateIntegrationKey, validate(inboundAlert), controller.receiveAlert);

module.exports = router;
