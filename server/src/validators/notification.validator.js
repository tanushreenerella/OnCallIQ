const { z } = require('zod');
const { objectId } = require('./common');

const markRead = z.object({
  notificationIds: z.array(objectId).min(1).max(50),
});

module.exports = { markRead };
