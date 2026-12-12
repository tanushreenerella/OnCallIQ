const { z } = require('zod');
const { objectId } = require('./common');

const create = z.object({
  name: z.string().min(1),
  ownerTeamId: objectId,
  requiredSkill: z.string().min(1),
  dependsOn: z.array(objectId).default([]),
  runbook: z.string().min(1),
});

const update = create.partial();

module.exports = { create, update };
