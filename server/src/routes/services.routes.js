const express = require('express');
const controller = require('../controllers/serviceController');
const { validate } = require('../middleware/validate');
const serviceValidator = require('../validators/service.validator');

const router = express.Router();

router.get('/', controller.list);
router.get('/:id', controller.getById);
router.post('/', validate(serviceValidator.create), controller.create);
router.patch('/:id', validate(serviceValidator.update), controller.update);
router.delete('/:id', controller.remove);

module.exports = router;
