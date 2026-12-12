const { z } = require('zod');
const { objectId } = require('./common');

const create = z
  .object({
    teamId: objectId.optional(),
    memberId: objectId,
    from: z.coerce.date(),
    to: z.coerce.date(),
    kind: z.enum(['leave', 'swap']),
  })
  .refine((data) => data.to > data.from, { message: 'to must be after from', path: ['to'] });

// Cross-field (to > from) is not re-checked here when only one side is
// provided on a partial update; the Override model's own validator catches
// it at save time since controllers load + set + save the full document.
const update = z.object({
  teamId: objectId.optional(),
  memberId: objectId,
  from: z.coerce.date(),
  to: z.coerce.date(),
  kind: z.enum(['leave', 'swap']),
}).partial();

module.exports = { create, update };
