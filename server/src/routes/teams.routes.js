const express = require('express');
const controller = require('../controllers/teamController');
const engineController = require('../controllers/teamEngineController');
const { validate } = require('../middleware/validate');
const teamValidator = require('../validators/team.validator');
const engineValidator = require('../validators/engine.validator');
const incidentValidator = require('../validators/incident.validator');
const incidentRateLimit = require('../middleware/incidentRateLimit');

const router = express.Router();

router.get('/', controller.list);
router.get('/:id', controller.getById);
router.post('/', validate(teamValidator.create), controller.create);
router.patch('/:id', validate(teamValidator.update), controller.update);
router.delete('/:id', controller.remove);

router.get('/:id/oncall', validate(engineValidator.oncallQuery, 'query'), engineController.getOncall);
router.get('/:id/gaps', validate(engineValidator.gapsQuery, 'query'), engineController.getGaps);
router.post('/:id/simulate', validate(engineValidator.simulateBody), engineController.simulate);
router.post('/:id/compare', validate(engineValidator.compareBody), engineController.compare);
router.post('/:id/alerts', incidentRateLimit, validate(incidentValidator.alertCreate), engineController.createAlert);

module.exports = router;
