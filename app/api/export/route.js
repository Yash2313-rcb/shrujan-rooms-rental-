import { apiGuard } from '@/lib/auth'; import { historyQuery, reportData } from '@/lib/queries'; import { todayStr, fdt } from '@/lib/time';
const cell = v => { let s = v == null ? '' : v instanceof Date ? v.toISOString() : String(v); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const csv = rows => rows.map(r => r.map(cell).join(',')).join('\n');
export async function GET(req) {
  const sp = Object.fromEntries(new URL(req.url).searchParams); const type = sp.type; let out;
  if (type === 'history') { const g = await apiGuard(req, 'history.view'); if (g.err) return g.err; const { rows } = await historyQuery(sp);
    out = [['Booking ID', 'Room', 'Guest', 'Mobile', 'Check-in', 'Check-out', 'Status', 'Payment', 'Amount Received', 'Created By', 'Created Date'], ...rows.map(r => [r.booking_code, r.room_number, r.guest_name, r.guest_mobile, fdt(r.check_in), fdt(r.check_out), r.status, r.payment_status, r.payment_amount, r.creator, fdt(r.created_at)])]; }
  else { const g = await apiGuard(req, 'reports.view'); if (g.err) return g.err; const t = todayStr(); const R = await reportData(sp.from || t.slice(0, 8) + '01', sp.to || t);
    if (type === 'daily') out = [['Date', 'Rooms occupied', 'Occupancy %'], ...R.daily.map(d => [d.day, d.n, Math.round(1000 * d.n / R.nRooms) / 10])];
    else if (type === 'rooms') out = [['Room', 'Name', 'Bookings', 'Nights booked', 'Utilisation %'], ...R.util.map(u => [u.room_number, u.name, u.bookings, (+u.nights).toFixed(1), Math.round(1000 * u.nights / R.days) / 10])];
    else if (type === 'guests') out = [['Guest', 'Mobile', 'Stays', 'First stay', 'Last stay'], ...R.guests.map(x => [x.guest_name, x.guest_mobile, x.stays, fdt(x.first_stay), fdt(x.last_stay)])];
    else return Response.json({ ok: false, msg: 'Unknown export.' }, { status: 400 }); }
  return new Response(csv(out), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${type}-${todayStr()}.csv"` } });
}
