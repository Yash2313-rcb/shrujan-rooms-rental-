import { q } from './db'; import { TZ, toTs } from './time'; import { STATUSES } from './bookings';
export async function historyQuery(sp, { limit = null, offset = 0 } = {}) {
  const w = ['true'], p = []; const add = (cond, v) => { p.push(v); w.push(cond.replace('?', '$' + p.length)); };
  if (sp.s) { p.push(`%${sp.s}%`); w.push(`(b.booking_code ilike $${p.length} or b.guest_name ilike $${p.length} or b.guest_mobile ilike $${p.length})`); }
  if (sp.from) add('b.check_out>=?', toTs(sp.from)); if (sp.to) add('b.check_in<?', new Date(toTs(sp.to).getTime() + 864e5));
  if (+sp.room) add('b.room_id=?', +sp.room); if (STATUSES.includes(sp.status)) add('b.status=?', sp.status);
  const W = w.join(' and ');
  const total = (await q(`select count(*)::int n from bookings b where ${W}`, p))[0].n;
  const rows = await q(`select b.id,b.booking_code,r.room_number,b.guest_name,b.guest_mobile,b.check_in,b.check_out,b.status,u.name creator,b.created_at,b.payment_status,b.payment_amount from bookings b join rooms r on r.id=b.room_id join users u on u.id=b.created_by where ${W} order by b.id desc ${limit ? `limit ${+limit} offset ${+offset}` : ''}`, p);
  return { rows, total };
}
const OCC = `b.status in('Confirmed','Checked In','Checked Out')`;
export async function reportData(from, to) {
  const F = toTs(from), T = new Date(toTs(to).getTime() + 864e5), yr = +from.slice(0, 4);
  const nRooms = Math.max(1, (await q(`select count(*)::int n from rooms where status='Active'`))[0].n);
  const daily = await q(`select to_char(d,'YYYY-MM-DD') day,(select count(distinct room_id)::int from bookings b where ${OCC} and b.check_in<((d+interval '1 day') at time zone $1) and b.check_out>(d at time zone $1)) n from generate_series($2::timestamp,$3::timestamp,'1 day') d`, [TZ, from, to]);
  const util = await q(`select r.room_number,r.name,count(b.id)::int bookings,coalesce(sum(greatest(0,extract(epoch from least(b.check_out,$2::timestamptz)-greatest(b.check_in,$1::timestamptz)))),0)/86400.0 nights from rooms r left join bookings b on b.room_id=r.id and ${OCC} and b.check_in<$2::timestamptz and b.check_out>$1::timestamptz group by r.id order by r.room_number`, [F, T]);
  const monthly = await q(`select to_char(m,'Mon') mon,(select coalesce(sum(extract(epoch from least(b.check_out,(m+interval '1 month') at time zone $1)-greatest(b.check_in,m at time zone $1))),0)/86400.0 from bookings b where ${OCC} and b.check_in<((m+interval '1 month') at time zone $1) and b.check_out>(m at time zone $1)) nights,extract(day from (m+interval '1 month')-m)::int dim from generate_series(make_date($2::int,1,1)::timestamp,make_date($2::int,12,1)::timestamp,'1 month') m`, [TZ, yr]);
  const byStatus = Object.fromEntries((await q(`select status,count(*)::int c from bookings where check_in<$2 and check_out>$1 group by status`, [F, T])).map(r => [r.status, r.c]));
  const guests = await q(`select guest_name,guest_mobile,count(*)::int stays,min(check_in) first_stay,max(check_in) last_stay from bookings where status<>'Cancelled' group by guest_mobile,guest_name order by stays desc,last_stay desc limit 100`);
  const canc = await q(`select b.booking_code,r.room_number,b.guest_name,b.cancel_reason from bookings b join rooms r on r.id=b.room_id where b.status='Cancelled' and b.check_in<$2 and b.check_out>$1 order by b.updated_at desc limit 50`, [F, T]);
  const upc = await q(`select b.booking_code,r.room_number,b.guest_name,b.check_in from bookings b join rooms r on r.id=b.room_id where b.status in('Pending','Confirmed') and b.check_in>now() order by b.check_in limit 50`);
  return { nRooms, days: Math.max(1, Math.round((T - F) / 864e5)), daily, util, monthly, byStatus, guests, canc, upc, yr };
}
