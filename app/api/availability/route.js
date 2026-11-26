import { apiGuard } from '@/lib/auth'; import { checkAvailability } from '@/lib/bookings'; import { toTs } from '@/lib/time';
export async function GET(req) {
  const g = await apiGuard(req, 'bookings.view'); if (g.err) return g.err; const p = new URL(req.url).searchParams;
  const [d1, t1] = (p.get('check_in') || '').split(' '), [d2, t2] = (p.get('check_out') || '').split(' '); const a = toTs(d1, t1 || '00:00'), b = toTs(d2, t2 || '00:00');
  const ids = (p.get('room_ids') || p.get('room_id') || '').split(',').map(Number).filter(Boolean);
  if (!ids.length || !a || !b || b <= a) return Response.json({ available: false, msg: ids.length ? 'Check-out must be after check-in.' : 'Select at least one room.', rooms: [] });
  return Response.json(await checkAvailability(ids, a, b, +p.get('exclude') || 0));
}
