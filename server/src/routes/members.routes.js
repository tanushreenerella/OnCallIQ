const express = require('express');
const controller = require('../controllers/memberController');
const { validate } = require('../middleware/validate');
const memberValidator = require('../validators/member.validator');
const { requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/', controller.list);
router.get('/:id', controller.getById);
router.post('/', requireAdmin, validate(memberValidator.create), controller.create);
router.patch('/:id', requireAdmin, validate(memberValidator.update), controller.update);
router.delete('/:id', requireAdmin, controller.remove);

module.exports = router;
