import { NextResponse } from 'next/server'; import { jwtVerify } from 'jose';
export async function middleware(req) {
  const t = req.cookies.get('rms')?.value; let ok = false;
  if (t) { try { await jwtVerify(t, new TextEncoder().encode(process.env.AUTH_SECRET || 'dev-only-secret')); ok = true; } catch {} }
  const p = req.nextUrl.pathname;
  if (!ok && p !== '/login') return p.startsWith('/api/') ? NextResponse.json({ ok: false, msg: 'Session expired.' }, { status: 401 }) : NextResponse.redirect(new URL('/login', req.url));
  if (ok && p === '/login') return NextResponse.redirect(new URL('/', req.url));
}
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
