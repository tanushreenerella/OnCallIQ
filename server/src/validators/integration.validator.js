const { z } = require('zod');

const createKey = z.object({
  name: z.string().trim().min(1).max(100),
  environment: z.enum(['sandbox', 'production']),
});

const inboundAlert = z.object({
  service: z.string().trim().min(1).max(200),
  severity: z.enum(['low', 'medium', 'high', 'critical']),
  title: z.string().trim().min(1).max(200),
  metadata: z.record(z.string(), z.unknown()).optional(),
  idempotencyKey: z.string().trim().min(1).max(200),
});

module.exports = { createKey, inboundAlert };
