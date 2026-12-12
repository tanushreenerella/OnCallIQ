const express = require('express');
const controller = require('../controllers/integrationController');
const { validate } = require('../middleware/validate');
const { requireRole } = require('../middleware/auth');
const { createKey } = require('../validators/integration.validator');

const router = express.Router();

router.use(requireRole('admin'));
router.get('/keys', controller.listKeys);
router.post('/keys', validate(createKey), controller.createKey);
router.delete('/keys/:id', controller.revokeKey);

module.exports = router;
