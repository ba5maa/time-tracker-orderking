import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { badRequest, conflict, forbidden, notFound } from '../lib/errors.js';
import { supabaseAdmin } from '../lib/supabase.js';
import { authenticate, currentUser, requireStaff } from '../plugins/auth.js';
import { signAvatarPaths } from '../services/avatars.js';
import {
  ENTRY_SELECT,
  STAFF_ENTRY_SELECT,
  isUniqueViolation,
  loadBreakRules,
  toEntryApi,
} from '../services/entries.js';
import {
  correctEntryBody,
  idParams,
  listEntriesQuery,
  myEntriesQuery,
} from '../schemas/timeEntries.js';
import type { BreakRow, Shift, TimeEntryRow } from '../types.js';

const CLOCK_IN_LEAD_MS = 2 * 3_600_000; // a shift starting within 2h counts as "today's shift"
const FUTURE_TOLERANCE_MS = 60_000;

async function findOpenEntry(userId: string): Promise<TimeEntryRow | null> {
  const { data, error } = await supabaseAdmin
    .from('time_entries')
    .select(ENTRY_SELECT)
    .eq('user_id', userId)
    .is('clock_out', null)
    .maybeSingle<TimeEntryRow>();
  if (error) throw error;
  return data;
}

/** Earliest scheduled shift that is current or starts soon and has no entry yet. */
async function findShiftToLink(userId: string, now: Date): Promise<string | null> {
  const { data: shifts, error } = await supabaseAdmin
    .from('shifts')
    .select('id')
    .eq('user_id', userId)
    .eq('status', 'scheduled')
    .lte('planned_start', new Date(now.getTime() + CLOCK_IN_LEAD_MS).toISOString())
    .gte('planned_end', now.toISOString())
    .order('planned_start', { ascending: true })
    .limit(5)
    .returns<Pick<Shift, 'id'>[]>();
  if (error) throw error;
  if (shifts.length === 0) return null;

  const { data: used, error: usedError } = await supabaseAdmin
    .from('time_entries')
    .select('shift_id')
    .in('shift_id', shifts.map((s) => s.id))
    .returns<{ shift_id: string }[]>();
  if (usedError) throw usedError;
  const taken = new Set(used.map((u) => u.shift_id));
  return shifts.find((s) => !taken.has(s.id))?.id ?? null;
}

export const timeEntryRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  app.addHook('preValidation', authenticate);

  // --- employee ---------------------------------------------------------------

  app.post('/clock-in', async (req, reply) => {
    const user = currentUser(req);
    const now = new Date();
    const shiftId = await findShiftToLink(user.id, now);

    // clock_in is set by the database default (server time); the one-open-entry-per-user
    // unique index makes concurrent double clock-ins fail safely.
    const { data, error } = await supabaseAdmin
      .from('time_entries')
      .insert({ user_id: user.id, shift_id: shiftId })
      .select(ENTRY_SELECT)
      .single<TimeEntryRow>();
    if (isUniqueViolation(error)) throw conflict('You are already clocked in');
    if (error) throw error;
    return reply.status(201).send(toEntryApi(data, await loadBreakRules()));
  });

  app.post('/clock-out', async (req) => {
    const user = currentUser(req);
    const open = await findOpenEntry(user.id);
    if (!open) throw conflict('You are not clocked in');

    const now = new Date().toISOString();
    // End a running break first so it counts as break time.
    const { error: breakError } = await supabaseAdmin
      .from('breaks')
      .update({ end_at: now })
      .eq('time_entry_id', open.id)
      .is('end_at', null);
    if (breakError) throw breakError;

    const { data, error } = await supabaseAdmin
      .from('time_entries')
      .update({ clock_out: now })
      .eq('id', open.id)
      .is('clock_out', null)
      .select(ENTRY_SELECT)
      .maybeSingle<TimeEntryRow>();
    if (error) throw error;
    if (!data) throw conflict('You are not clocked in');
    return toEntryApi(data, await loadBreakRules());
  });

  /** The caller's currently open entry, or null. Lets the app resume its timer. */
  app.get('/current', async (req) => {
    const open = await findOpenEntry(currentUser(req).id);
    // serverTime lets the app run its live timer on the server's clock, not the phone's.
    return { data: open ? toEntryApi(open, await loadBreakRules()) : null, serverTime: new Date().toISOString() };
  });

  app.post('/:id/breaks', { schema: { params: idParams } }, async (req, reply) => {
    const user = currentUser(req);
    const { data: entry, error: findError } = await supabaseAdmin
      .from('time_entries')
      .select('id, clock_out')
      .eq('id', req.params.id)
      .eq('user_id', user.id) // ownership: other users' entries look like they don't exist
      .maybeSingle<{ id: string; clock_out: string | null }>();
    if (findError) throw findError;
    if (!entry) throw notFound('Time entry not found');
    if (entry.clock_out) throw conflict('This entry is already clocked out');

    const { data, error } = await supabaseAdmin
      .from('breaks')
      .insert({ time_entry_id: entry.id })
      .select('id, time_entry_id, start_at, end_at')
      .single<BreakRow>();
    if (isUniqueViolation(error)) throw conflict('A break is already running');
    if (error) throw error;
    return reply.status(201).send({ id: data.id, startAt: data.start_at, endAt: data.end_at });
  });

  app.get('/my', { schema: { querystring: myEntriesQuery } }, async (req) => {
    const user = currentUser(req);
    const { page, pageSize, from, to } = req.query;
    let q = supabaseAdmin
      .from('time_entries')
      .select(ENTRY_SELECT, { count: 'exact' })
      .eq('user_id', user.id)
      .order('clock_in', { ascending: false })
      .range((page - 1) * pageSize, page * pageSize - 1);
    if (from) q = q.gte('clock_in', from);
    if (to) q = q.lte('clock_in', to);
    const { data, error, count } = await q.returns<TimeEntryRow[]>();
    if (error) throw error;
    const rules = await loadBreakRules();
    return { data: data.map((e) => toEntryApi(e, rules)), page, pageSize, total: count ?? 0 };
  });

  // --- manager / admin --------------------------------------------------------

  app.get(
    '/',
    { preValidation: requireStaff, schema: { querystring: listEntriesQuery } },
    async (req) => {
      const { page, pageSize, userId, status, from, to } = req.query;
      let q = supabaseAdmin
        .from('time_entries')
        .select(STAFF_ENTRY_SELECT, { count: 'exact' })
        .order('clock_in', { ascending: false })
        .range((page - 1) * pageSize, page * pageSize - 1);
      if (userId) q = q.eq('user_id', userId);
      if (status) q = q.eq('status', status);
      if (from) q = q.gte('clock_in', from);
      if (to) q = q.lte('clock_in', to);
      const { data, error, count } = await q.returns<TimeEntryRow[]>();
      if (error) throw error;
      const [rules, avatars] = await Promise.all([loadBreakRules(), signAvatarPaths(data.map((e) => e.employee?.avatar_path))]);
      return { data: data.map((e) => toEntryApi(e, rules, new Date(), avatars)), page, pageSize, total: count ?? 0 };
    },
  );

  app.patch(
    '/:id',
    { preValidation: requireStaff, schema: { params: idParams, body: correctEntryBody } },
    async (req) => {
      const staff = currentUser(req);
      const { note, clockIn, clockOut } = req.body;
      const entry = await getEntry(req.params.id);
      if (entry.user_id === staff.id) throw forbidden('You cannot correct your own time entry');

      const newIn = clockIn ?? entry.clock_in;
      const newOut = clockOut ?? entry.clock_out;
      const limit = Date.now() + FUTURE_TOLERANCE_MS;
      if (new Date(newIn).getTime() > limit || (newOut && new Date(newOut).getTime() > limit)) {
        throw badRequest('Times cannot be in the future');
      }
      if (newOut && new Date(newOut) <= new Date(newIn)) {
        throw badRequest('clockOut must be after clockIn');
      }
      if (!breaksFitWindow(entry.breaks, newIn, newOut)) {
        throw badRequest('Corrected times must contain all recorded breaks');
      }

      // Closing a forgotten clock-out also ends a break that was left running.
      if (newOut && !entry.clock_out) {
        const { error: breakError } = await supabaseAdmin
          .from('breaks')
          .update({ end_at: newOut })
          .eq('time_entry_id', entry.id)
          .is('end_at', null);
        if (breakError) throw breakError;
      }

      const { data, error } = await supabaseAdmin
        .from('time_entries')
        .update({
          clock_in: newIn,
          clock_out: newOut,
          status: 'corrected',
          corrected_by: staff.id,
          correction_note: note,
          approved_by: null,
          approved_at: null,
        })
        .eq('id', entry.id)
        .select(STAFF_ENTRY_SELECT)
        .single<TimeEntryRow>();
      if (isUniqueViolation(error)) throw conflict('That would overlap the employee\'s open entry');
      if (error) throw error;
      return toEntryApi(data, await loadBreakRules());
    },
  );

  app.patch(
    '/:id/approve',
    { preValidation: requireStaff, schema: { params: idParams } },
    async (req) => {
      const staff = currentUser(req);
      const entry = await getEntry(req.params.id);
      if (entry.user_id === staff.id) throw forbidden('You cannot approve your own time entry');
      if (!entry.clock_out) throw conflict('An open entry cannot be approved until it is clocked out');
      if (entry.status === 'approved') throw conflict('This entry is already approved');

      const { data, error } = await supabaseAdmin
        .from('time_entries')
        .update({ status: 'approved', approved_by: staff.id, approved_at: new Date().toISOString() })
        .eq('id', entry.id)
        .neq('status', 'approved')
        .select(STAFF_ENTRY_SELECT)
        .maybeSingle<TimeEntryRow>();
      if (error) throw error;
      if (!data) throw conflict('This entry is already approved');
      return toEntryApi(data, await loadBreakRules());
    },
  );
};

/**
 * Every break must start inside the window and, if it has ended, end inside it.
 * A break still running is allowed: it will be closed at the corrected clock-out.
 */
function breaksFitWindow(breaks: readonly BreakRow[], clockIn: string, clockOut: string | null): boolean {
  const windowStart = new Date(clockIn).getTime();
  const windowEnd = clockOut ? new Date(clockOut).getTime() : Infinity;
  return breaks.every((b) => {
    const start = new Date(b.start_at).getTime();
    const end = b.end_at ? new Date(b.end_at).getTime() : null;
    return start >= windowStart && start < windowEnd && (end === null || end <= windowEnd);
  });
}

async function getEntry(id: string): Promise<TimeEntryRow> {
  const { data, error } = await supabaseAdmin
    .from('time_entries')
    .select(ENTRY_SELECT)
    .eq('id', id)
    .maybeSingle<TimeEntryRow>();
  if (error) throw error;
  if (!data) throw notFound('Time entry not found');
  return data;
}
