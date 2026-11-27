'use server';
import bcrypt from 'bcryptjs'; import { redirect } from 'next/navigation'; import { revalidatePath } from 'next/cache'; import { cookies } from 'next/headers';
import { q, q1, pool } from '@/lib/db'; import { syncAllToSheet, sheetsEnabled } from '@/lib/sheets'; import { createSession, requirePerm, requireUser, logAct } from '@/lib/auth'; import { toTs } from '@/lib/time';
const s = (f, k) => (f.get(k) ?? '').toString().trim(); const go = (p, m, t = 'msg') => redirect(`${p}${p.includes('?') ? '&' : '?'}${t}=${encodeURIComponent(m)}`);
export async function login(f) {
  const u = await q1('select * from users where username=$1', [s(f, 'username')]);
  if (!u || !u.is_active || !(await bcrypt.compare(f.get('password') || '', u.password_hash))) redirect('/login?e=1');
  const [m] = await Promise.all([q1(`select v from settings where k='session_timeout_min'`), q('update users set last_login_at=now() where id=$1', [u.id])]);
  await createSession(u, +m?.v || 480); redirect('/');
}
export async function logout() { cookies().delete('rms'); redirect('/login'); }
export async function saveRoom(f) {
  const u = await requirePerm('rooms.manage'); const id = +f.get('id') || 0; const st = s(f, 'status');
  const v = [s(f, 'room_number'), s(f, 'name'), s(f, 'building'), s(f, 'floor'), s(f, 'room_type') || 'Standard', Math.max(1, +f.get('max_occupancy') || 1), Math.max(1, +f.get('beds') || 1), s(f, 'ac_type') === 'Non-AC' ? 'Non-AC' : 'AC', s(f, 'facilities'), s(f, 'description'), s(f, 'image_url') || null, st];
  const back = id ? `/rooms/${id}/edit` : '/rooms/new'; if (!v[0] || !v[1] || !['Active', 'Maintenance', 'Inactive'].includes(st)) go(back, 'Room number, name and a valid status are required.', 'err');
  let rid = id;
  try {
    if (id) { await q('update rooms set room_number=$1,name=$2,building=$3,floor=$4,room_type=$5,max_occupancy=$6,beds=$7,ac_type=$8,facilities=$9,description=$10,image_url=$11,status=$12,updated_at=now() where id=$13', [...v, id]); await logAct(pool, u.id, 'room_updated', 'room', id, { room: v[0], status: st }); }
    else { rid = (await q1('insert into rooms(room_number,name,building,floor,room_type,max_occupancy,beds,ac_type,facilities,description,image_url,status) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning id', v)).id; await logAct(pool, u.id, 'room_added', 'room', rid, { room: v[0] }); }
  } catch (e) { if (e.code === '23505') go(back, 'Room number already exists.', 'err'); throw e; }
  revalidatePath('/rooms'); go(`/rooms/${rid}`, 'Room saved.');
}
export async function removeRoom(f) {
  const u = await requirePerm('rooms.manage'); const id = +f.get('id'); const n = (await q1('select count(*)::int n from bookings where room_id=$1', [id])).n;
  if (n) { await q(`update rooms set status='Inactive' where id=$1`, [id]); await logAct(pool, u.id, 'room_updated', 'room', id, { deactivated: true }); go(`/rooms/${id}`, 'Room has booking history, so it was deactivated instead of deleted.'); }
  await q('delete from room_maintenance where room_id=$1', [id]); await q('delete from rooms where id=$1', [id]); await logAct(pool, u.id, 'room_deleted', 'room', id); go('/rooms', 'Room deleted.');
}
export async function addMaintenance(f) {
  const u = await requirePerm('rooms.manage'); const id = +f.get('room_id'); const a = new Date(s(f, 'start') + ':00' + (process.env.APP_TZ_OFFSET || '+05:30')), b = new Date(s(f, 'end') + ':00' + (process.env.APP_TZ_OFFSET || '+05:30'));
  if (isNaN(a) || isNaN(b) || b <= a) go(`/rooms/${id}`, 'Invalid maintenance dates.', 'err');
  await q('insert into room_maintenance(room_id,start_at,end_at,reason,created_by) values($1,$2,$3,$4,$5)', [id, a, b, s(f, 'reason'), u.id]); await logAct(pool, u.id, 'room_updated', 'room', id, { maintenance_added: a });
  go(`/rooms/${id}`, 'Maintenance window added. Existing bookings are not auto-cancelled; review them.');
}
export async function delMaintenance(f) { const u = await requirePerm('rooms.manage'); const id = +f.get('room_id'); await q('delete from room_maintenance where id=$1 and room_id=$2', [+f.get('mid'), id]); await logAct(pool, u.id, 'room_updated', 'room', id, { maintenance_removed: +f.get('mid') }); revalidatePath(`/rooms/${id}`); redirect(`/rooms/${id}`); }
export async function addUser(f) {
  const me = await requirePerm('users.manage'); const un = s(f, 'username'), pw = f.get('password') || '', role = s(f, 'role');
  if (!s(f, 'name') || !/^[a-zA-Z0-9_.]{3,30}$/.test(un) || pw.length < 8 || !['MD', 'ADMIN', 'HR'].includes(role)) go('/users', 'Name, username (3-30 letters/digits) and a password of 8+ characters are required.', 'err');
  try { const r = await q1('insert into users(name,username,email,password_hash,role,must_change_password) values($1,$2,$3,$4,$5,true) returning id', [s(f, 'name'), un, s(f, 'email') || null, await bcrypt.hash(pw, 10), role]); await logAct(pool, me.id, 'user_created', 'user', r.id, { username: un, role }); }
  catch (e) { if (e.code === '23505') go('/users', 'Username already exists.', 'err'); throw e; } go('/users', 'User created.');
}
export async function toggleUser(f) { const me = await requirePerm('users.manage'); const id = +f.get('id'); const t = await q1('select role,is_active from users where id=$1', [id]);
  if (t?.role === 'MD' && t.is_active && !(await q1("select count(*)::int n from users where role='MD' and is_active and id<>$1", [id])).n) go('/users', 'At least one active Managing Director is required.', 'err');
  if (id !== me.id) { await q('update users set is_active=not is_active where id=$1', [id]); await logAct(pool, me.id, 'user_updated', 'user', id, { toggled_active: true }); } redirect('/users'); }
export async function resetPassword(f) { const me = await requirePerm('users.manage'); const pw = f.get('password') || ''; if (pw.length < 8) go('/users', 'Password must be at least 8 characters.', 'err'); const id = +f.get('id'); await q('update users set password_hash=$1,must_change_password=true where id=$2', [await bcrypt.hash(pw, 10), id]); await logAct(pool, me.id, 'user_updated', 'user', id, { password_reset: true }); go('/users', 'Password reset.'); }
export async function saveSettings(f) {
  const u = await requirePerm('settings.manage'); const v = { org_name: s(f, 'org_name') || 'Organisation', session_timeout_min: String(Math.max(5, Math.min(1440, +f.get('session_timeout_min') || 480))), inv_phone: s(f, 'inv_phone'), inv_email: s(f, 'inv_email'), inv_gstin: s(f, 'inv_gstin'), inv_terms: s(f, 'inv_terms') };
  for (const [k, x] of Object.entries(v)) await q('insert into settings(k,v) values($1,$2) on conflict(k) do update set v=excluded.v', [k, x]); await logAct(pool, u.id, 'settings_updated', 'settings', null, v); go('/settings', 'Settings saved. Session timeout applies from the next login.');
}

export async function disconnectGoogle() { const u = await requireUser(); await q('delete from google_tokens where user_id=$1', [u.id]); redirect('/account?msg=' + encodeURIComponent('Google Calendar disconnected. Existing calendar events are kept.')); }

export async function updateUser(f) {
  const me = await requirePerm('users.manage'); const id = +f.get('id'); const name = s(f, 'name'); let role = s(f, 'role');
  if (!name || !['MD', 'ADMIN', 'HR'].includes(role)) go('/users', 'Name and a valid role are required.', 'err');
  if (id === me.id) role = me.role;   // nobody can change their own role (prevents locking out the last MD)
  await q('update users set name=$1,email=$2,role=$3 where id=$4', [name, s(f, 'email') || null, role, id]); await logAct(pool, me.id, 'user_updated', 'user', id, { name, role }); go('/users', 'User updated.');
}

export async function editUser(f) {
  const me = await requirePerm('users.manage'); const id = +f.get('id'), role = s(f, 'role'), name = s(f, 'name');
  if (!name || !['MD', 'ADMIN', 'HR'].includes(role)) go('/users', 'Name and a valid role are required.', 'err');
  const t = await q1('select role from users where id=$1', [id]); if (!t) go('/users', 'User not found.', 'err');
  if (t.role === 'MD' && role !== 'MD' && !(await q1("select count(*)::int n from users where role='MD' and is_active and id<>$1", [id])).n) go('/users', 'At least one active Managing Director is required.', 'err');
  await q('update users set name=$1,email=$2,role=$3 where id=$4', [name, s(f, 'email') || null, role, id]); await logAct(pool, me.id, 'user_updated', 'user', id, { name, role });
  go('/users', 'User updated. Role changes apply immediately.');
}
export async function changePassword(f) {
  const me = await requireUser({ allowChange: true }); const u = await q1('select password_hash from users where id=$1', [me.id]); const cur = f.get('current') || '', nw = f.get('password') || '', cf = f.get('confirm') || '';
  if (!(await bcrypt.compare(cur, u.password_hash))) go('/password', 'Current password is incorrect.', 'err');
  if (nw.length < 8) go('/password', 'New password must be at least 8 characters.', 'err'); if (nw !== cf) go('/password', 'New password and confirmation do not match.', 'err'); if (nw === cur) go('/password', 'New password must be different from the current one.', 'err');
  await q('update users set password_hash=$1,must_change_password=false where id=$2', [await bcrypt.hash(nw, 10), me.id]); await logAct(pool, me.id, 'password_changed', 'user', me.id); go('/', 'Password changed.');
}

export async function syncSheetNow() {
  await requirePerm('settings.manage'); if (!sheetsEnabled()) go('/settings', 'Google Sheets is not configured (GOOGLE_SHEETS_WEBHOOK_URL / GOOGLE_SHEETS_SECRET).', 'err');
  let n; try { n = await syncAllToSheet(); } catch (e) { console.error(e); go('/settings', 'Sync failed: ' + e.message, 'err'); } go('/settings', `Synced ${n} bookings to Google Sheets.`);
}
