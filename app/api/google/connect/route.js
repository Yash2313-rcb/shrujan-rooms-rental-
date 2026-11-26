import { SignJWT } from 'jose'; import { currentUser } from '@/lib/auth'; import { googleEnabled, redirectUri } from '@/lib/gcal';
export async function GET(req) {
  const u = await currentUser(); const base = new URL(req.url).origin; if (!u) return Response.redirect(base + '/login', 302);
  if (!googleEnabled()) return Response.redirect(base + '/account?err=' + encodeURIComponent('Google integration is not configured on the server (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET).'), 302);
  const state = await new SignJWT({ uid: u.id }).setProtectedHeader({ alg: 'HS256' }).setExpirationTime('10m').sign(new TextEncoder().encode(process.env.AUTH_SECRET || 'dev-only-secret'));
  const p = new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID, redirect_uri: redirectUri(req), response_type: 'code', scope: 'openid email https://www.googleapis.com/auth/calendar.events', access_type: 'offline', prompt: 'consent', state });
  return Response.redirect('https://accounts.google.com/o/oauth2/v2/auth?' + p, 302);
}
