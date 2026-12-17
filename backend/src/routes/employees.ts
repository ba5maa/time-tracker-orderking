import type { FastifyPluginAsync } from 'fastify';
import { supabaseAdmin } from '../lib/supabase.js';
import { authenticate, requireStaff } from '../plugins/auth.js';
import type { Profile } from '../types.js';

/** GET /employees: people list for the dashboard's filters and shift planner (manager / admin only). */
export const employeeRoutes: FastifyPluginAsync = async (app) => {
  app.addHook('preValidation', authenticate);
  app.addHook('preValidation', requireStaff);

  app.get('/', async () => {
    const { data, error } = await supabaseAdmin
      .from('profiles')
      .select('id, name, role, weekly_target_hours')
      .order('name', { ascending: true })
      .limit(1000)
      .returns<Pick<Profile, 'id' | 'name' | 'role' | 'weekly_target_hours'>[]>();
    if (error) throw error;
    return {
      data: data.map((p) => ({ id: p.id, name: p.name, role: p.role, weeklyTargetHours: p.weekly_target_hours })),
    };
  });
};
