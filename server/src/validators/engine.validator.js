const { z } = require('zod');
const { objectId } = require('./common');

const oncallQuery = z.object({
  at: z.coerce.date(),
});

const gapsQuery = z.object({
  from: z.coerce.date(),
  to: z.coerce.date(),
});

const alert = z.object({
  id: z.string().min(1),
  serviceId: objectId,
  firedAt: z.coerce.date(),
});

const responseDelaysMin = z.record(z.string(), z.number()).default({});

const simulateBody = z.object({
  alerts: z.array(alert).min(1),
  policyId: objectId,
  responseDelaysMin,
});

const compareBody = z.object({
  alerts: z.array(alert).min(1),
  policyAId: objectId,
  policyBId: objectId,
  responseDelaysMin,
});

module.exports = { oncallQuery, gapsQuery, simulateBody, compareBody };
