import { apiGuard } from '@/lib/auth'; import { changeStatus } from '@/lib/bookings';
export const maxDuration = 30;
const NEED = { Cancelled: 'bookings.cancel', 'Checked In': 'checkin.manage', 'Checked Out': 'checkin.manage', Confirmed: 'bookings.edit', Pending: 'bookings.edit' };
export async function POST(req, { params }) {
  const { to, reason, all } = await req.json().catch(() => ({})); if (!NEED[to]) return Response.json({ ok: false, msg: 'Invalid action.' }, { status: 400 });
  const g = await apiGuard(req, NEED[to]); if (g.err) return g.err; return Response.json(await changeStatus(+params.id, to, (reason || '').toString().trim(), g.u, !!all));
}
