import { q } from './db'; import { fdt } from './time';
export const sheetsEnabled = () => !!(process.env.GOOGLE_SHEETS_WEBHOOK_URL && process.env.GOOGLE_SHEETS_SECRET);
const SEL = `select b.*,r.room_number,r.name rname,r.building,c.name creator from bookings b join rooms r on r.id=b.room_id join users c on c.id=b.created_by`;
const row = b => ({ 'Booking ID': b.booking_code, Status: b.status, Room: b.room_number, 'Room Name': b.rname, Building: b.building, Guest: b.guest_name, Mobile: b.guest_mobile || '', Email: b.guest_email || '', Organisation: b.organisation || '', Guests: b.guests_count,
  'Check-in': fdt(b.check_in), 'Check-out': fdt(b.check_out), 'Diet Preference': b.dietary_preference || '', 'Food Allergies': b.food_allergies || '', 'Health Notes': b.health_notes || '', Purpose: b.purpose || '', 'Special Instructions': b.special_instructions || '', 'Created By': b.creator, 'Last Updated': fdt(b.updated_at),
  'Payment Status': b.is_payable === false ? 'Not payable' : b.payment_status, 'Amount Received': b.payment_amount ?? '', 'Payment Mode': b.payment_mode || '',
  Reference: b.reference_name || '', Payable: b.is_payable === false ? 'No' : 'Yes', 'Total Amount': b.total_amount ?? '', 'Balance Due': b.is_payable === false || b.total_amount == null ? '' : Math.max(0, Number(b.total_amount) - Number(b.payment_amount || 0)), Group: b.group_id ? String(b.group_id).slice(0, 8) : '' });
/* AUTO COLUMNS: any column you later add to the bookings table (alter table bookings add column ...) is sent as an extra field named after the column
   (e.g. "vehicle_no" -> "Vehicle No") and the Apps Script creates that column in the sheet by itself. Columns used above, internal ones and ids are not repeated. */
const USED = new Set(['booking_code', 'status', 'room_number', 'rname', 'building', 'guest_name', 'guest_mobile', 'guest_email', 'organisation', 'guests_count', 'check_in', 'check_out', 'dietary_preference', 'food_allergies', 'health_notes', 'purpose', 'special_instructions', 'creator', 'updated_at', 'payment_status', 'payment_amount', 'payment_mode', 'reference_name', 'is_payable', 'group_id', 'total_amount']);
const SKIP = new Set(['id', 'room_id', 'created_by', 'updated_by', 'gcal_event_id', 'gcal_user_id', 'internal_remarks']);
const title = k => k.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
const val = v => v == null ? '' : v instanceof Date ? fdt(v) : typeof v === 'boolean' ? (v ? 'Yes' : 'No') : typeof v === 'object' ? JSON.stringify(v) : v;
const full = b => { const o = row(b); for (const k of Object.keys(b)) if (!USED.has(k) && !SKIP.has(k)) o[title(k)] = val(b[k]); return o; };
async function push(rows) {
  const r = await fetch(process.env.GOOGLE_SHEETS_WEBHOOK_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ secret: process.env.GOOGLE_SHEETS_SECRET, rows }), redirect: 'follow', signal: AbortSignal.timeout(25000) });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch {} if (!j?.ok) throw new Error('Google Sheets sync failed: ' + (j?.error || t.slice(0, 160))); return j.count;
}
/* Channel: upserts the booking rows (matched on Booking ID) in ONE request. Cancelled bookings stay in the sheet with Status = Cancelled. */
export async function syncBookingsToSheet(event, ids) { if (!sheetsEnabled()) return; const rows = await q(SEL + ' where b.id=any($1) order by b.id', [ids]); if (rows.length) await push(rows.map(full)); }
export async function syncAllToSheet() { const rows = await q(SEL + ' order by b.id'); let n = 0; for (let i = 0; i < rows.length; i += 100) n += await push(rows.slice(i, i + 100).map(full)); return n; }
