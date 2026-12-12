const express = require('express');
const controller = require('../controllers/rotationController');
const { validate } = require('../middleware/validate');
const rotationValidator = require('../validators/rotation.validator');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/', controller.list);
router.get('/:id', controller.getById);
router.post('/', requireAdmin, validate(rotationValidator.create), controller.create);
router.patch('/:id', requireAdmin, validate(rotationValidator.update), controller.update);
router.delete('/:id', requireAdmin, controller.remove);

module.exports = router;
