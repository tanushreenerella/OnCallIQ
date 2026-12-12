const express = require('express');
const controller = require('../controllers/teamController');
const engineController = require('../controllers/teamEngineController');
const { validate } = require('../middleware/validate');
const teamValidator = require('../validators/team.validator');
const engineValidator = require('../validators/engine.validator');
const incidentValidator = require('../validators/incident.validator');
const incidentRateLimit = require('../middleware/incidentRateLimit');
const { requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', controller.list);
router.get('/:id', controller.getById);
router.post('/', requireRole('admin'), validate(teamValidator.create), controller.create);
router.patch('/:id', requireRole('admin'), validate(teamValidator.update), controller.update);
router.delete('/:id', requireRole('admin'), controller.remove);

router.get('/:id/oncall', validate(engineValidator.oncallQuery, 'query'), engineController.getOncall);
router.get('/:id/gaps', validate(engineValidator.gapsQuery, 'query'), engineController.getGaps);
router.get('/:id/shifts/mine', engineController.getMyShifts);
router.get('/:id/analytics', requireRole('admin'), engineController.getAnalytics);
router.get('/:id/analytics/mine', engineController.getMyAnalytics);
router.post('/:id/simulate', requireRole('admin'), validate(engineValidator.simulateBody), engineController.simulate);
router.post('/:id/compare', requireRole('admin'), validate(engineValidator.compareBody), engineController.compare);
router.post('/:id/alerts', requireRole('admin'), incidentRateLimit, validate(incidentValidator.alertCreate), engineController.createAlert);

module.exports = router;
