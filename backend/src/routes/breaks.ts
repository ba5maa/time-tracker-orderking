import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { conflict, notFound } from '../lib/errors.js';
import { supabaseAdmin } from '../lib/supabase.js';
import { authenticate, currentUser } from '../plugins/auth.js';
import { loadBreakRules } from '../services/entries.js';
import { idParams } from '../schemas/timeEntries.js';

interface BreakWithEntry {
  id: string;
  start_at: string;
  end_at: string | null;
  entry: { user_id: string; clock_out: string | null };
}

/** PATCH /breaks/:id/end and GET /break-rules (so the app can show the rules). */
export const breakRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  app.addHook('preValidation', authenticate);

  app.patch('/breaks/:id/end', { schema: { params: idParams } }, async (req) => {
    const user = currentUser(req);
    const { data: brk, error } = await supabaseAdmin
      .from('breaks')
      .select('id, start_at, end_at, entry:time_entries!inner(user_id, clock_out)')
      .eq('id', req.params.id)
      .maybeSingle<BreakWithEntry>();
    if (error) throw error;
    // Someone else's break is reported as missing, not forbidden, to avoid leaking ids.
    if (!brk || brk.entry.user_id !== user.id) throw notFound('Break not found');
    if (brk.end_at || brk.entry.clock_out) throw conflict('This break has already ended');

    const { data, error: updateError } = await supabaseAdmin
      .from('breaks')
      .update({ end_at: new Date().toISOString() })
      .eq('id', brk.id)
      .is('end_at', null)
      .select('id, start_at, end_at')
      .maybeSingle<{ id: string; start_at: string; end_at: string }>();
    if (updateError) throw updateError;
    if (!data) throw conflict('This break has already ended');
    return { id: data.id, startAt: data.start_at, endAt: data.end_at };
  });

  app.get('/break-rules', async () => {
    const rules = await loadBreakRules();
    return {
      data: rules.map((r) => ({
        minWorkMinutes: r.min_work_minutes,
        requiredBreakMinutes: r.required_break_minutes,
      })),
    };
  });
};
