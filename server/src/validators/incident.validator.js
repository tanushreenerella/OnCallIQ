const { z } = require('zod');
const { objectId } = require('./common');

const alertCreate = z.object({
  serviceId: objectId,
  idempotencyKey: z.string().min(1),
  severity: z.enum(['low', 'medium', 'high', 'critical']),
  firedAt: z.coerce.date(),
});

const ackResolveBody = z.object({
  memberId: objectId,
});

const noteCreate = z.object({
  text: z.string().trim().min(1).max(500),
});

module.exports = { alertCreate, ackResolveBody, noteCreate };
