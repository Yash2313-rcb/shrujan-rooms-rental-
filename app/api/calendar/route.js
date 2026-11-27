import { apiGuard } from '@/lib/auth'; import { q } from '@/lib/db'; import { fdt, parts } from '@/lib/time'; import { STATUSES } from '@/lib/bookings';
const COL = { Pending: '#f59e0b', Confirmed: '#3b82f6', 'Checked In': '#16a34a', 'Checked Out': '#9ca3af', Cancelled: '#ef4444' };
const nightsOf = (a, b) => Math.max(1, Math.round((Date.parse(parts(b).date) - Date.parse(parts(a).date)) / 864e5));
/* GET /api/calendar?start&end&room&status&q         -> bookings (FullCalendar event objects with full details in extendedProps)
   GET /api/calendar?type=maint&start&end&room        -> room maintenance blocks */
export async function GET(req) {
  const g = await apiGuard(req, 'bookings.view'); if (g.err) return g.err; const sp = new URL(req.url).searchParams, p = [], w = [];
  const room = +sp.get('room'), hasRange = sp.get('start') && sp.get('end') && !isNaN(new Date(sp.get('start'))) && !isNaN(new Date(sp.get('end')));
  if (sp.get('type') === 'maint') {
    if (room) { p.push(room); w.push(`m.room_id=$${p.length}`); }
    if (hasRange) { p.push(new Date(sp.get('end'))); w.push(`m.start_at<$${p.length}`); p.push(new Date(sp.get('start'))); w.push(`m.end_at>$${p.length}`); }
    const rows = await q(`select m.*,r.room_number from room_maintenance m join rooms r on r.id=m.room_id ${w.length ? 'where ' + w.join(' and ') : ''}`, p);
    return Response.json(rows.map(m => ({ id: 'm' + m.id, title: `Room ${m.room_number} · Maintenance`, start: m.start_at, end: m.end_at, display: 'background', color: '#9ca3af', extendedProps: { maint: true, roomId: m.room_id, room: m.room_number, reason: m.reason || '' } })));
  }
  const st = sp.get('status'); if (STATUSES.includes(st)) { p.push(st); w.push(`b.status=$${p.length}`); } else w.push(`b.status<>'Cancelled'`);
  if (room) { p.push(room); w.push(`b.room_id=$${p.length}`); }
  if (hasRange) { p.push(new Date(sp.get('end'))); w.push(`b.check_in<$${p.length}`); p.push(new Date(sp.get('start'))); w.push(`b.check_out>$${p.length}`); }
  const text = (sp.get('q') || '').trim().slice(0, 60);
  if (text) { p.push('%' + text.replace(/[%_\\]/g, m => '\\' + m) + '%'); w.push(`(b.guest_name ilike $${p.length} or b.guest_mobile ilike $${p.length} or b.booking_code ilike $${p.length} or b.reference_name ilike $${p.length} or b.organisation ilike $${p.length})`); }
  const rows = await q(`select b.*,r.room_number,r.name rname from bookings b join rooms r on r.id=b.room_id where ${w.join(' and ')} order by b.check_in limit 1500`, p);
  const gids = [...new Set(rows.map(b => b.group_id).filter(Boolean))];
  const grp = gids.length ? await q(`select b.group_id,r.room_number from bookings b join rooms r on r.id=b.room_id where b.group_id=any($1) and b.status<>'Cancelled' order by r.room_number`, [gids]) : [];
  const gmap = {}; for (const x of grp) (gmap[x.group_id] ||= []).push(x.room_number);
  return Response.json(rows.map(b => ({
    id: String(b.id), title: `${b.room_number} · ${b.guest_name}`, start: b.check_in, end: b.check_out, color: COL[b.status],
    extendedProps: {
      code: b.booking_code, status: b.status, guest: b.guest_name, mobile: b.guest_mobile, email: b.guest_email, org: b.organisation, guests: b.guests_count, purpose: b.purpose, reference: b.reference_name,
      room: b.room_number, roomId: b.room_id, roomName: b.rname, start: b.check_in, end: b.check_out, inTxt: fdt(b.check_in), outTxt: fdt(b.check_out), nights: nightsOf(b.check_in, b.check_out),
      payable: b.is_payable !== false, payStatus: b.payment_status, total: b.total_amount, received: b.payment_amount, payMode: b.payment_mode,
      diet: b.dietary_preference, allergies: b.food_allergies, health: b.health_notes, special: b.special_instructions, rooms: b.group_id ? gmap[b.group_id] || [b.room_number] : [b.room_number],
      actualIn: b.actual_check_in ? fdt(b.actual_check_in) : null, actualOut: b.actual_check_out ? fdt(b.actual_check_out) : null,
    },
  })));
}
