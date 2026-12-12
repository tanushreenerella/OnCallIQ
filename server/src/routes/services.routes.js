const express = require('express');
const controller = require('../controllers/serviceController');
const { validate } = require('../middleware/validate');
const serviceValidator = require('../validators/service.validator');
const { requireRole } = require('../middleware/auth');
const { ownTeam } = require('../middleware/ownTeam');

const router = express.Router();

router.get('/', controller.list);
router.get('/:id', controller.getById);
router.get('/:id/impact', controller.impact);
router.post('/', requireRole('admin'), validate(serviceValidator.create), ownTeam('ownerTeamId'), controller.create);
router.patch('/:id', requireRole('admin'), validate(serviceValidator.update), ownTeam('ownerTeamId'), controller.update);
router.delete('/:id', requireRole('admin'), controller.remove);

module.exports = router;
