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
