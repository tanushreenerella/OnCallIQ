const express = require('express');
const controller = require('../controllers/memberController');
const { validate } = require('../middleware/validate');
const memberValidator = require('../validators/member.validator');
const { requireRole } = require('../middleware/auth');
const { ownTeam } = require('../middleware/ownTeam');

const router = express.Router();

router.get('/', controller.list);
router.get('/:id', controller.getById);
router.post('/', requireRole('admin'), validate(memberValidator.create), ownTeam(), controller.create);
router.patch('/:id', requireRole('admin'), validate(memberValidator.update), ownTeam(), controller.update);
router.delete('/:id', requireRole('admin'), controller.remove);

module.exports = router;
