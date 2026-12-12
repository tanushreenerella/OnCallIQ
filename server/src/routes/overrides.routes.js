const express = require('express');
const controller = require('../controllers/overrideController');
const { validate } = require('../middleware/validate');
const overrideValidator = require('../validators/override.validator');
const { requireRole } = require('../middleware/auth');
const { ownTeam } = require('../middleware/ownTeam');

const router = express.Router();

router.get('/', controller.list);
router.get('/:id', controller.getById);
// Engineers may add and delete their own overrides; the controller checks whose.
router.post('/', validate(overrideValidator.create), ownTeam(), controller.create);
router.patch('/:id', requireRole('admin'), validate(overrideValidator.update), ownTeam(), controller.update);
router.delete('/:id', controller.remove);

module.exports = router;
