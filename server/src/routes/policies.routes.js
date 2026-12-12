const express = require('express');
const controller = require('../controllers/policyController');
const { validate } = require('../middleware/validate');
const policyValidator = require('../validators/policy.validator');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/', controller.list);
router.get('/:id', controller.getById);
router.post('/', requireAdmin, validate(policyValidator.create), controller.create);
router.patch('/:id', requireAdmin, validate(policyValidator.update), controller.update);
router.delete('/:id', requireAdmin, controller.remove);

module.exports = router;
