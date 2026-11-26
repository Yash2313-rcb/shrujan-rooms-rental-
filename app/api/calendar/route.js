import { apiGuard } from '@/lib/auth'; import { q } from '@/lib/db'; import { fdt } from '@/lib/time'; import { STATUSES } from '@/lib/bookings';
const COL = { Pending: '#f59e0b', Confirmed: '#3b82f6', 'Checked In': '#16a34a', 'Checked Out': '#9ca3af', Cancelled: '#ef4444' };
export async function GET(req) {
  const g = await apiGuard(req, 'bookings.view'); if (g.err) return g.err; const sp = new URL(req.url).searchParams, p = [], w = [];
  const st = sp.get('status'); if (STATUSES.includes(st)) { p.push(st); w.push(`b.status=$${p.length}`); } else w.push(`b.status<>'Cancelled'`);
  if (+sp.get('room')) { p.push(+sp.get('room')); w.push(`b.room_id=$${p.length}`); }
  if (sp.get('start') && sp.get('end')) { p.push(new Date(sp.get('end'))); w.push(`b.check_in<$${p.length}`); p.push(new Date(sp.get('start'))); w.push(`b.check_out>$${p.length}`); }
  const rows = await q(`select b.*,r.room_number from bookings b join rooms r on r.id=b.room_id where ${w.join(' and ')}`, p);
  return Response.json(rows.map(b => ({ id: String(b.id), title: `${b.room_number} · ${b.guest_name}`, start: b.check_in, end: b.check_out, color: COL[b.status], extendedProps: { code: b.booking_code, status: b.status, guest: b.guest_name, mobile: b.guest_mobile, room: b.room_number, inTxt: fdt(b.check_in), outTxt: fdt(b.check_out) } })));
}
