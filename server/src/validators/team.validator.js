const { z } = require('zod');
const { objectId } = require('./common');

const create = z.object({
  name: z.string().min(1),
  managerId: objectId.optional(),
});

const update = create.partial();

module.exports = { create, update };
