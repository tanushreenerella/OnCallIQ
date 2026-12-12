const express = require('express');
const controller = require('../controllers/policyController');
const { validate } = require('../middleware/validate');
const policyValidator = require('../validators/policy.validator');

const router = express.Router();

router.get('/', controller.list);
router.get('/:id', controller.getById);
router.post('/', validate(policyValidator.create), controller.create);
router.patch('/:id', validate(policyValidator.update), controller.update);
router.delete('/:id', controller.remove);

module.exports = router;
