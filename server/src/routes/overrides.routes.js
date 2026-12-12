const express = require('express');
const controller = require('../controllers/overrideController');
const { validate } = require('../middleware/validate');
const overrideValidator = require('../validators/override.validator');

const router = express.Router();

router.get('/', controller.list);
router.get('/:id', controller.getById);
router.post('/', validate(overrideValidator.create), controller.create);
router.patch('/:id', validate(overrideValidator.update), controller.update);
router.delete('/:id', controller.remove);

module.exports = router;
