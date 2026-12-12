const express = require('express');
const controller = require('../controllers/incidentController');
const { validate } = require('../middleware/validate');
const incidentValidator = require('../validators/incident.validator');

const router = express.Router();

router.get('/', controller.list);
router.get('/:id', controller.getById);
router.post('/:id/ack', validate(incidentValidator.ackResolveBody), controller.ack);
router.post('/:id/resolve', validate(incidentValidator.ackResolveBody), controller.resolve);

module.exports = router;
