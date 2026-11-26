import { cache } from 'react'; import { SignJWT, jwtVerify } from 'jose'; import { cookies } from 'next/headers'; import { redirect } from 'next/navigation';
import { q1 } from './db'; import { can } from './perms';
const key = () => new TextEncoder().encode(process.env.AUTH_SECRET || 'dev-only-secret');
export async function createSession(u, mins) {
  const t = await new SignJWT({ id: u.id }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime(`${mins}m`).sign(key());
  cookies().set('rms', t, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: mins * 60 });
}
export async function verifyToken(t) { try { return (await jwtVerify(t, key())).payload; } catch { return null; } }
/* Authoritative user: re-read from DB so disabled users / role changes apply immediately. */
export const currentUser = cache(async () => {
  const t = cookies().get('rms')?.value; if (!t) return null; const p = await verifyToken(t); if (!p) return null;
  const u = await q1('select id,name,role,must_change_password from users where id=$1 and is_active', [p.id]); return u || null;
});   // cache(): layout + page share ONE lookup per request
export async function requireUser({ allowChange = false } = {}) { const u = await currentUser(); if (!u) redirect('/login'); if (u.must_change_password && !allowChange) redirect('/password'); return u; }
export async function requirePerm(p) { const u = await requireUser(); if (!can(u, p)) redirect('/?err=You do not have permission for that page'); return u; }
/* API guard: returns {u} or {err: Response}. Also blocks cross-origin state-changing requests (CSRF). */
export async function apiGuard(req, perm) {
  const bad = (m, s) => ({ err: Response.json({ ok: false, msg: m }, { status: s }) });
  if (req.method !== 'GET') { const o = req.headers.get('origin'); if (o && new URL(o).host !== req.headers.get('host')) return bad('Cross-origin request blocked.', 403); }
  const u = await currentUser(); if (!u) return bad('Session expired. Please log in again.', 401);
  if (u.must_change_password) return bad('Please change your password first.', 403);
  if (perm && !can(u, perm)) return bad('Permission denied.', 403); return { u };
}
export const logAct = (db, uid, action, entity, rid, details = {}) => db.query('insert into activity_logs(user_id,action,entity,record_id,details) values($1,$2,$3,$4,$5)', [uid, action, entity, rid, JSON.stringify(details)]);
