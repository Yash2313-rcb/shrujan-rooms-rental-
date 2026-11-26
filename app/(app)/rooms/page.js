import { requirePerm } from '@/lib/auth'; import { can } from '@/lib/perms'; import { q } from '@/lib/db'; import { Badge, Flash, Title } from '@/components/ui'; import Link from 'next/link';
export default async function Rooms({ searchParams: sp }) {
  const u = await requirePerm('rooms.view'); const w = ['true'], p = [];
  if (sp.s) { p.push(`%${sp.s}%`); w.push(`(r.room_number ilike $1 or r.name ilike $1 or r.building ilike $1)`); }
  if (sp.type) { p.push(sp.type); w.push(`r.room_type=$${p.length}`); }
  const busy = `exists(select 1 from bookings b where b.room_id=r.id and b.status in('Pending','Confirmed','Checked In') and b.check_in<=now() and b.check_out>now())`;
  if (sp.avail === 'available') w.push(`r.status='Active' and not ${busy}`); else if (sp.avail === 'busy') w.push(busy); else if (['Maintenance', 'Inactive'].includes(sp.avail)) { p.push(sp.avail); w.push(`r.status=$${p.length}`); }
  const [rooms, types] = await Promise.all([q(`select r.*,${busy} busy from rooms r where ${w.join(' and ')} order by r.room_number`, p), q('select distinct room_type from rooms order by 1')]);
  return (<><Title right={can(u, 'rooms.manage') && <Link className="btn btn-success" href="/rooms/new"><i className="fa-solid fa-plus" /> Add Room</Link>}>Room Management</Title><Flash sp={sp} />
    <form className="row g-2 mb-3"><div className="col-md-4"><input name="s" className="form-control" placeholder="Search room, name, building" defaultValue={sp.s} /></div>
      <div className="col-md-2"><select name="type" className="form-select" defaultValue={sp.type || ''}><option value="">All types</option>{types.map(t => <option key={t.room_type}>{t.room_type}</option>)}</select></div>
      <div className="col-md-3"><select name="avail" className="form-select" defaultValue={sp.avail || ''}><option value="">Any availability</option><option value="available">Available now</option><option value="busy">Booked now</option><option>Maintenance</option><option>Inactive</option></select></div><div className="col-md-3"><button className="btn btn-primary">Filter</button></div></form>
    <div className="row g-3">{rooms.map(r => <div key={r.id} className="col-md-6 col-xl-3"><div className="card h-100">
      {r.image_url ? <img className="room-img" src={r.image_url} alt="" /> : <div className="room-img d-flex align-items-center justify-content-center text-muted fs-1"><i className="fa-solid fa-bed" /></div>}
      <div className="card-body"><div className="d-flex justify-content-between"><h6>Room {r.room_number}</h6><Badge s={r.status} /></div><div className="text-muted small">{r.name}<br />{r.building} · Floor {r.floor} · {r.room_type}<br />{r.max_occupancy} guests · {r.beds} beds · {r.ac_type}</div>
        {r.status === 'Active' && <div className="mt-2"><span className={'badge bg-' + (r.busy ? 'danger' : 'success')}>{r.busy ? 'Booked now' : 'Available now'}</span></div>}</div>
      <div className="card-footer bg-white border-0 pb-3"><Link className="btn btn-sm btn-outline-secondary" href={'/rooms/' + r.id}>Details</Link>{can(u, 'rooms.manage') && <> <Link className="btn btn-sm btn-outline-primary" href={`/rooms/${r.id}/edit`}>Edit</Link></>}</div></div></div>)}
      {!rooms.length && <p className="text-muted">No rooms found.</p>}</div></>);
}
