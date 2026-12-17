import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  HOST: z.string().default('0.0.0.0'),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  CORS_ORIGINS: z
    .string()
    .default('')
    .transform((v) => v.split(',').map((s) => s.trim()).filter(Boolean)),
  SUPABASE_URL: z.string().url(),
  SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  PASSWORD_RESET_REDIRECT_URL: z.string().url(),
});

const parsed = schema.safeParse(process.env);
if (!parsed.success) {
  // Print only the variable names, never their values.
  const names = parsed.error.issues.map((i) => i.path.join('.')).join(', ');
  console.error(`Invalid or missing environment variables: ${names}`);
  process.exit(1);
}

export const env = parsed.data;
