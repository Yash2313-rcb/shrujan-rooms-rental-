import { q } from './db'; import { fdt } from './time';
export const sheetsEnabled = () => !!(process.env.GOOGLE_SHEETS_WEBHOOK_URL && process.env.GOOGLE_SHEETS_SECRET);
const SEL = `select b.*,r.room_number,r.name rname,r.building,c.name creator from bookings b join rooms r on r.id=b.room_id join users c on c.id=b.created_by`;
const row = b => ({ 'Booking ID': b.booking_code, Status: b.status, Room: b.room_number, 'Room Name': b.rname, Building: b.building, Guest: b.guest_name, Mobile: b.guest_mobile || '', Email: b.guest_email || '', Organisation: b.organisation || '', Guests: b.guests_count,
  'Check-in': fdt(b.check_in), 'Check-out': fdt(b.check_out), 'Diet Preference': b.dietary_preference || '', 'Food Allergies': b.food_allergies || '', 'Health Notes': b.health_notes || '', Purpose: b.purpose || '', 'Special Instructions': b.special_instructions || '', 'Created By': b.creator, 'Last Updated': fdt(b.updated_at),
  'Payment Status': b.is_payable === false ? 'Not payable' : b.payment_status, 'Amount Received': b.payment_amount ?? '', 'Payment Mode': b.payment_mode || '',
  Reference: b.reference_name || '', Payable: b.is_payable === false ? 'No' : 'Yes', Group: b.group_id ? String(b.group_id).slice(0, 8) : '' });
async function push(rows) {
  const r = await fetch(process.env.GOOGLE_SHEETS_WEBHOOK_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ secret: process.env.GOOGLE_SHEETS_SECRET, rows }), redirect: 'follow', signal: AbortSignal.timeout(25000) });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch {} if (!j?.ok) throw new Error('Google Sheets sync failed: ' + (j?.error || t.slice(0, 160))); return j.count;
}
/* Channel: upserts the booking rows (matched on Booking ID) in ONE request. Cancelled bookings stay in the sheet with Status = Cancelled. */
export async function syncBookingsToSheet(event, ids) { if (!sheetsEnabled()) return; const rows = await q(SEL + ' where b.id=any($1) order by b.id', [ids]); if (rows.length) await push(rows.map(row)); }
export async function syncAllToSheet() { const rows = await q(SEL + ' order by b.id'); let n = 0; for (let i = 0; i < rows.length; i += 100) n += await push(rows.slice(i, i + 100).map(row)); return n; }
