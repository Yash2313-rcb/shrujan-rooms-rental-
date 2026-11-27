import { q } from './db'; import { TZ, toTs } from './time'; import { STATUSES } from './bookings';
const GK = `coalesce(b.group_id::text,b.id::text)`;   // one key per booking (a multi-room booking = several rows, counted once)
export async function historyQuery(sp, { limit = null, offset = 0 } = {}) {
  const w = ['true'], p = []; const add = (cond, v) => { p.push(v); w.push(cond.replace('?', '$' + p.length)); };
  if (sp.s) { p.push(`%${sp.s}%`); w.push(`(b.booking_code ilike $${p.length} or b.guest_name ilike $${p.length} or b.guest_mobile ilike $${p.length} or b.reference_name ilike $${p.length})`); }
  if (sp.from) add('b.check_out>=?', toTs(sp.from)); if (sp.to) add('b.check_in<?', new Date(toTs(sp.to).getTime() + 864e5));
  if (+sp.room) add('b.room_id=?', +sp.room); if (STATUSES.includes(sp.status)) add('b.status=?', sp.status);
  const W = w.join(' and ');
  const [c, rows] = await Promise.all([q(`select count(*)::int n from bookings b where ${W}`, p),
    q(`select b.id,b.booking_code,r.room_number,b.guest_name,b.guest_mobile,b.reference_name,b.group_id,b.is_payable,b.check_in,b.check_out,b.status,u.name creator,b.created_at,b.payment_status,b.payment_amount from bookings b join rooms r on r.id=b.room_id join users u on u.id=b.created_by where ${W} order by b.id desc ${limit ? `limit ${+limit} offset ${+offset}` : ''}`, p)]);
  return { rows, total: c[0].n };
}
const OCC = `b.status in('Confirmed','Checked In','Checked Out')`;
/* All report queries run in PARALLEL. Bookings are counted per booking (not per room); room/occupancy figures are per room. */
export async function reportData(from, to) {
  const F = toTs(from), T = new Date(toTs(to).getTime() + 864e5), yr = +from.slice(0, 4);
  const errors = [];
  /* every report section loads on its own: if one query fails the rest still show, and the page lists which one failed and why */
  const qs = (name, fb) => (sql, params) => q(sql, params).catch(e => { console.error('[reports]', name, e.code, e.message); errors.push(`${name}: ${e.message}`); return fb; });
  const [nr, daily, util, monthly, bs, guests, canc, upc, pay, refs, due] = await Promise.all([
    qs('rooms', [{ n: 0 }])(`select count(*)::int n from rooms where status='Active'`),
    qs('daily', [])(`select to_char(d,'YYYY-MM-DD') as day,(select count(distinct room_id)::int from bookings b where ${OCC} and b.check_in<((d+interval '1 day') at time zone $1) and b.check_out>(d at time zone $1)) n from generate_series($2::timestamp,$3::timestamp,'1 day') d`, [TZ, from, to]),
    qs('util', [])(`select r.room_number,r.name,count(b.id)::int bookings,coalesce(sum(greatest(0,extract(epoch from least(b.check_out,$2::timestamptz)-greatest(b.check_in,$1::timestamptz)))),0)/86400.0 nights from rooms r left join bookings b on b.room_id=r.id and ${OCC} and b.check_in<$2::timestamptz and b.check_out>$1::timestamptz group by r.id order by r.room_number`, [F, T]),
    qs('monthly', [])(`select to_char(m,'Mon') mon,(select coalesce(sum(extract(epoch from least(b.check_out,(m+interval '1 month') at time zone $1)-greatest(b.check_in,m at time zone $1))),0)/86400.0 from bookings b where ${OCC} and b.check_in<((m+interval '1 month') at time zone $1) and b.check_out>(m at time zone $1)) nights,extract(day from (m+interval '1 month')-m)::int dim from generate_series(make_date($2::int,1,1)::timestamp,make_date($2::int,12,1)::timestamp,'1 month') m`, [TZ, yr]),
    qs('status', [])(`select b.status,count(distinct ${GK})::int c from bookings b where b.check_in<$2 and b.check_out>$1 group by b.status`, [F, T]),
    qs('guests', [])(`select b.guest_name,b.guest_mobile,count(distinct ${GK})::int stays,min(b.check_in) first_stay,max(b.check_in) last_stay from bookings b where b.status<>'Cancelled' group by b.guest_mobile,b.guest_name order by stays desc,last_stay desc limit 100`),
    qs('cancelled', [])(`select b.booking_code,r.room_number,b.guest_name,b.cancel_reason from bookings b join rooms r on r.id=b.room_id where b.status='Cancelled' and b.check_in<$2 and b.check_out>$1 order by b.updated_at desc limit 50`, [F, T]),
    qs('upcoming', [])(`select b.booking_code,r.room_number,b.guest_name,b.check_in from bookings b join rooms r on r.id=b.room_id where b.status in('Pending','Confirmed') and b.check_in>now() order by b.check_in limit 50`),
    // payments: bookings STARTING in the range, one row per booking, free (not payable) bookings kept apart
    qs('payments', [{ total: 0, payable: 0, free: 0, paid: 0, partial: 0, unpaid: 0, collected: 0 }])(`with g as (select distinct on (${GK}) b.* from bookings b where b.check_in>=$1 and b.check_in<$2 and b.status<>'Cancelled' order by ${GK}, b.id)
       select count(*)::int total,count(*) filter (where is_payable)::int payable,count(*) filter (where not is_payable)::int free,
         count(*) filter (where is_payable and payment_status='Received')::int paid,count(*) filter (where is_payable and payment_status='Partially received')::int partial,count(*) filter (where is_payable and payment_status='Not received')::int unpaid,
         coalesce(sum(payment_amount) filter (where is_payable),0)::float8 collected from g`, [F, T]),
    qs('reference', [])(`select coalesce(nullif(trim(b.reference_name),''),'— none —') ref,count(distinct ${GK})::int bookings,count(*)::int rooms,coalesce(sum(extract(epoch from b.check_out-b.check_in)),0)/86400.0 nights from bookings b where b.check_in>=$1 and b.check_in<$2 and b.status<>'Cancelled' group by 1 order by 2 desc,1 limit 50`, [F, T]),
    qs('pending', [])(`with g as (select distinct on (${GK}) b.* from bookings b where b.check_in>=$1 and b.check_in<$2 and b.status<>'Cancelled' and b.is_payable and b.payment_status<>'Received' order by ${GK}, b.id)
       select g.booking_code,g.guest_name,g.guest_mobile,g.reference_name,g.payment_status,g.payment_amount,g.check_in,
         (select string_agg(r.room_number,', ' order by r.room_number) from bookings x join rooms r on r.id=x.room_id where (x.id=g.id or (g.group_id is not null and x.group_id=g.group_id)) and x.status<>'Cancelled') rooms from g order by g.check_in limit 50`, [F, T]),
  ]);
  return { nRooms: Math.max(1, nr[0].n), days: Math.max(1, Math.round((T - F) / 864e5)), daily, util, monthly, byStatus: Object.fromEntries(bs.map(r => [r.status, r.c])), guests, canc, upc, pay: pay[0], refs, due, yr, errors };
}
/* Detailed booking list for the "Bookings CSV" export (every room-booking that overlaps the range). */
export const bookingsExport = (from, to) => q(`select b.booking_code,r.room_number,b.guest_name,b.guest_mobile,b.guest_email,b.organisation,b.reference_name,b.guests_count,b.check_in,b.check_out,b.status,b.is_payable,b.payment_status,b.payment_amount,b.payment_mode,b.purpose,u.name creator from bookings b join rooms r on r.id=b.room_id join users u on u.id=b.created_by where b.check_in<$2 and b.check_out>$1 order by b.check_in,b.id`, [toTs(from), new Date(toTs(to).getTime() + 864e5)]);
