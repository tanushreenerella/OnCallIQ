const { z } = require('zod');
const { objectId } = require('./common');

const create = z.object({
  name: z.string().min(1),
  teamId: objectId,
  skills: z.array(z.string()).default([]),
  timezone: z.string().min(1),
});

const update = create.partial();

module.exports = { create, update };
