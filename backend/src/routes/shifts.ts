import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { badRequest, conflict, notFound } from '../lib/errors.js';
import { supabaseAdmin } from '../lib/supabase.js';
import { authenticate, currentUser, requireStaff } from '../plugins/auth.js';
import {
  createShiftBody,
  idParams,
  listShiftsQuery,
  myShiftsQuery,
  updateShiftBody,
} from '../schemas/shifts.js';
import type { Shift } from '../types.js';

const COLUMNS = 'id, user_id, planned_start, planned_end, location, status, created_at';
const MAX_ROWS = 500;
const DAY_MS = 86_400_000;

const toApi = (s: Shift) => ({
  id: s.id,
  userId: s.user_id,
  plannedStart: s.planned_start,
  plannedEnd: s.planned_end,
  location: s.location,
  status: s.status,
});

/** Monday 00:00 UTC of the week containing `date` (YYYY-MM-DD). */
function weekRange(date: string): { start: Date; end: Date } {
  const d = new Date(`${date}T00:00:00Z`);
  const offset = (d.getUTCDay() + 6) % 7; // Monday = 0
  const start = new Date(d.getTime() - offset * DAY_MS);
  return { start, end: new Date(start.getTime() + 7 * DAY_MS) };
}

async function hasOverlap(userId: string, start: string, end: string, excludeId?: string) {
  let q = supabaseAdmin
    .from('shifts')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('status', 'scheduled')
    .lt('planned_start', end)
    .gt('planned_end', start);
  if (excludeId) q = q.neq('id', excludeId);
  const { count, error } = await q;
  if (error) throw error;
  return (count ?? 0) > 0;
}

export const shiftRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  app.addHook('preValidation', authenticate);

  app.get('/my', { schema: { querystring: myShiftsQuery } }, async (req) => {
    const user = currentUser(req);
    const { from, to } = req.query;
    let q = supabaseAdmin
      .from('shifts')
      .select(COLUMNS)
      .eq('user_id', user.id)
      .order('planned_start', { ascending: true })
      .limit(MAX_ROWS);
    if (from) q = q.gte('planned_end', from);
    if (to) q = q.lte('planned_start', to);
    const { data, error } = await q.returns<Shift[]>();
    if (error) throw error;
    return { data: data.map(toApi) };
  });

  app.get(
    '/',
    { preValidation: requireStaff, schema: { querystring: listShiftsQuery } },
    async (req) => {
      const { userId, weekStart, from, to } = req.query;
      let q = supabaseAdmin
        .from('shifts')
        .select(COLUMNS)
        .order('planned_start', { ascending: true })
        .limit(MAX_ROWS);
      if (userId) q = q.eq('user_id', userId);
      if (from || to) {
        if (from) q = q.gte('planned_start', from);
        if (to) q = q.lt('planned_start', to);
      } else if (weekStart) {
        const { start, end } = weekRange(weekStart);
        q = q.gte('planned_start', start.toISOString()).lt('planned_start', end.toISOString());
      }
      const { data, error } = await q.returns<Shift[]>();
      if (error) throw error;
      return { data: data.map(toApi) };
    },
  );

  app.post(
    '/',
    { preValidation: requireStaff, schema: { body: createShiftBody } },
    async (req, reply) => {
      const b = req.body;
      const { data: target } = await supabaseAdmin
        .from('profiles')
        .select('id')
        .eq('id', b.userId)
        .maybeSingle();
      if (!target) throw notFound('Employee not found');
      if (await hasOverlap(b.userId, b.plannedStart, b.plannedEnd)) {
        throw conflict('This employee already has a shift overlapping that time');
      }
      const { data, error } = await supabaseAdmin
        .from('shifts')
        .insert({
          user_id: b.userId,
          planned_start: b.plannedStart,
          planned_end: b.plannedEnd,
          location: b.location,
        })
        .select(COLUMNS)
        .single<Shift>();
      if (error) throw error;
      return reply.status(201).send(toApi(data));
    },
  );

  app.patch(
    '/:id',
    { preValidation: requireStaff, schema: { params: idParams, body: updateShiftBody } },
    async (req) => {
      const { id } = req.params;
      const b = req.body;
      const { data: existing, error: findError } = await supabaseAdmin
        .from('shifts')
        .select(COLUMNS)
        .eq('id', id)
        .maybeSingle<Shift>();
      if (findError) throw findError;
      if (!existing) throw notFound('Shift not found');

      const start = b.plannedStart ?? existing.planned_start;
      const end = b.plannedEnd ?? existing.planned_end;
      const status = b.status ?? existing.status;
      if (new Date(end) <= new Date(start)) throw badRequest('plannedEnd must be after plannedStart');
      if (status === 'scheduled' && (await hasOverlap(existing.user_id, start, end, id))) {
        throw conflict('This employee already has a shift overlapping that time');
      }

      const { data, error } = await supabaseAdmin
        .from('shifts')
        .update({
          planned_start: start,
          planned_end: end,
          location: b.location ?? existing.location,
          status,
        })
        .eq('id', id)
        .select(COLUMNS)
        .single<Shift>();
      if (error) throw error;
      return toApi(data);
    },
  );
};
