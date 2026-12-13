const { z } = require('zod');

const email = z.string().trim().toLowerCase().email();
// bcrypt ignores everything past 72 bytes, so reject rather than truncate.
const password = z
  .string()
  .min(8)
  .refine((value) => Buffer.byteLength(value) <= 72, { message: 'must be at most 72 bytes' });

const signup = z.object({
  name: z.string().trim().min(1).max(100),
  email,
  password,
  teamName: z.string().trim().min(1).max(100),
});

const changePassword = z.object({
  currentPassword: password,
  newPassword: password,
}).refine((value) => value.currentPassword !== value.newPassword, {
  path: ['newPassword'],
  message: 'must differ from current password',
});

module.exports = { signup, email, password, changePassword };
