import { jwtVerify, decodeJwt } from 'jose'; import { currentUser, logAct } from '@/lib/auth'; import { redirectUri } from '@/lib/gcal'; import { encrypt } from '@/lib/crypto'; import { q, pool } from '@/lib/db';
export async function GET(req) {
  const url = new URL(req.url); const back = (k, m) => Response.redirect(`${url.origin}/account?${k}=${encodeURIComponent(m)}`, 302);
  const u = await currentUser(); if (!u) return Response.redirect(url.origin + '/login', 302);
  if (url.searchParams.get('error')) return back('err', 'Google connection was cancelled.');
  try {
    const { payload } = await jwtVerify(url.searchParams.get('state') || '', new TextEncoder().encode(process.env.AUTH_SECRET || 'dev-only-secret')); if (payload.uid !== u.id) return back('err', 'Invalid connection request.');
    const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code: url.searchParams.get('code'), client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, redirect_uri: redirectUri(req), grant_type: 'authorization_code' }) });
    const j = await r.json(); if (!r.ok || !j.refresh_token) { console.error('google callback', j); return back('err', 'Google did not return offline access. Remove the app from your Google account permissions and try again.'); }
    const email = j.id_token ? decodeJwt(j.id_token).email : null;
    await q('insert into google_tokens(user_id,email,refresh_token) values($1,$2,$3) on conflict(user_id) do update set email=excluded.email,refresh_token=excluded.refresh_token,created_at=now()', [u.id, email, encrypt(j.refresh_token)]);
    await logAct(pool, u.id, 'google_connected', 'user', u.id, { email }); return back('msg', 'Google Calendar connected.');
  } catch (e) { console.error(e); return back('err', 'Could not connect Google Calendar.'); }
}
