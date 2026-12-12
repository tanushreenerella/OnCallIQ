const express = require('express');

const router = express.Router();

router.use('/teams', require('./teams.routes'));
router.use('/members', require('./members.routes'));
router.use('/services', require('./services.routes'));
router.use('/rotations', require('./rotations.routes'));
router.use('/overrides', require('./overrides.routes'));
router.use('/policies', require('./policies.routes'));
router.use('/incidents', require('./incidents.routes'));
router.use('/notifications', require('./notifications.routes'));
router.use('/integrations', require('./integrations.routes'));

module.exports = router;
