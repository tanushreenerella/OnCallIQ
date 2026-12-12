const { z } = require('zod');
const { objectId } = require('./common');

const create = z.object({
  name: z.string().min(1),
});

// A manager must already be a member, so it can only be set on an existing team.
const update = create.extend({ managerId: objectId }).partial();

module.exports = { create, update };
