import { randomUUID } from 'node:crypto';
import { pool } from './db'; import { toTs, fdt } from './time'; import { logAct } from './auth'; import { bg } from './bg'; import { notify } from './notify';
export const DIETS = ['Vegetarian', 'Non-vegetarian', 'Eggetarian', 'Vegan', 'Jain', 'Other'];
export const PAY_STATUS = ['Not received', 'Partially received', 'Received'];
export const PAY_MODES = ['Cash', 'UPI', 'Bank transfer', 'Cheque', 'Card', 'Other'];
export const STATUSES = ['Pending', 'Confirmed', 'Checked In', 'Checked Out', 'Cancelled'];
export const TRANSITIONS = { Pending: ['Confirmed', 'Cancelled'], Confirmed: ['Pending', 'Checked In', 'Cancelled'], 'Checked In': ['Checked Out'], 'Checked Out': [], Cancelled: [] };
const BLOCK = ['Pending', 'Confirmed', 'Checked In'];   // must match the exclusion constraint in db/supabase.sql

/* One booking = one row PER ROOM. Rooms booked together share a group_id, so the database double-booking guard, calendar,
   check-in and reports keep working per room. */

/* Half-open [in,out): existing_start < req_end AND existing_end > req_start. Same-time turnover allowed. Works for many rooms in ONE query. */
export async function findConflicts(db, roomIds, inn, out, exclude = []) {
  const r = await db.query(`select b.id,b.room_id,b.booking_code,b.check_in,b.check_out,r.room_number from bookings b join rooms r on r.id=b.room_id where b.room_id=any($1) and b.status=any($2) and b.check_in<$4 and b.check_out>$3 and b.id<>all($5)`, [roomIds, BLOCK, inn, out, exclude]);
  return r.rows;
}
export const conflictMsg = (room, c) => `Room ${room.room_number} is already reserved for the selected dates. Please select another room or date. (Existing: ${c.booking_code}, ${fdt(c.check_in)} to ${fdt(c.check_out)})`;
const maintRooms = async (db, roomIds, inn, out) => (await db.query('select distinct room_id from room_maintenance where room_id=any($1) and start_at<$3 and end_at>$2', [roomIds, inn, out])).rows.map(r => r.room_id);
const uniq = a => [...new Set((a || []).map(Number).filter(n => Number.isInteger(n) && n > 0))];

/* Live availability for one OR many rooms (3 parallel queries total, whatever the number of rooms). */
export async function checkAvailability(roomIds, inn, out, exclude = 0) {
  roomIds = uniq([].concat(roomIds));
  if (!roomIds.length) return { available: false, msg: 'Select at least one room.', rooms: [] };
  const [rooms, mt, cf] = await Promise.all([pool.query('select id,room_number,status from rooms where id=any($1)', [roomIds]), maintRooms(pool, roomIds, inn, out), findConflicts(pool, roomIds, inn, out, exclude ? [exclude] : [])]);
  const byId = new Map(rooms.rows.map(r => [r.id, r]));
  const res = roomIds.map(id => {
    const r = byId.get(id);
    if (!r || r.status !== 'Active') return { id, available: false, msg: `Room ${r?.room_number ?? id} is not bookable (maintenance/inactive).` };
    if (mt.includes(id)) return { id, available: false, msg: `Room ${r.room_number} is under maintenance in this period.` };
    const c = cf.find(x => x.room_id === id); return c ? { id, available: false, msg: conflictMsg(r, c) } : { id, available: true, msg: `Room ${r.room_number} is free.` };
  });
  const bad = res.filter(x => !x.available);
  return { available: !bad.length, msg: bad.length ? bad.map(x => x.msg).join(' ') : res.length > 1 ? 'All selected rooms are free for these dates.' : 'Room is free for these dates.', rooms: res };
}

const clean = s => (s ?? '').toString().trim();
const COLS = 'room_id,guest_name,guest_mobile,guest_email,organisation,guests_count,check_in,check_out,purpose,special_instructions,internal_remarks,status,dietary_preference,food_allergies,health_notes,payment_status,payment_amount,payment_mode,reference_name,is_payable,total_amount,group_id,created_by,updated_by';
/* Inserts one row per room with a single multi-row INSERT. `base` = the 20 shared fields in the order of COLS (without room_id). */
async function insertRooms(c, roomIds, base, group, uid) {
  const vals = [], rows = roomIds.map(rid => { const o = vals.length; vals.push(rid, ...base, group, uid, uid); return '(' + Array.from({ length: 24 }, (_, j) => '$' + (o + j + 1)).join(',') + ')'; });
  return (await c.query(`insert into bookings(${COLS}) values ${rows.join(',')} returning id`, vals)).rows.map(r => r.id);
}

export async function saveBooking(i, id, user) {
  const roomIds = id ? uniq([i.room_id]) : uniq(Array.isArray(i.room_ids) ? i.room_ids : [i.room_id]);
  const room_id = roomIds[0] || 0;
  const extra = id ? uniq(i.add_room_ids).filter(x => x !== room_id) : [];          // edit: rooms to ADD to this booking
  const name = clean(i.guest_name), mob = clean(i.guest_mobile), mail = clean(i.guest_email), cnt = +i.guests_count, status = i.status || 'Pending';
  const ref = clean(i.reference_name) || null;
  const payable = !(i.is_payable === false || i.is_payable === 'false' || i.is_payable === 'no' || i.is_payable === 0);
  const ci = toTs(i.check_in_date, i.check_in_time), co = toTs(i.check_out_date, i.check_out_time), err = [];
  if (!roomIds.length) err.push('Select at least one room.'); if (!name) err.push('Guest name is required.');
  if (mob && !/^\+?[0-9 \-]{8,15}$/.test(mob)) err.push('Mobile number is not valid (leave it empty if not available).');
  if (mail && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(mail)) err.push('Invalid email address.'); if (!(cnt >= 1)) err.push('Number of guests must be at least 1.');
  if (!ci || !co) err.push('Valid check-in and check-out date/time are required.'); else if (co <= ci) err.push('Check-out must be after check-in.');
  if (!STATUSES.includes(status)) err.push('Invalid status.');
  const amtRaw = clean(i.payment_amount), amt0 = amtRaw === '' ? null : Number(amtRaw); if (payable && amt0 !== null && (!isFinite(amt0) || amt0 < 0)) err.push('Payment amount must be a valid positive number.');
  const totRaw = clean(i.total_amount), tot0 = totRaw === '' ? null : Number(totRaw); if (payable && tot0 !== null && (!isFinite(tot0) || tot0 < 0)) err.push('Total amount must be a valid positive number.');
  if (payable && tot0 !== null && amt0 !== null && isFinite(tot0) && isFinite(amt0) && amt0 > tot0) err.push('Amount received cannot be more than the total amount.');
  if (err.length) return { ok: false, msg: err.join(' ') };
  // Not payable (free / complimentary): no payment details are kept.
  const payStatus = payable && PAY_STATUS.includes(i.payment_status) ? i.payment_status : 'Not received', amt = payable ? amt0 : null, tot = payable ? tot0 : null, mode = payable && PAY_MODES.includes(clean(i.payment_mode)) ? clean(i.payment_mode) : null;

  const allRoomIds = [...new Set([...roomIds, ...extra])].sort((a, b) => a - b);   // locked in id order => no deadlocks between two people booking the same rooms
  const c = await pool.connect(); const fail = async msg => { await c.query('rollback'); return { ok: false, msg }; };
  try {
    await c.query('begin');
    const rooms = (await c.query('select * from rooms where id=any($1) order by id for update', [allRoomIds])).rows;   // serialises bookings per room
    if (rooms.length !== allRoomIds.length) return await fail('Room not found.');
    const num = rid => rooms.find(r => r.id === rid)?.room_number;
    const closed = rooms.find(r => r.status !== 'Active'); if (closed) return await fail(`Room ${closed.room_number} is ${closed.status} and cannot be booked.`);
    let old = null;
    if (id) {
      old = (await c.query('select * from bookings where id=$1 for update', [id])).rows[0];
      if (!old) return await fail('Booking not found.');
      if (['Checked Out', 'Cancelled'].includes(old.status)) return await fail(`A ${old.status} booking cannot be edited.`);
      if (status !== old.status && !TRANSITIONS[old.status].includes(status)) return await fail(`Invalid status change: ${old.status} → ${status}.`);
    } else if (!['Pending', 'Confirmed'].includes(status)) return await fail('New bookings must be Pending or Confirmed.');
    let cap = rooms.reduce((n, r) => n + r.max_occupancy, 0);                    // capacity of the rooms being saved ...
    if (old?.group_id) cap += (await c.query(`select coalesce(sum(r.max_occupancy),0)::int n from bookings b join rooms r on r.id=b.room_id where b.group_id=$1 and b.id<>$2 and b.status<>'Cancelled'`, [old.group_id, id])).rows[0].n;   // ... plus the other rooms already in this booking
    if (cnt > cap) return await fail(allRoomIds.length > 1 || old?.group_id ? `The selected rooms allow a maximum of ${cap} guests in total.` : `Room ${num(room_id)} allows a maximum of ${cap} guests.`);
    if (status !== 'Cancelled') {
      const mt = await maintRooms(c, allRoomIds, ci, co); if (mt.length) return await fail(`Room ${num(mt[0])} is under maintenance during the selected dates.`);
      const ks = BLOCK.includes(status) ? await findConflicts(c, allRoomIds, ci, co, id ? [id] : []) : []; if (ks.length) return await fail(ks.map(k => conflictMsg(rooms.find(r => r.id === k.room_id), k)).join(' '));
    }
    const base = [name, mob || null, mail || null, clean(i.organisation) || null, cnt, ci, co, clean(i.purpose) || null, clean(i.special_instructions) || null, clean(i.internal_remarks) || null, status,
      DIETS.includes(clean(i.dietary_preference)) ? clean(i.dietary_preference) : null, clean(i.food_allergies) || null, clean(i.health_notes) || null, payStatus, amt, mode, ref, payable, tot];
    const touched = [];                                                          // every booking id changed -> synced to Google in the background
    let rid = id;
    if (id) {
      await c.query(`update bookings set room_id=$1,guest_name=$2,guest_mobile=$3,guest_email=$4,organisation=$5,guests_count=$6,check_in=$7,check_out=$8,purpose=$9,special_instructions=$10,internal_remarks=$11,status=$12,dietary_preference=$13,food_allergies=$14,health_notes=$15,payment_status=$16,payment_amount=$17,payment_mode=$18,reference_name=$19,is_payable=$20,total_amount=$21,updated_by=$22,updated_at=now(),
        actual_check_in=case when $12='Checked In' and status<>'Checked In' then now() else actual_check_in end where id=$23`, [room_id, ...base, user.id, id]);
      touched.push(id);
      let group = old.group_id;
      if (extra.length && !group) { group = randomUUID(); await c.query('update bookings set group_id=$1 where id=$2', [group, id]); }
      if (group && i.apply_all !== false) {   // keep guest / reference / payment details identical on every room of the booking
        const o = await c.query(`update bookings set guest_name=$1,guest_mobile=$2,guest_email=$3,organisation=$4,guests_count=$5,purpose=$6,special_instructions=$7,internal_remarks=$8,dietary_preference=$9,food_allergies=$10,health_notes=$11,payment_status=$12,payment_amount=$13,payment_mode=$14,reference_name=$15,is_payable=$16,total_amount=$17,updated_by=$18,updated_at=now()
          where group_id=$19 and id<>$20 and status not in('Checked Out','Cancelled') returning id`, [name, mob || null, mail || null, base[3], cnt, base[7], base[8], base[9], base[11], base[12], base[13], payStatus, amt, mode, ref, payable, tot, user.id, group, id]);
        touched.push(...o.rows.map(r => r.id));
      }
      if (extra.length) {
        const nid = await insertRooms(c, extra, base.map((v, k) => k === 10 ? (['Pending', 'Confirmed'].includes(status) ? status : 'Confirmed') : v), group, user.id); touched.push(...nid);
        await c.query('insert into booking_status_history(booking_id,new_status,changed_by) select unnest($1::int[]),$2::text,$3::int', [nid, ['Pending', 'Confirmed'].includes(status) ? status : 'Confirmed', user.id]);
      }
      const ch = {}; for (const [k, v] of Object.entries({ room_id, guest_name: name, guest_mobile: mob || null, check_in: ci, check_out: co, status, guests_count: cnt, payment_status: payStatus, payment_amount: amt === null ? null : amt.toFixed(2), total_amount: tot === null ? null : tot.toFixed(2), reference_name: ref, is_payable: payable })) if (String(old[k] ?? '') !== String(v ?? '')) ch[k] = [old[k], v];
      if (extra.length) ch.rooms_added = extra.map(num);
      if (status !== old.status) await c.query('insert into booking_status_history(booking_id,old_status,new_status,changed_by) values($1,$2,$3,$4)', [id, old.status, status, user.id]);
      await logAct(c, user.id, 'booking_updated', 'booking', id, ch);
    } else {
      const group = roomIds.length > 1 ? randomUUID() : null;
      const nid = await insertRooms(c, roomIds, base, group, user.id); rid = nid[0]; touched.push(...nid);
      await c.query('insert into booking_status_history(booking_id,new_status,changed_by) select unnest($1::int[]),$2::text,$3::int', [nid, status, user.id]);
      await logAct(c, user.id, 'booking_created', 'booking', rid, { rooms: roomIds.map(num), check_in: ci, check_out: co });
    }
    await c.query('commit');
    bg(notify(id ? 'booking_updated' : 'booking_created', touched));              // Google Calendar / Sheets run in the background
    return { ok: true, msg: 'Booking saved successfully.', id: rid, rooms: id ? 1 + extra.length : roomIds.length };
  } catch (e) {
    await c.query('rollback').catch(() => {});
    if (e.code === '23P01') { const ks = await findConflicts(pool, allRoomIds, ci, co, id ? [id] : []).catch(() => []); const rs = (await pool.query('select id,room_number from rooms where id=any($1)', [allRoomIds]).catch(() => ({ rows: [] }))).rows;
      return { ok: false, msg: ks.length ? ks.map(k => conflictMsg(rs.find(r => r.id === k.room_id) || { room_number: k.room_number }, k)).join(' ') : 'A selected room is already reserved for the selected dates. Please select another room or date.' }; }
    console.error(e); if (e.code === '42703') return { ok: false, msg: 'The database is missing the new "total_amount" column. Run db/migration-v3-invoice.sql in Supabase > SQL Editor once, then save again.' }; return { ok: false, msg: 'Could not save booking. Please try again.' };
  } finally { c.release(); }
}

/* Status change for ONE room-booking, or (all=true) for every room of the same multi-room booking that is allowed to make that change. */
export async function changeStatus(id, to, reason, user, all = false) {
  const c = await pool.connect();
  try {
    await c.query('begin');
    const rows = (await c.query(`select * from bookings where id=$1 or ($2::boolean and group_id is not null and group_id=(select group_id from bookings where id=$1)) order by id for update`, [id, !!all])).rows;
    const b = rows.find(r => r.id === id);
    if (!b) { await c.query('rollback'); return { ok: false, msg: 'Booking not found.' }; }
    if (!TRANSITIONS[b.status].includes(to)) { await c.query('rollback'); return { ok: false, msg: `Invalid status change: ${b.status} → ${to}.` }; }
    const t = rows.filter(r => TRANSITIONS[r.status].includes(to)), ids = t.map(r => r.id);
    await c.query(`update bookings set status=$1,updated_by=$2,updated_at=now(),actual_check_in=case when $1='Checked In' then now() else actual_check_in end,actual_check_out=case when $1='Checked Out' then now() else actual_check_out end,cancel_reason=case when $1='Cancelled' then $3 else cancel_reason end where id=any($4)`, [to, user.id, reason || null, ids]);
    await c.query('insert into booking_status_history(booking_id,old_status,new_status,changed_by) select x.i,x.s,$1::text,$2::int from unnest($3::int[],$4::text[]) as x(i,s)', [to, user.id, ids, t.map(r => r.status)]);
    const act = { 'Checked In': 'checkin_completed', 'Checked Out': 'checkout_completed', Cancelled: 'booking_cancelled' }[to] || 'booking_updated';
    await logAct(c, user.id, act, 'booking', id, { from: b.status, to, reason, rooms: ids.length }); await c.query('commit'); bg(notify(act, ids));
    return { ok: true, msg: ids.length > 1 ? `${ids.length} rooms of this booking are now ${to}.` : `Booking ${b.booking_code} is now ${to}.` };
  } catch (e) { await c.query('rollback').catch(() => {});
    if (e.code === '23P01') return { ok: false, msg: 'Another booking now overlaps this room and dates. Review the room calendar.' };
    console.error(e); return { ok: false, msg: 'Action failed. Please try again.' };
  } finally { c.release(); }
}
