const { z } = require('zod');
const { objectId } = require('./common');

const fields = z.object({
  name: z.string().min(1),
  ownerTeamId: objectId.optional(),
  requiredSkill: z.string().min(1),
  dependsOn: z.array(objectId),
  runbook: z.string().min(1),
});

const create = fields.extend({ dependsOn: fields.shape.dependsOn.default([]) });

// Built from the default-free fields: zod applies defaults inside .partial(),
// which would reset dependsOn whenever the caller left it out.
const update = fields.partial();

module.exports = { create, update };
