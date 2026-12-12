const express = require('express');
const controller = require('../controllers/memberController');
const { validate } = require('../middleware/validate');
const memberValidator = require('../validators/member.validator');

const router = express.Router();

router.get('/', controller.list);
router.get('/:id', controller.getById);
router.post('/', validate(memberValidator.create), controller.create);
router.patch('/:id', validate(memberValidator.update), controller.update);
router.delete('/:id', controller.remove);

module.exports = router;
