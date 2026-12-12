const express = require('express');
const controller = require('../controllers/overrideController');
const { validate } = require('../middleware/validate');
const overrideValidator = require('../validators/override.validator');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/', controller.list);
router.get('/:id', controller.getById);
router.post('/', requireAdmin, validate(overrideValidator.create), controller.create);
router.patch('/:id', requireAdmin, validate(overrideValidator.update), controller.update);
router.delete('/:id', requireAdmin, controller.remove);

module.exports = router;
