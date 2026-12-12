const { z } = require('zod');
const { objectId } = require('./common');

const level = z.object({
  role: z.enum(['primary', 'secondary', 'manager']),
  timeoutMin: z.number().int().min(1),
});

const create = z.object({
  teamId: objectId.optional(),
  version: z.number().int().min(1),
  levels: z.array(level).min(1),
});

const update = create.partial();

module.exports = { create, update };
