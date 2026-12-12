const { z } = require('zod');
const { objectId } = require('./common');
const { email, password } = require('./auth.validator');

const fields = z.object({
  name: z.string().trim().min(1),
  teamId: objectId.optional(),
  skills: z.array(z.string()),
  timezone: z.string().min(1),
});

const create = fields.extend({
  skills: fields.shape.skills.default([]),
  timezone: fields.shape.timezone.default('UTC'),
  email,
  password,
});

// Built from the default-free fields: zod applies defaults inside .partial(),
// which would reset anything the caller left out.
const update = fields.partial();

module.exports = { create, update };
