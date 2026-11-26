import { pool } from './db'; import { toTs, fdt } from './time'; import { logAct } from './auth';
export const DIETS = ['Vegetarian', 'Non-vegetarian', 'Eggetarian', 'Vegan', 'Jain', 'Other'];
export const PAY_STATUS = ['Not received', 'Partially received', 'Received'];
export const PAY_MODES = ['Cash', 'UPI', 'Bank transfer', 'Cheque', 'Card', 'Other'];
export const STATUSES = ['Pending', 'Confirmed', 'Checked In', 'Checked Out', 'Cancelled'];
export const TRANSITIONS = { Pending: ['Confirmed', 'Cancelled'], Confirmed: ['Pending', 'Checked In', 'Cancelled'], 'Checked In': ['Checked Out'], 'Checked Out': [], Cancelled: [] };
const BLOCK = ['Pending', 'Confirmed', 'Checked In'];   // must match the exclusion constraint in db/schema.sql
/* Half-open [in,out): existing_start < req_end AND existing_end > req_start. Same-time turnover allowed. */
export async function findConflict(db, room, inn, out, exclude = 0) {
  const r = await db.query(`select id,booking_code,guest_name,check_in,check_out from bookings where room_id=$1 and status=any($2) and check_in<$4 and check_out>$3 and id<>$5 limit 1`, [room, BLOCK, inn, out, exclude]); return r.rows[0];
}
export const conflictMsg = (room, c) => `Room ${room.room_number} is already reserved for the selected dates. Please select another room or date. (Existing: ${c.booking_code}, ${fdt(c.check_in)} to ${fdt(c.check_out)})`;
const maint = async (db, room, inn, out) => (await db.query('select 1 from room_maintenance where room_id=$1 and start_at<$3 and end_at>$2 limit 1', [room, inn, out])).rowCount > 0;
export async function checkAvailability(room_id, inn, out, exclude = 0) {
  const room = (await pool.query('select * from rooms where id=$1', [room_id])).rows[0];
  if (!room || room.status !== 'Active') return { available: false, msg: 'Room is not bookable (maintenance/inactive).' };
  if (await maint(pool, room_id, inn, out)) return { available: false, msg: `Room ${room.room_number} is under maintenance in this period.` };
  const c = await findConflict(pool, room_id, inn, out, exclude); return c ? { available: false, msg: conflictMsg(room, c) } : { available: true, msg: 'Room is free for these dates.' };
}
const clean = s => (s ?? '').toString().trim();
export async function saveBooking(i, id, user) {
  const room_id = +i.room_id, name = clean(i.guest_name), mob = clean(i.guest_mobile), mail = clean(i.guest_email), cnt = +i.guests_count, status = i.status || 'Pending';
  const ci = toTs(i.check_in_date, i.check_in_time), co = toTs(i.check_out_date, i.check_out_time), err = [];
  if (!room_id) err.push('Select a room.'); if (!name) err.push('Guest name is required.'); if (!/^\+?[0-9 \-]{8,15}$/.test(mob)) err.push('Enter a valid mobile number.');
  if (mail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) err.push('Invalid email address.'); if (!(cnt >= 1)) err.push('Number of guests must be at least 1.');
  if (!ci || !co) err.push('Valid check-in and check-out date/time are required.'); else if (co <= ci) err.push('Check-out must be after check-in.');
  if (!STATUSES.includes(status)) err.push('Invalid status.');
  const amtRaw = clean(i.payment_amount), amt = amtRaw === '' ? null : Number(amtRaw); if (amt !== null && (!isFinite(amt) || amt < 0)) err.push('Payment amount must be a valid positive number.'); if (err.length) return { ok: false, msg: err.join(' ') };
  const c = await pool.connect(); const fail = async msg => { await c.query('rollback'); return { ok: false, msg }; };
  try {
    await c.query('begin');
    const room = (await c.query('select * from rooms where id=$1 for update', [room_id])).rows[0];   // serialises bookings per room
    if (!room) return await fail('Room not found.');
    if (room.status !== 'Active') return await fail(`Room ${room.room_number} is ${room.status} and cannot be booked.`);
    if (cnt > room.max_occupancy) return await fail(`Room ${room.room_number} allows a maximum of ${room.max_occupancy} guests.`);
    let old = null;
    if (id) { old = (await c.query('select * from bookings where id=$1 for update', [id])).rows[0];
      if (!old) return await fail('Booking not found.');
      if (['Checked Out', 'Cancelled'].includes(old.status)) return await fail(`A ${old.status} booking cannot be edited.`);
      if (status !== old.status && !TRANSITIONS[old.status].includes(status)) return await fail(`Invalid status change: ${old.status} → ${status}.`);
    } else if (!['Pending', 'Confirmed'].includes(status)) return await fail('New bookings must be Pending or Confirmed.');
    if (status !== 'Cancelled') {
      if (await maint(c, room_id, ci, co)) return await fail(`Room ${room.room_number} is under maintenance during the selected dates.`);
      const k = BLOCK.includes(status) && await findConflict(c, room_id, ci, co, id || 0); if (k) return await fail(conflictMsg(room, k));
    }
    const f = [room_id, name, mob, mail || null, clean(i.organisation) || null, cnt, ci, co, clean(i.purpose) || null, clean(i.special_instructions) || null, clean(i.internal_remarks) || null, status,
    DIETS.includes(clean(i.dietary_preference)) ? clean(i.dietary_preference) : null, clean(i.food_allergies) || null, clean(i.health_notes) || null,
    PAY_STATUS.includes(i.payment_status) ? i.payment_status : 'Not received', amt, PAY_MODES.includes(clean(i.payment_mode)) ? clean(i.payment_mode) : null];
    let rid = id;
    if (id) {
      await c.query(`update bookings set room_id=$1,guest_name=$2,guest_mobile=$3,guest_email=$4,organisation=$5,guests_count=$6,check_in=$7,check_out=$8,purpose=$9,special_instructions=$10,internal_remarks=$11,status=$12,dietary_preference=$13,food_allergies=$14,health_notes=$15,payment_status=$16,payment_amount=$17,payment_mode=$18,updated_by=$19,updated_at=now(),
        actual_check_in=case when $12='Checked In' and status<>'Checked In' then now() else actual_check_in end where id=$20`, [...f, user.id, id]);
      const ch = {}; for (const [k, v] of Object.entries({ room_id, guest_name: name, guest_mobile: mob, check_in: ci, check_out: co, status, guests_count: cnt, payment_status: f[15], payment_amount: amt === null ? null : amt.toFixed(2) })) if (String(old[k]) !== String(v)) ch[k] = [old[k], v];
      if (status !== old.status) await c.query('insert into booking_status_history(booking_id,old_status,new_status,changed_by) values($1,$2,$3,$4)', [id, old.status, status, user.id]);
      await logAct(c, user.id, 'booking_updated', 'booking', id, ch);
    } else {
      rid = (await c.query(`insert into bookings(room_id,guest_name,guest_mobile,guest_email,organisation,guests_count,check_in,check_out,purpose,special_instructions,internal_remarks,status,dietary_preference,food_allergies,health_notes,payment_status,payment_amount,payment_mode,created_by,updated_by) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$19) returning id`, [...f, user.id])).rows[0].id;
      await c.query('insert into booking_status_history(booking_id,new_status,changed_by) values($1,$2,$3)', [rid, status, user.id]);
      await logAct(c, user.id, 'booking_created', 'booking', rid, { room: room.room_number, check_in: ci, check_out: co });
    }
    await c.query('commit'); await notify(id ? 'booking_updated' : 'booking_created', rid); return { ok: true, msg: 'Booking saved successfully.', id: rid };
  } catch (e) {
    await c.query('rollback').catch(() => {});
    if (e.code === '23P01') { const r = (await pool.query('select * from rooms where id=$1', [room_id])).rows[0]; const k = await findConflict(pool, room_id, ci, co, id || 0); return { ok: false, msg: k ? conflictMsg(r, k) : `Room ${r?.room_number} is already reserved for the selected dates. Please select another room or date.` }; }
    console.error(e); return { ok: false, msg: 'Could not save booking. Please try again.' };
  } finally { c.release(); }
}
export async function changeStatus(id, to, reason, user) {
  const c = await pool.connect();
  try {
    await c.query('begin'); const b = (await c.query('select * from bookings where id=$1 for update', [id])).rows[0];
    if (!b) { await c.query('rollback'); return { ok: false, msg: 'Booking not found.' }; }
    if (!TRANSITIONS[b.status].includes(to)) { await c.query('rollback'); return { ok: false, msg: `Invalid status change: ${b.status} → ${to}.` }; }
    await c.query(`update bookings set status=$1,updated_by=$2,updated_at=now(),actual_check_in=case when $1='Checked In' then now() else actual_check_in end,actual_check_out=case when $1='Checked Out' then now() else actual_check_out end,cancel_reason=case when $1='Cancelled' then $3 else cancel_reason end where id=$4`, [to, user.id, reason || null, id]);
    await c.query('insert into booking_status_history(booking_id,old_status,new_status,changed_by) values($1,$2,$3,$4)', [id, b.status, to, user.id]);
    const act = { 'Checked In': 'checkin_completed', 'Checked Out': 'checkout_completed', Cancelled: 'booking_cancelled' }[to] || 'booking_updated';
    await logAct(c, user.id, act, 'booking', id, { from: b.status, to, reason }); await c.query('commit'); await notify(act, id);
    return { ok: true, msg: `Booking ${b.booking_code} is now ${to}.` };
  } catch (e) { await c.query('rollback').catch(() => {});
    if (e.code === '23P01') return { ok: false, msg: 'Another booking now overlaps this room and dates. Review the room calendar.' };
    console.error(e); return { ok: false, msg: 'Action failed. Please try again.' };
  } finally { c.release(); }
}
/* Future phase hook: add Google Calendar / WhatsApp senders here (see lib/notify.js). */
import { notify as n } from './notify'; async function notify(ev, id) { try { await n(ev, id); } catch (e) { console.error(e); } }
