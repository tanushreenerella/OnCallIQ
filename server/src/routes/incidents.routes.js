const express = require('express');
const controller = require('../controllers/incidentController');
const { validate } = require('../middleware/validate');
const incidentValidator = require('../validators/incident.validator');
const incidentRateLimit = require('../middleware/incidentRateLimit');

const router = express.Router();

router.get('/', controller.list);
router.get('/:id', controller.getById);
router.post('/:id/ack', incidentRateLimit, validate(incidentValidator.ackResolveBody), controller.ack);
router.post('/:id/resolve', incidentRateLimit, validate(incidentValidator.ackResolveBody), controller.resolve);

module.exports = router;
