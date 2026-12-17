import type { FastifyReply, FastifyRequest } from 'fastify';
import { forbidden, unauthorized } from '../lib/errors.js';
import { supabaseAdmin } from '../lib/supabase.js';
import type { AuthUser, Profile } from '../types.js';

declare module 'fastify' {
  interface FastifyRequest {
    user: AuthUser | null;
  }
}

/**
 * Verifies the Bearer JWT with Supabase Auth (so revoked/expired tokens are rejected),
 * then loads the role from `profiles`. The role is never taken from client input
 * or from an unverified token.
 */
export async function authenticate(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  const header = request.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) throw unauthorized();

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) throw unauthorized('Invalid or expired token');

  const { data: profile, error: profileError } = await supabaseAdmin
    .from('profiles')
    .select('id, name, role')
    .eq('id', data.user.id)
    .maybeSingle<Pick<Profile, 'id' | 'name' | 'role'>>();
  if (profileError) throw profileError; // a real DB problem: surfaces as a logged 500
  if (!profile) throw unauthorized('Account not found');

  request.user = {
    id: profile.id,
    email: data.user.email ?? '',
    name: profile.name,
    role: profile.role,
  };
}

/** Use after `authenticate`. Allows manager and admin only. */
export async function requireStaff(request: FastifyRequest): Promise<void> {
  if (!request.user) throw unauthorized();
  if (request.user.role !== 'admin' && request.user.role !== 'manager') throw forbidden();
}

/** Returns the authenticated user or throws. Avoids non-null assertions in handlers. */
export function currentUser(request: FastifyRequest): AuthUser {
  if (!request.user) throw unauthorized();
  return request.user;
}
