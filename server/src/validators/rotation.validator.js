const { z } = require('zod');
const { objectId } = require('./common');

const fields = z.object({
  teamId: objectId.optional(),
  type: z.enum(['daily', 'weekly']),
  startAt: z.coerce.date(),
  memberOrder: z.array(objectId),
});

const create = fields.extend({ memberOrder: fields.shape.memberOrder.default([]) });

// Built from the default-free fields: zod applies defaults inside .partial(),
// which would empty memberOrder whenever the caller left it out.
const update = fields.partial();

module.exports = { create, update };
