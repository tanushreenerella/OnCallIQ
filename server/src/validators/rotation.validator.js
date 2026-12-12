const { z } = require('zod');
const { objectId } = require('./common');

const create = z.object({
  teamId: objectId,
  type: z.enum(['daily', 'weekly']),
  startAt: z.coerce.date(),
  memberOrder: z.array(objectId).default([]),
});

const update = create.partial();

module.exports = { create, update };
