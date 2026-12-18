import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { env } from '../config/env.js';
import { badRequest, conflict, unauthorized } from '../lib/errors.js';
import { createAnonClient, supabaseAdmin } from '../lib/supabase.js';
import { authenticate, currentUser } from '../plugins/auth.js';
import { ensureProfile } from '../services/profiles.js';
import { signedAvatarUrl } from '../services/storage.js';
import {
  changePasswordBody, forgotPasswordBody, loginBody, registerBody, resetPasswordBody, updateProfileBody,
} from '../schemas/auth.js';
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

  /**
   * Finishes a password reset. The token must come from a reset email (a recovery session): a normal
   * password-login token is refused, so a stolen session cannot be used to skip the current-password check.
   */
  app.post('/reset-password', { ...strictLimit, schema: { body: resetPasswordBody } }, async (req) => {
    const invalid = () => badRequest('This reset link is invalid or has expired. Request a new one.');
    const { accessToken, newPassword } = req.body;
    const { data, error } = await supabaseAdmin.auth.getUser(accessToken); // also checks signature and expiry
    if (error || !data.user) throw invalid();
    if (!isRecoveryToken(accessToken)) throw invalid();
    const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(data.user.id, { password: newPassword });
    if (updateError) throw updateError;
    return { message: 'Password updated' };
  });

  // Only the display name is editable here. Role and weekly target are never accepted from the client.
  app.patch('/me', { preValidation: authenticate, schema: { body: updateProfileBody } }, async (req) => {
    const user = currentUser(req);
    const { error } = await supabaseAdmin.from('profiles').update({ name: req.body.name }).eq('id', user.id);
    if (error) throw error;
    return { name: req.body.name };
  });

  app.post(
    '/me/password',
    { ...strictLimit, preValidation: authenticate, schema: { body: changePasswordBody } },
    async (req) => {
      const user = currentUser(req);
      // Re-verify the current password so a stolen token alone cannot change it.
      const { error: verifyError } = await createAnonClient().auth.signInWithPassword({
        email: user.email ?? '',
        password: req.body.currentPassword,
      });
      // 400, not 401: the client treats 401 as "session expired" and signs the user out.
      if (verifyError) throw badRequest('Current password is incorrect');
      const { error } = await supabaseAdmin.auth.admin.updateUserById(user.id, { password: req.body.newPassword });
      if (error) throw error;
      return { message: 'Password updated' };
    },
  );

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

/** True for a session created by an emailed one-time link (amr "otp") and not by a password login. */
function isRecoveryToken(token: string): boolean {
  try {
    const payload = JSON.parse(Buffer.from(token.split('.')[1] ?? '', 'base64url').toString()) as { amr?: { method?: string }[] };
    const methods = (payload.amr ?? []).map((a) => a.method);
    return methods.includes('otp') && !methods.includes('password');
  } catch {
    return false;
  }
}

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
