const express = require('express');
const controller = require('../controllers/incidentController');
const incidentRateLimit = require('../middleware/incidentRateLimit');

const router = express.Router();

router.get('/', controller.list);
router.get('/mine', controller.mine);
router.get('/:id', controller.getById);
router.post('/:id/ack', incidentRateLimit, controller.ack);
router.post('/:id/resolve', incidentRateLimit, controller.resolve);

module.exports = router;
