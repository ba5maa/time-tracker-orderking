import type { FastifyPluginAsync } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { currentUser, authenticate, requireStaff } from '../plugins/auth.js';
import { toCsv } from '../services/csv.js';
import { buildDashboard, buildReport } from '../services/reports.js';
import { reportQuery } from '../schemas/reports.js';
import { supabaseAdmin } from '../lib/supabase.js';

const EXPORT_URL_TTL_SECONDS = 600;
const hours = (min: number) => (min / 60).toFixed(2);

export const reportRoutes: FastifyPluginAsync = async (instance) => {
  const app = instance.withTypeProvider<ZodTypeProvider>();
  app.addHook('preValidation', authenticate);
  app.addHook('preValidation', requireStaff);

  app.get('/summary', { schema: { querystring: reportQuery } }, async (req) => buildReport(req.query));

  /** KPI cards for the dashboard home page. */
  app.get('/dashboard', async () => buildDashboard());

  /**
   * Same report as CSV. The file is stored in the private `exports` bucket under the
   * requesting user's folder and returned as a short-lived signed download URL.
   */
  app.get('/export', { schema: { querystring: reportQuery } }, async (req) => {
    const staff = currentUser(req);
    const report = await buildReport(req.query);
    const csv = toCsv(
      ['Period', 'Employee', 'Entries', 'Paid hours', 'Overtime hours', 'Break minutes', 'Late arrivals', 'Late minutes'],
      report.rows.map((r) => [
        r.period, r.employee, r.entries, hours(r.paidMinutes), hours(r.overtimeMinutes),
        r.breakMinutes, r.lateArrivals, r.lateMinutes,
      ]),
    );

    const filename = `report-${report.groupBy}-${report.from}_${report.to}.csv`;
    const path = `${staff.id}/${Date.now()}-${filename}`;
    const storage = supabaseAdmin.storage.from('exports');
    const { error: uploadError } = await storage.upload(path, Buffer.from(csv, 'utf8'), {
      contentType: 'text/csv',
      upsert: false,
    });
    if (uploadError) throw uploadError;

    const { data, error } = await storage.createSignedUrl(path, EXPORT_URL_TTL_SECONDS, {
      download: filename,
    });
    if (error || !data) throw error ?? new Error('Could not sign export URL');
    return { url: data.signedUrl, filename, expiresInSeconds: EXPORT_URL_TTL_SECONDS, rows: report.rows.length };
  });
};
