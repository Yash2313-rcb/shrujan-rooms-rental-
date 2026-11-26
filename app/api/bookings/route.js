import { apiGuard } from '@/lib/auth'; import { saveBooking } from '@/lib/bookings';
export const maxDuration = 30;   // lets background Google Calendar / Sheets sync finish after the response
export async function POST(req) {
  const body = await req.json().catch(() => ({})); const id = +body.id || 0;
  const g = await apiGuard(req, id ? 'bookings.edit' : 'bookings.create'); if (g.err) return g.err;
  return Response.json(await saveBooking(body, id || null, g.u));
}
