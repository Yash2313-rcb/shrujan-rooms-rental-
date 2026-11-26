import { apiGuard } from '@/lib/auth'; import { historyQuery, reportData, bookingsExport } from '@/lib/queries'; import { todayStr, fdt, pickRange } from '@/lib/time';
const cell = v => { let s = v == null ? '' : v instanceof Date ? v.toISOString() : String(v); if (/^[=+\-@]/.test(s)) s = "'" + s; return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const csv = rows => rows.map(r => r.map(cell).join(',')).join('\n');
export async function GET(req) {
  const sp = Object.fromEntries(new URL(req.url).searchParams); const type = sp.type; let out;
  if (type === 'history') { const g = await apiGuard(req, 'history.view'); if (g.err) return g.err; const { rows } = await historyQuery(sp);
    out = [['Booking ID', 'Room', 'Guest', 'Mobile', 'Reference', 'Check-in', 'Check-out', 'Status', 'Payment', 'Amount Received', 'Created By', 'Created Date'], ...rows.map(r => [r.booking_code, r.room_number, r.guest_name, r.guest_mobile, r.reference_name, fdt(r.check_in), fdt(r.check_out), r.status, r.is_payable ? r.payment_status : 'Not payable', r.payment_amount, r.creator, fdt(r.created_at)])]; }
  else { const g = await apiGuard(req, 'reports.view'); if (g.err) return g.err; const [from, to] = pickRange(sp); const R = type === 'bookings' ? null : await reportData(from, to);
    if (type === 'bookings') out = [['Booking ID', 'Room', 'Guest', 'Mobile', 'Email', 'Organisation', 'Reference', 'Guests', 'Check-in', 'Check-out', 'Status', 'Payable', 'Payment', 'Amount Received', 'Payment Mode', 'Purpose', 'Created By'], ...(await bookingsExport(from, to)).map(b => [b.booking_code, b.room_number, b.guest_name, b.guest_mobile, b.guest_email, b.organisation, b.reference_name, b.guests_count, fdt(b.check_in), fdt(b.check_out), b.status, b.is_payable ? 'Yes' : 'No', b.is_payable ? b.payment_status : 'Not payable', b.payment_amount, b.payment_mode, b.purpose, b.creator])];
    else if (type === 'reference') out = [['Reference', 'Bookings', 'Rooms', 'Nights'], ...R.refs.map(x => [x.ref, x.bookings, x.rooms, (+x.nights).toFixed(1)])];
    else if (type === 'daily') out = [['Date', 'Rooms occupied', 'Occupancy %'], ...R.daily.map(d => [d.day, d.n, Math.round(1000 * d.n / R.nRooms) / 10])];
    else if (type === 'rooms') out = [['Room', 'Name', 'Bookings', 'Nights booked', 'Utilisation %'], ...R.util.map(u => [u.room_number, u.name, u.bookings, (+u.nights).toFixed(1), Math.round(1000 * u.nights / R.days) / 10])];
    else if (type === 'guests') out = [['Guest', 'Mobile', 'Stays', 'First stay', 'Last stay'], ...R.guests.map(x => [x.guest_name, x.guest_mobile, x.stays, fdt(x.first_stay), fdt(x.last_stay)])];
    else return Response.json({ ok: false, msg: 'Unknown export.' }, { status: 400 }); }
  return new Response(csv(out), { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="${type}-${todayStr()}.csv"` } });
}
