import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { env } from '../config/env.js';
import { conflict, unauthorized } from '../lib/errors.js';
import { createAnonClient, supabaseAdmin } from '../lib/supabase.js';
import { authenticate, currentUser } from '../plugins/auth.js';
import { ensureProfile } from '../services/profiles.js';
import { signedAvatarUrl } from '../services/storage.js';
import { forgotPasswordBody, loginBody, registerBody } from '../schemas/auth.js';
import type { Profile } from '../types.js';

// Auth endpoints are brute-force targets: tighter limit than the global one.
const strictLimit = { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } };

export const authRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();

  app.post('/register', { ...strictLimit, schema: { body: registerBody } }, async (req, reply) => {
    const { name, email, password } = req.body;

    // Role is not accepted from the client; the DB trigger always creates 'employee'.
    const { data: created, error } = await supabaseAdmin.auth.admin.createUser({
      email,
      password,
      email_confirm: true, // dev convenience: no confirmation mail needed to sign in
      user_metadata: { name },
    });
    if (error) {
      if (error.code === 'email_exists' || error.status === 422) {
        throw conflict('Unable to register with these details');
      }
      throw error;
    }

    // Name comes from the validated body; role is never accepted from the client.
    await ensureProfile({ id: created.user.id, email, user_metadata: { name } });

    const session = await signIn(email, password);
    return reply.status(201).send(session);
  });

  app.post('/login', { ...strictLimit, schema: { body: loginBody } }, async (req) => {
    return signIn(req.body.email, req.body.password);
  });

  app.post('/forgot-password', { ...strictLimit, schema: { body: forgotPasswordBody } }, async (req) => {
    // Same response whether or not the email exists, to prevent account enumeration.
    const { error } = await createAnonClient().auth.resetPasswordForEmail(req.body.email, {
      redirectTo: env.PASSWORD_RESET_REDIRECT_URL,
    });
    if (error) req.log.warn({ code: error.code }, 'password reset request failed');
    return { message: 'If that email is registered, a reset link has been sent.' };
  });

  app.get('/me', { preValidation: authenticate }, async (req) => {
    const user = currentUser(req);
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('id, name, role, weekly_target_hours, avatar_path, created_at')
      .eq('id', user.id)
      .single<Profile>();
    if (error) throw error;
    return {
      id: data.id,
      email: user.email,
      name: data.name,
      role: data.role,
      weeklyTargetHours: data.weekly_target_hours,
      avatarUrl: await signedAvatarUrl(data.avatar_path),
      createdAt: data.created_at,
    };
  });
};

async function signIn(email: string, password: string) {
  const { data, error } = await createAnonClient().auth.signInWithPassword({ email, password });
  if (error || !data.session) throw unauthorized('Invalid email or password');
  // Backfills the profile for accounts created before the trigger existed.
  await ensureProfile(data.user);
  return {
    accessToken: data.session.access_token,
    refreshToken: data.session.refresh_token,
    expiresAt: data.session.expires_at ?? null,
    user: { id: data.user.id, email: data.user.email ?? email },
  };
}
