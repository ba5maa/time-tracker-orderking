import { z } from 'zod';

const email = z.string().trim().toLowerCase().pipe(z.email().max(254));
const password = z.string().min(8, 'Password must be at least 8 characters').max(72);

export const registerBody = z.object({
  name: z.string().trim().min(1).max(100),
  email,
  password,
});

export const loginBody = z.object({
  email,
  password: z.string().min(1).max(72),
});

export const forgotPasswordBody = z.object({ email });

export const updateProfileBody = z.object({ name: z.string().trim().min(1, 'Name is required').max(100) });

export const changePasswordBody = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password').max(72),
    newPassword: password,
  })
  .refine((b) => b.newPassword !== b.currentPassword, {
    message: 'The new password must be different from the current one',
    path: ['newPassword'],
  });

export const resetPasswordBody = z.object({
  /** The access token from the password-reset email link. */
  accessToken: z.string().min(20).max(4096),
  newPassword: password,
});
