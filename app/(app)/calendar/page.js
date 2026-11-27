import { requirePerm } from '@/lib/auth'; import { can } from '@/lib/perms'; import { q, q1 } from '@/lib/db'; import { STATUSES } from '@/lib/bookings'; import { todayStr, toTs, OFF, fdt } from '@/lib/time';
import Calendar from '@/components/Calendar'; import { Title, Badge } from '@/components/ui'; import Link from 'next/link';
const List = ({ title, icon, tone, rows, empty, showOut }) => (
  <div className="col-lg-4"><div className="card h-100"><div className="card-header d-flex justify-content-between"><span><i className={`fa-solid ${icon} me-2 text-${tone}`} />{title}</span><span className={`badge bg-${tone}`}>{rows.length}</span></div>
    <div className="card-body small p-0">{rows.length ? rows.slice(0, 8).map(b => <Link key={b.id} href={'/bookings/' + b.id} className="cal-li"><span><strong>Room {b.room_number}</strong> · {b.guest_name}</span><span className="text-muted">{fdt(showOut ? b.check_out : b.check_in)}{showOut && new Date(b.check_out) < b.today && <span className="badge bg-danger ms-1">overdue</span>}</span></Link>) : <div className="p-3 text-muted">{empty}</div>}
      {rows.length > 8 && <div className="p-2 text-center text-muted">+ {rows.length - 8} more</div>}</div></div></div>);
export default async function Cal() {
  const u = await requirePerm('bookings.view'); const t0 = toTs(todayStr()), t1 = new Date(t0.getTime() + 864e5);
  const [rooms, arr, dep, inh, st] = await Promise.all([
    q('select id,room_number,name,max_occupancy,status,building from rooms order by room_number'),
    q(`select b.id,b.guest_name,b.check_in,b.check_out,r.room_number from bookings b join rooms r on r.id=b.room_id where b.status in('Pending','Confirmed') and b.check_in>=$1 and b.check_in<$2 order by b.check_in`, [t0, t1]),
    q(`select b.id,b.guest_name,b.check_in,b.check_out,r.room_number from bookings b join rooms r on r.id=b.room_id where b.status='Checked In' and b.check_out<$1 order by b.check_out`, [t1]),
    q(`select b.id,b.guest_name,b.check_in,b.check_out,r.room_number from bookings b join rooms r on r.id=b.room_id where b.status='Checked In' order by r.room_number`),
    q1(`select (select count(*) from rooms where status='Active')::int total,
      (select count(distinct room_id) from bookings where status in('Pending','Confirmed','Checked In') and check_in<=now() and check_out>now())::int busy,
      (select count(*) from rooms r where r.status='Active' and not exists(select 1 from room_maintenance m where m.room_id=r.id and m.start_at<=now() and m.end_at>now()) and not exists(select 1 from bookings b where b.room_id=r.id and b.status in('Pending','Confirmed','Checked In') and b.check_in<=now() and b.check_out>now()))::int free`)]);
  const dd = dep.map(b => ({ ...b, today: t0 }));
  const tiles = [['Available now', st.free, `of ${st.total} rooms`, 'success', 'fa-door-open'], ['Occupied / reserved', st.busy, 'right now', 'primary', 'fa-bed'], ['Arrivals today', arr.length, 'to check in', 'warning', 'fa-right-to-bracket'], ['Departures today', dd.length, 'to check out', 'secondary', 'fa-right-from-bracket'], ['In-house guests', inh.length, 'checked in', 'info', 'fa-users']];
  return (<><Title>Calendar</Title>
    <div className="row g-3 mb-3">{tiles.map(([l, n, s, c, i]) => <div key={l} className="col-6 col-lg"><div className="card card-body stat"><div className={`ic bg-${c} bg-opacity-10 text-${c}`}><i className={'fa-solid ' + i} /></div><div><h3>{n}</h3><small>{l}<br />{s}</small></div></div></div>)}</div>
    <details className="mb-3"><summary className="btn btn-sm btn-outline-secondary mb-2">Today at a glance (arrivals, departures, in-house)</summary>
      <div className="row g-3"><List title="Arrivals today" icon="fa-right-to-bracket" tone="warning" rows={arr} empty="No arrivals today" /><List title="Departures / overdue" icon="fa-right-from-bracket" tone="secondary" rows={dd} empty="No departures today" showOut /><List title="In-house now" icon="fa-bed" tone="info" rows={inh} empty="No guests checked in" showOut /></div></details>
    <Calendar rooms={rooms} statuses={STATUSES} canCreate={can(u, 'bookings.create')} canEdit={can(u, 'bookings.edit')} off={OFF} today={todayStr()} /></>);
}
