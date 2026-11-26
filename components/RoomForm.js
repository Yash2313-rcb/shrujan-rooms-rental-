import { saveRoom } from '@/app/actions'; import { q } from '@/lib/db';
export default async function RoomForm({ r = {} }) {
  const types = (await q('select distinct room_type from rooms order by 1')).map(t => t.room_type);
  const F = (n, l, cls = 'col-md-3', p = {}) => <div className={cls}><label className="form-label">{l}</label><input name={n} className="form-control" defaultValue={r[n] ?? p.def ?? ''} {...p} /></div>;
  return (<form action={saveRoom} className="card card-body"><input type="hidden" name="id" value={r.id || ''} /><div className="row g-3">
    {F('room_number', 'Room Number *', 'col-md-3', { required: true })}{F('name', 'Room Name *', 'col-md-5', { required: true })}
    <div className="col-md-4"><label className="form-label">Status</label><select name="status" className="form-select" defaultValue={r.status || 'Active'}><option>Active</option><option>Maintenance</option><option>Inactive</option></select></div>
    {F('building', 'Building / Location', 'col-md-4')}{F('floor', 'Floor', 'col-md-2')}{F('room_type', 'Room Type', 'col-md-3', { def: 'Standard', list: 'rt' })}<datalist id="rt">{['Standard', 'Deluxe', 'Suite', 'Family', 'Dormitory', ...types].map(t => <option key={t} value={t} />)}</datalist>
    <div className="col-md-3"><label className="form-label">AC / Non-AC</label><select name="ac_type" className="form-select" defaultValue={r.ac_type || 'AC'}><option>AC</option><option>Non-AC</option></select></div>
    {F('max_occupancy', 'Max Occupancy', 'col-md-3', { type: 'number', min: 1, def: 2 })}{F('beds', 'Beds', 'col-md-3', { type: 'number', min: 1, def: 1 })}{F('facilities', 'Facilities', 'col-md-6', { placeholder: 'WiFi, TV, Geyser' })}
    <div className="col-12"><label className="form-label">Description</label><textarea name="description" rows="2" className="form-control" defaultValue={r.description || ''} /></div>
    {F('image_url', 'Room Image URL (https://…)', 'col-md-8', { type: 'url' })}
    <div className="col-12"><button className="btn btn-primary">Save Room</button> <a href="/rooms" className="btn btn-light">Cancel</a></div></div></form>);
}
