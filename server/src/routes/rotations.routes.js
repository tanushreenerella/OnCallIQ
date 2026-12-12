const express = require('express');
const controller = require('../controllers/rotationController');
const { validate } = require('../middleware/validate');
const rotationValidator = require('../validators/rotation.validator');
const { requireRole } = require('../middleware/auth');
const { ownTeam } = require('../middleware/ownTeam');

const router = express.Router();

router.get('/', controller.list);
router.get('/:id', controller.getById);
router.post('/', requireRole('admin'), validate(rotationValidator.create), ownTeam(), controller.create);
router.patch('/:id', requireRole('admin'), validate(rotationValidator.update), ownTeam(), controller.update);
router.delete('/:id', requireRole('admin'), controller.remove);

module.exports = router;
