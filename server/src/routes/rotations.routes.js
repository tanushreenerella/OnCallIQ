const express = require('express');
const controller = require('../controllers/rotationController');
const { validate } = require('../middleware/validate');
const rotationValidator = require('../validators/rotation.validator');

const router = express.Router();

router.get('/', controller.list);
router.get('/:id', controller.getById);
router.post('/', validate(rotationValidator.create), controller.create);
router.patch('/:id', validate(rotationValidator.update), controller.update);
router.delete('/:id', controller.remove);

module.exports = router;
