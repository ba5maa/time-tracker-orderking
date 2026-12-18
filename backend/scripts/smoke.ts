/* eslint-disable @typescript-eslint/no-explicit-any -- test script reads untyped JSON responses */
/**
 * End-to-end check of the time-tracking API against the real database.
 * Creates temporary users, runs the flow in-process (no network port), then deletes them.
 */
import { randomUUID } from 'node:crypto';
import { env } from '../src/config/env.js';
import { createAnonClient } from '../src/lib/supabase.js';
import { buildApp } from '../src/app.js';
import { supabaseAdmin } from '../src/lib/supabase.js';

const app = await buildApp();
let failures = 0;
const check = (label: string, ok: boolean, detail = '') => {
  if (!ok) failures++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${label}${ok || !detail ? '' : `  -> ${detail}`}`);
};

async function call(method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, token?: string, body?: unknown) {
  const res = await app.inject({
    method,
    url,
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
    },
    ...(body !== undefined ? { payload: JSON.stringify(body) } : {}),
  });
  const text = res.body;
  return { status: res.statusCode, json: text ? (JSON.parse(text) as Record<string, any>) : {} };
}

async function upload(token: string, filename: string, content: Buffer, mime: string) {
  const boundary = '----smoke' + randomUUID();
  const CRLF = '\r\n';
  const head = Buffer.from(
    `--${boundary}${CRLF}Content-Disposition: form-data; name="file"; filename="${filename}"${CRLF}Content-Type: ${mime}${CRLF}${CRLF}`,
  );
  const tail = Buffer.from(`${CRLF}--${boundary}--${CRLF}`);
  const res = await app.inject({
    method: 'POST', url: '/auth/me/avatar',
    headers: { authorization: `Bearer ${token}`, 'content-type': `multipart/form-data; boundary=${boundary}` },
    payload: Buffer.concat([head, content, tail]),
  });
  return { status: res.statusCode, json: JSON.parse(res.body || '{}') as Record<string, any> };
}

const password = `Pw-${randomUUID()}`;
const created: string[] = [];
async function makeUser(label: string, role?: 'admin') {
  const email = `smoke-${label}-${randomUUID().slice(0, 8)}@example.test`;
  const { data, error } = await supabaseAdmin.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { name: `Smoke ${label}` },
  });
  if (error || !data.user) throw new Error(`createUser failed: ${error?.message}`);
  created.push(data.user.id);
  if (role) {
    const { error: e } = await supabaseAdmin.from('profiles').update({ role }).eq('id', data.user.id);
    if (e) throw e;
  }
  const login = await call('POST', '/auth/login', undefined, { email, password });
  if (login.status !== 200) throw new Error(`login failed: ${JSON.stringify(login.json)}`);
  return { id: data.user.id, token: login.json.accessToken as string };
}

try {
  const emp = await makeUser('emp');
  const other = await makeUser('other');
  const admin = await makeUser('admin', 'admin');

  // A shift that started 30 minutes ago, so this clock-in is late and should link to it.
  const now = Date.now();
  const shift = await call('POST', '/shifts', admin.token, {
    userId: emp.id,
    plannedStart: new Date(now - 30 * 60_000).toISOString(),
    plannedEnd: new Date(now + 7 * 3_600_000).toISOString(),
    location: 'Smoke HQ',
  });
  check('admin creates shift', shift.status === 201, JSON.stringify(shift.json));
  check('employee cannot create shift', (await call('POST', '/shifts', emp.token, {})).status === 403);

  let r = await call('POST', '/time-entries/clock-in', emp.token);
  check('clock-in 201', r.status === 201, JSON.stringify(r.json));
  const entryId = r.json.id as string;
  check('clock-in links today\'s shift', r.json.shiftId === shift.json.id);
  check('late arrival detected', (r.json.metrics?.lateMinutes ?? 0) >= 25, `late=${r.json.metrics?.lateMinutes}`);
  check('second clock-in 409', (await call('POST', '/time-entries/clock-in', emp.token)).status === 409);
  r = await call('GET', '/time-entries/current', emp.token);
  check('current returns open entry', r.json.data?.id === entryId && r.json.data?.isOpen === true);

  r = await call('POST', `/time-entries/${entryId}/breaks`, emp.token);
  check('start break 201', r.status === 201, JSON.stringify(r.json));
  const breakId = r.json.id as string;
  check('second running break 409', (await call('POST', `/time-entries/${entryId}/breaks`, emp.token)).status === 409);
  check('other user cannot start break on my entry', (await call('POST', `/time-entries/${entryId}/breaks`, other.token)).status === 404);
  check('other user cannot end my break', (await call('PATCH', `/breaks/${breakId}/end`, other.token)).status === 404);
  r = await call('PATCH', `/breaks/${breakId}/end`, emp.token);
  check('end break 200', r.status === 200 && r.json.endAt, JSON.stringify(r.json));
  check('end break twice 409', (await call('PATCH', `/breaks/${breakId}/end`, emp.token)).status === 409);

  r = await call('POST', '/time-entries/clock-out', emp.token);
  check('clock-out 200', r.status === 200 && r.json.clockOut, JSON.stringify(r.json));
  check('clock-out again 409', (await call('POST', '/time-entries/clock-out', emp.token)).status === 409);
  check('no break after clock-out', (await call('POST', `/time-entries/${entryId}/breaks`, emp.token)).status === 409);

  r = await call('GET', '/time-entries/my?page=1&pageSize=5', emp.token);
  check('my entries paginated', r.status === 200 && r.json.total === 1 && r.json.data.length === 1);
  check('other user sees none of mine', (await call('GET', '/time-entries/my', other.token)).json.total === 0);

  check('employee blocked from /time-entries', (await call('GET', '/time-entries', emp.token)).status === 403);
  check('employee cannot approve', (await call('PATCH', `/time-entries/${entryId}/approve`, emp.token)).status === 403);
  check('unauthenticated rejected', (await call('GET', '/time-entries/my')).status === 401);

  r = await call('GET', `/time-entries?userId=${emp.id}&status=pending`, admin.token);
  check('admin lists entries with employee name', r.status === 200 && r.json.data?.[0]?.employee?.name === 'Smoke emp', JSON.stringify(r.json).slice(0, 200));
  check('correction without note 400', (await call('PATCH', `/time-entries/${entryId}`, admin.token, { clockIn: new Date(now - 3_600_000).toISOString() })).status === 400);
  check('future correction 400', (await call('PATCH', `/time-entries/${entryId}`, admin.token, { clockOut: new Date(now + 86_400_000).toISOString(), note: 'x' })).status === 400);
  r = await call('PATCH', `/time-entries/${entryId}`, admin.token, { clockIn: new Date(now - 3_600_000).toISOString(), note: 'Arrived earlier per manager' });
  check('correction 200 -> corrected', r.status === 200 && r.json.status === 'corrected' && r.json.correctedBy === admin.id, JSON.stringify(r.json).slice(0, 200));
  r = await call('PATCH', `/time-entries/${entryId}/approve`, admin.token);
  check('approve 200', r.status === 200 && r.json.status === 'approved', JSON.stringify(r.json).slice(0, 200));
  check('approve twice 409', (await call('PATCH', `/time-entries/${entryId}/approve`, admin.token)).status === 409);

  // --- Stage 4: reports, export, avatar -------------------------------------
  const day = (offset: number) => new Date(now + offset * 86_400_000).toISOString().slice(0, 10);
  const range = `from=${day(-1)}&to=${day(1)}`;
  r = await call('GET', `/reports/summary?${range}&groupBy=day&userId=${emp.id}`, admin.token);
  check('summary has employee row with hours', r.status === 200 && r.json.rows?.[0]?.employee === 'Smoke emp' && r.json.rows[0].paidMinutes > 0, JSON.stringify(r.json).slice(0, 220));
  // The entry's clock-in was corrected to an hour early, so it is no longer late.
  check('correction removed the late flag', r.json.totals?.lateArrivals === 0, JSON.stringify(r.json.totals));
  for (const g of ['week', 'month']) {
    check(`summary groupBy=${g}`, (await call('GET', `/reports/summary?${range}&groupBy=${g}`, admin.token)).status === 200);
  }
  check('summary rejects reversed range', (await call('GET', `/reports/summary?from=${day(1)}&to=${day(-1)}`, admin.token)).status === 400);
  check('summary rejects >366 day range', (await call('GET', '/reports/summary?from=2020-01-01&to=2026-01-01', admin.token)).status === 400);
  check('employee blocked from reports', (await call('GET', `/reports/summary?${range}`, emp.token)).status === 403);
  check('employee blocked from export', (await call('GET', `/reports/export?${range}`, emp.token)).status === 403);
  r = await call('GET', '/reports/dashboard', admin.token);
  check('dashboard KPIs', r.status === 200 && typeof r.json.clockedInNow === 'number' && r.json.hoursThisWeek >= 1, JSON.stringify(r.json).slice(0, 200));

  // CSV injection: a name that looks like a spreadsheet formula must come out neutralised.
  await supabaseAdmin.from('profiles').update({ name: "=HYPERLINK(\"http://evil\",\"x\")" }).eq('id', emp.id);
  r = await call('GET', `/reports/export?${range}&userId=${emp.id}`, admin.token);
  check('export returns signed url', r.status === 200 && typeof r.json.url === 'string', JSON.stringify(r.json).slice(0, 200));
  if (typeof r.json.url === 'string') {
    const csv = await (await fetch(r.json.url)).text();
    check('csv has header', csv.replace('﻿', '').startsWith('Period,Employee,'), csv.slice(0, 80));
    check('csv neutralises formula in name', csv.includes("\"'=HYPERLINK") && !/,=HYPERLINK/.test(csv), csv.slice(0, 200));
  }

  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
  r = await upload(emp.token, 'me.png', png, 'image/png');
  check('avatar upload 200', r.status === 200 && typeof r.json.avatarUrl === 'string', JSON.stringify(r.json));
  r = await call('GET', '/auth/me', emp.token);
  check('/auth/me returns signed avatarUrl', typeof r.json.avatarUrl === 'string');
  r = await upload(emp.token, 'evil.png', Buffer.from('<?php echo 1; ?>'), 'image/png');
  check('avatar rejects non-image disguised as png', r.status === 400, JSON.stringify(r.json));
  r = await upload(emp.token, 'big.png', Buffer.concat([png, Buffer.alloc(3 * 1024 * 1024)]), 'image/png');
  check('avatar rejects >2MB', r.status === 413, JSON.stringify(r.json));
  // Over a real socket the body streams in chunks; an oversize file must be rejected, not stored truncated.
  await app.listen({ port: 0, host: '127.0.0.1' });
  const addr = app.server.address();
  const base = typeof addr === 'object' && addr ? `http://127.0.0.1:${addr.port}` : '';
  const form = new FormData();
  form.append('file', new Blob([png, new Uint8Array(3 * 1024 * 1024)], { type: 'image/png' }), 'big.png');
  const big = await fetch(`${base}/auth/me/avatar`, { method: 'POST', headers: { authorization: `Bearer ${emp.token}` }, body: form });
  check('avatar >2MB over real HTTP -> 413 (not stored truncated)', big.status === 413, `${big.status} ${await big.text()}`);
  check('avatar needs auth', (await app.inject({ method: 'POST', url: '/auth/me/avatar' })).statusCode === 401);

  r = await call('GET', '/employees', admin.token);
  check('admin lists employees', r.status === 200 && r.json.data.some((p: any) => p.id === emp.id), JSON.stringify(r.json).slice(0, 160));
  check('employee blocked from /employees', (await call('GET', '/employees', emp.token)).status === 403);

  // admin sees the employee's photo (short-lived signed URL, never a public link)
  const listed = (await call('GET', '/employees', admin.token)).json.data.find((p: any) => p.id === emp.id);
  check('admin sees employee avatar in /employees', typeof listed?.avatarUrl === 'string' && listed.avatarUrl.includes('token='), JSON.stringify(listed));
  if (typeof listed?.avatarUrl === 'string') check('signed avatar URL actually serves the image', (await fetch(listed.avatarUrl)).status === 200);
  const publicUrl = `${env.SUPABASE_URL}/storage/v1/object/public/avatars/${emp.id}/x.png`;
  check('avatars bucket is not public', (await fetch(publicUrl)).status !== 200);
  r = await call('GET', `/time-entries?userId=${emp.id}`, admin.token);
  check('time entries carry employee avatarUrl', r.status === 200 && r.json.data.some((e: any) => typeof e.employee?.avatarUrl === 'string'), JSON.stringify(r.json).slice(0, 200));
  r = await call('GET', '/reports/dashboard', admin.token);
  check('dashboard has per-employee lists', r.status === 200 && Array.isArray(r.json.lateToday) && Array.isArray(r.json.hoursByEmployee) && Array.isArray(r.json.overtimeByEmployee), JSON.stringify(r.json).slice(0, 200));

  // remove photo: owner only, idempotent, file really deleted
  const { data: before } = await supabaseAdmin.from('profiles').select('avatar_path').eq('id', emp.id).single();
  check('avatar_path stored before delete', !!before?.avatar_path);
  check('delete avatar needs auth', (await call('DELETE', '/auth/me/avatar')).status === 401);
  r = await call('DELETE', '/auth/me/avatar', emp.token);
  check('delete avatar 200', r.status === 200 && r.json.avatarUrl === null, JSON.stringify(r.json));
  const { data: after } = await supabaseAdmin.from('profiles').select('avatar_path').eq('id', emp.id).single();
  check('avatar_path cleared', after?.avatar_path === null);
  const { data: left } = await supabaseAdmin.storage.from('avatars').list(emp.id);
  check('avatar file removed from storage', (left ?? []).length === 0, JSON.stringify(left));
  r = await call('GET', '/auth/me', emp.token);
  check('/auth/me avatarUrl null after delete', r.json.avatarUrl === null);
  check('delete avatar is idempotent', (await call('DELETE', '/auth/me/avatar', emp.token)).status === 200);
  r = await call('GET', '/employees', admin.token);
  check('admin sees no avatar after removal', r.json.data.find((p: any) => p.id === emp.id)?.avatarUrl === null);

  // profile: name + password
  r = await call('PATCH', '/auth/me', emp.token, { name: '  New Name  ', role: 'admin' });
  check('rename ok, trims, ignores role', r.status === 200 && r.json.name === 'New Name');
  const roleNow = (await supabaseAdmin.from('profiles').select('role').eq('id', emp.id).single()).data?.role;
  check('role unchanged by profile update', roleNow === 'employee', String(roleNow));
  check('empty name rejected', (await call('PATCH', '/auth/me', emp.token, { name: '   ' })).status === 400);
  check('short new password rejected', (await call('POST', '/auth/me/password', emp.token, { currentPassword: password, newPassword: 'short' })).status === 400);
  check('wrong current password rejected', (await call('POST', '/auth/me/password', emp.token, { currentPassword: 'nope-nope-nope', newPassword: 'Another#Pass2027' })).status === 400);
  r = await call('POST', '/auth/me/password', emp.token, { currentPassword: password, newPassword: 'Another#Pass2027' });
  check('password change 200', r.status === 200, JSON.stringify(r.json));
  const empEmail = (await supabaseAdmin.auth.admin.getUserById(emp.id)).data.user?.email ?? '';
  check('old password no longer works', (await call('POST', '/auth/login', undefined, { email: empEmail, password })).status === 401);
  check('new password works', (await call('POST', '/auth/login', undefined, { email: empEmail, password: 'Another#Pass2027' })).status === 200);

  // password reset via emailed link (recovery session)
  const resetEmail = (await supabaseAdmin.auth.admin.getUserById(other.id)).data.user?.email ?? '';
  const link = await supabaseAdmin.auth.admin.generateLink({ type: 'recovery', email: resetEmail });
  const rec = await createAnonClient().auth.verifyOtp({ type: 'recovery', token_hash: link.data.properties?.hashed_token ?? '' });
  const recToken = rec.data.session?.access_token ?? '';
  check('recovery session obtained', recToken.length > 20, rec.error?.message);
  check('reset: short password rejected', (await call('POST', '/auth/reset-password', undefined, { accessToken: recToken, newPassword: 'short' })).status === 400);
  check('reset: garbage token rejected', (await call('POST', '/auth/reset-password', undefined, { accessToken: 'x'.repeat(40), newPassword: 'Reset#Pass2027' })).status === 400);
  check('reset: a normal login token is refused', (await call('POST', '/auth/reset-password', undefined, { accessToken: other.token, newPassword: 'Reset#Pass2027' })).status === 400);
  r = await call('POST', '/auth/reset-password', undefined, { accessToken: recToken, newPassword: 'Reset#Pass2027' });
  check('reset: recovery token sets a new password', r.status === 200, JSON.stringify(r.json));
  check('reset: new password works, old one does not',
    (await call('POST', '/auth/login', undefined, { email: resetEmail, password: 'Reset#Pass2027' })).status === 200 &&
    (await call('POST', '/auth/login', undefined, { email: resetEmail, password })).status === 401);

  r = await call('GET', '/break-rules', admin.token);
  check('break rules readable', r.status === 200 && r.json.data.length >= 1, JSON.stringify(r.json).slice(0, 200));
} catch (err) {
  failures++;
  console.error('Smoke run crashed:', err instanceof Error ? err.message : err);
} finally {
  for (const id of created) {
    for (const bucket of ['avatars', 'exports']) {
      const { data: files } = await supabaseAdmin.storage.from(bucket).list(id);
      if (files?.length) await supabaseAdmin.storage.from(bucket).remove(files.map((f) => `${id}/${f.name}`));
    }
    await supabaseAdmin.auth.admin.deleteUser(id); // cascades to all rows
  }
  await app.close();
}
console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) failed.`);
process.exit(failures === 0 ? 0 : 1);
