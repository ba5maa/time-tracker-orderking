/** Checks the database setup: table access, break rules, and the signup trigger. */
import { randomUUID } from 'node:crypto';
import { supabaseAdmin } from '../src/lib/supabase.js';

let failed = false;
const report = (label: string, ok: boolean, detail = '') => {
  if (!ok) failed = true;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${detail ? ` - ${detail}` : ''}`);
};

for (const table of ['profiles', 'shifts', 'time_entries', 'breaks', 'break_rules']) {
  const { error } = await supabaseAdmin.from(table).select('*').limit(1);
  report(`table ${table}`, !error, error ? `${error.code}: ${error.message}` : '');
}

// Signup trigger: create a temporary user, expect a profile with role 'employee', then delete it.
const email = `doctor-${randomUUID()}@example.test`;
const { data, error } = await supabaseAdmin.auth.admin.createUser({
  email,
  password: randomUUID(),
  email_confirm: true,
  user_metadata: { name: 'Doctor Check', role: 'admin' }, // role here must be ignored
});
if (error || !data.user) {
  report('create temp user', false, error?.message ?? 'no user');
} else {
  const { data: profile, error: pErr } = await supabaseAdmin
    .from('profiles')
    .select('name, role')
    .eq('id', data.user.id)
    .maybeSingle();
  report('signup trigger creates profile', !!profile, pErr?.message ?? (profile ? '' : 'no row (trigger missing)'));
  if (profile) report("role ignores user metadata", profile.role === 'employee', `role=${profile.role}`);
  await supabaseAdmin.auth.admin.deleteUser(data.user.id);
}

process.exit(failed ? 1 : 0);
