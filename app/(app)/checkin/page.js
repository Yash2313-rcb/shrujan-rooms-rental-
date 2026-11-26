import { requirePerm } from '@/lib/auth'; import { q } from '@/lib/db'; import { TZ, fdt } from '@/lib/time'; import { Badge, PayBadge, Title } from '@/components/ui'; import StatusBtn from '@/components/StatusBtn';
export default async function CheckIn() {
  await requirePerm('checkin.manage');
  const pArr = q(`select b.*,r.room_number from bookings b join rooms r on r.id=b.room_id where b.status in('Pending','Confirmed') and b.check_in<(((now() at time zone $1)::date+1)::timestamp at time zone $1) and b.check_out>now() order by b.check_in`, [TZ]);
  const pDep = q(`select b.*,r.room_number from bookings b join rooms r on r.id=b.room_id where b.status='Checked In' order by b.check_out`);
  const [arr, dep] = await Promise.all([pArr, pDep]);
  const T = (rows, to, label, cls) => <div className="table-responsive"><table className="table mb-0"><thead><tr><th>Room</th><th>Guest</th><th>Contact</th><th>Expected</th><th>Status</th><th /></tr></thead><tbody>
    {rows.map(b => <tr key={b.id}><td>{b.room_number}</td><td>{b.guest_name}<br /><small className="text-muted">{b.organisation} · {b.guests_count} guest(s)</small>{b.group_id && <div className="small"><span className="badge bg-info text-dark">Multi-room booking</span></div>}{b.reference_name && <div className="small text-muted">Ref: {b.reference_name}</div>}{b.dietary_preference && <div className="small">🍽 {b.dietary_preference}</div>}{b.food_allergies && <div className="small text-danger">⚠ Allergy: {b.food_allergies}</div>}{b.health_notes && <div className="small text-danger">⚠ Health: {b.health_notes}</div>}</td><td>{b.guest_mobile || '—'}</td><td className="small">{fdt(to === 'Checked In' ? b.check_in : b.check_out)}{b.actual_check_in && to === 'Checked Out' && <><br />In: {fdt(b.actual_check_in)}</>}</td><td><Badge s={b.status} /> <PayBadge s={b.payment_status} payable={b.is_payable} /></td>
      <td>{b.status === 'Pending' ? <StatusBtn id={b.id} to="Confirmed" label="Confirm first" cls="outline-primary" /> : <StatusBtn id={b.id} to={to} label={label} cls={cls} />}</td></tr>)}
    {!rows.length && <tr><td colSpan="6" className="text-center text-muted">Nothing pending</td></tr>}</tbody></table></div>;
  return (<><Title>Check-in / Check-out</Title><div className="card mb-3"><div className="card-header">Expected arrivals (today &amp; overdue)</div>{T(arr, 'Checked In', 'Confirm Check-in', 'success')}</div>
    <div className="card"><div className="card-header">Currently checked in / expected departures</div>{T(dep, 'Checked Out', 'Confirm Check-out', 'dark')}</div></>);
}
