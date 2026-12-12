const express = require('express');
const controller = require('../controllers/incidentController');
const { validate } = require('../middleware/validate');
const notificationValidator = require('../validators/notification.validator');

const router = express.Router();

router.get('/', controller.listNotifications);
router.post('/read', validate(notificationValidator.markRead), controller.markNotificationsRead);

module.exports = router;
