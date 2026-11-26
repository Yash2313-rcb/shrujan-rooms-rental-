import { q, q1 } from './db'; import { decrypt } from './crypto'; import { TZ } from './time';
export const googleEnabled = () => !!(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
export const redirectUri = req => (process.env.APP_URL || new URL(req.url).origin).replace(/\/$/, '') + '/api/google/callback';
const EV = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';
const TOK = (globalThis._gTok ??= new Map());   // reuse the access token for 2 min instead of refreshing it on every booking
async function accessToken(uid) {
  const hit = TOK.get(uid); if (hit && hit.exp > Date.now()) return hit.tok;
  const t = await q1('select refresh_token from google_tokens where user_id=$1', [uid]); if (!t) return null;
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: process.env.GOOGLE_CLIENT_ID, client_secret: process.env.GOOGLE_CLIENT_SECRET, refresh_token: decrypt(t.refresh_token), grant_type: 'refresh_token' }) });
  const j = await r.json(); if (!r.ok) { if (j.error === 'invalid_grant') await q('delete from google_tokens where user_id=$1', [uid]); console.error('google token error', j); return null; }
  TOK.set(uid, { tok: j.access_token, exp: Date.now() + 120000 }); return j.access_token;
}
const call = (tok, method, path, body) => fetch(EV + path, { method, headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
/* Notification channel: called after every committed booking event.
   Confirmed / Checked-In  -> event created/updated in the calendar of the user who created the booking (if they connected Google).
   Pending / Cancelled     -> event removed.   Checked-Out         -> event left in place as history. */
export async function syncBookingToGoogle(event, ids) {
  if (!googleEnabled()) return; for (const id of [].concat(ids)) await syncOne(id);
}
async function syncOne(id) {
  const b = await q1(`select b.*,r.room_number,r.name rname,r.building from bookings b join rooms r on r.id=b.room_id where b.id=$1`, [id]); if (!b) return;
  const owner = b.gcal_user_id || b.created_by; const tok = await accessToken(owner); if (!tok) return;
  if (['Cancelled', 'Pending'].includes(b.status)) {
    if (b.gcal_event_id) { const r = await call(tok, 'DELETE', '/' + b.gcal_event_id); if (r.ok || r.status === 404 || r.status === 410) await q('update bookings set gcal_event_id=null,gcal_user_id=null where id=$1', [id]); }
    return;
  }
  if (!['Confirmed', 'Checked In'].includes(b.status)) return;
  const body = { summary: `Room ${b.room_number} – ${b.guest_name}`, location: [b.rname, b.building].filter(Boolean).join(', '),
    description: [`Booking ${b.booking_code} (${b.status})`, `Guest: ${b.guest_name}${b.guest_mobile ? ' · ' + b.guest_mobile : ''}`, b.organisation && `Organisation: ${b.organisation}`, `Guests: ${b.guests_count}`, b.reference_name && `Reference: ${b.reference_name}`, b.purpose && `Purpose: ${b.purpose}`, b.special_instructions && `Instructions: ${b.special_instructions}`].filter(Boolean).join('\n'),
    start: { dateTime: new Date(b.check_in).toISOString(), timeZone: TZ }, end: { dateTime: new Date(b.check_out).toISOString(), timeZone: TZ } };
  let r = b.gcal_event_id ? await call(tok, 'PATCH', '/' + b.gcal_event_id, body) : null;
  if (!r || r.status === 404 || r.status === 410) {
    r = await call(tok, 'POST', '', body); const j = await r.json();
    if (r.ok) await q('update bookings set gcal_event_id=$1,gcal_user_id=$2 where id=$3', [j.id, owner, id]); else console.error('google create failed', j);
  } else if (!r.ok) console.error('google update failed', await r.text());
}
