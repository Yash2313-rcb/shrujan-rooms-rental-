'use client';
import { useState, useEffect } from 'react'; import { useRouter } from 'next/navigation';
const PAY_MODES = ['Cash', 'UPI', 'Bank transfer', 'Cheque', 'Card', 'Other'];
const DIET = ['Vegetarian', 'Non-vegetarian', 'Eggetarian', 'Vegan', 'Jain', 'Other'];
/* rooms: rooms you can pick. New booking: tick ONE OR MORE rooms (f.room_ids). Edit: this booking's room (f.room_id) + optional extra rooms to add (f.add_room_ids). */
export default function BookingForm({ rooms, init, id, statuses, addRooms = [], inGroup = false }) {
  const r = useRouter(); const [f, setF] = useState(init); const [av, setAv] = useState(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = e => setF({ ...f, [e.target.name]: e.target.value });
  const pick = (key, rid) => setF(p => ({ ...p, [key]: p[key].includes(rid) ? p[key].filter(x => x !== rid) : [...p[key], rid] }));
  const chosen = id ? [f.room_id && +f.room_id, ...f.add_room_ids].filter(Boolean) : f.room_ids;
  const capacity = [...rooms, ...addRooms].filter(x => chosen.includes(x.id)).reduce((n, x) => n + x.max_occupancy, 0);
  useEffect(() => {
    if (!chosen.length || !f.check_in_date || !f.check_out_date) { setAv(null); return; }
    let live = true; const p = new URLSearchParams({ room_ids: chosen.join(','), check_in: f.check_in_date + ' ' + f.check_in_time, check_out: f.check_out_date + ' ' + f.check_out_time, exclude: id || 0 });
    const t = setTimeout(() => fetch('/api/availability?' + p).then(x => x.json()).then(j => live && setAv(j)).catch(() => {}), 300); return () => { live = false; clearTimeout(t); };
  }, [chosen.join(','), f.check_in_date, f.check_in_time, f.check_out_date, f.check_out_time]);
  async function submit(e) {
    e.preventDefault(); if (busy) return; setBusy(true); setErr('');
    try {
      const j = await (await fetch('/api/bookings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...f, id }) })).json();
      if (j.ok) { r.push('/bookings/' + j.id); return; }   // stay disabled while the next page opens (prevents double-saving)
      setErr(j.msg); window.scrollTo(0, 0);
    } catch { setErr('Network problem. Please check your connection and try again.'); window.scrollTo(0, 0); }
    setBusy(false);
  }
  const I = (name, label, type = 'text', cls = 'col-md-3', extra = {}) => (<div className={cls}><label className="form-label">{label}</label><input name={name} type={type} className="form-control" value={f[name] ?? ''} onChange={set} {...extra} /></div>);
  const roomGrid = (list, field) => (<div className="d-flex flex-wrap gap-2">{list.map(x => { const on = f[field].includes(x.id), bad = av?.rooms?.find(a => a.id === x.id && !a.available);
    return (<label key={x.id} className={'btn btn-sm text-start ' + (on ? (bad ? 'btn-danger' : 'btn-primary') : 'btn-outline-secondary')} style={{ minWidth: 150 }}><input type="checkbox" className="form-check-input me-2" checked={on} onChange={() => pick(field, x.id)} /><strong>{x.room_number}</strong> <small>{x.name} · max {x.max_occupancy}</small></label>); })}{!list.length && <span className="text-muted small">No rooms available to add.</span>}</div>);
  return (<form onSubmit={submit} className="card card-body">{err && <div className="alert alert-danger">{err}</div>}<div className="row g-3">
    {!id ? <div className="col-12"><label className="form-label">Rooms * <span className="text-muted small">(tick one or more rooms for the same guest)</span></label>{roomGrid(rooms, 'room_ids')}</div>
      : <><div className="col-md-4"><label className="form-label">Room *</label><select name="room_id" className="form-select" value={f.room_id} onChange={set} required>{rooms.map(x => <option key={x.id} value={x.id}>{x.room_number} – {x.name} (max {x.max_occupancy})</option>)}</select></div>
        <div className="col-12"><label className="form-label">Add more rooms to this booking <span className="text-muted small">(optional)</span></label>{roomGrid(addRooms, 'add_room_ids')}</div></>}
    {I('check_in_date', 'Check-in date *', 'date', 'col-md-3', { required: true })}{I('check_in_time', 'Check-in time *', 'time', 'col-md-3', { required: true })}{I('check_out_date', 'Check-out date *', 'date', 'col-md-3', { required: true })}{I('check_out_time', 'Check-out time *', 'time', 'col-md-3', { required: true })}
    <div className="col-12 small">{av && <><span className={'badge bg-' + (av.available ? 'success' : 'danger')}>{av.available ? 'Available' : 'Not available'}</span> {av.msg}</>}{chosen.length > 1 && <span className="ms-2 text-muted">{chosen.length} rooms selected · total capacity {capacity} guests</span>}</div>
    {I('guest_name', 'Guest Full Name *', 'text', 'col-md-4', { required: true })}{I('guest_mobile', 'Mobile (optional)', 'tel', 'col-md-3', { placeholder: 'Leave empty if not available' })}{I('guest_email', 'Email (optional)', 'email')}{I('guests_count', chosen.length > 1 ? 'Total guests *' : 'No. of Guests *', 'number', 'col-md-2', { min: 1, required: true })}
    {I('reference_name', 'Reference name', 'text', 'col-md-4', { placeholder: 'Who referred / recommended this guest' })}{I('organisation', 'Organisation / Department', 'text', 'col-md-4')}{I('purpose', 'Purpose of Visit', 'text', 'col-md-4')}
    <div className="col-md-3"><label className="form-label">Booking Status</label><select name="status" className="form-select" value={f.status} onChange={set}>{statuses.map(s => <option key={s}>{s}</option>)}</select></div>
    <div className="col-md-4"><label className="form-label">Special Instructions</label><textarea name="special_instructions" rows="2" className="form-control" value={f.special_instructions ?? ''} onChange={set} /></div>
    <div className="col-md-5"><label className="form-label">Internal Remarks</label><textarea name="internal_remarks" rows="2" className="form-control" value={f.internal_remarks ?? ''} onChange={set} /></div>
    <div className="col-12"><hr className="my-1" /><h6 className="mb-0">Food &amp; health needs (for kitchen / housekeeping)</h6></div>
    <div className="col-md-4"><label className="form-label">Food preference</label><select name="dietary_preference" className="form-select" value={f.dietary_preference ?? ''} onChange={set}><option value="">No preference</option>{DIET.map(d => <option key={d}>{d}</option>)}</select></div>
    <div className="col-md-4"><label className="form-label">Food allergies</label><textarea name="food_allergies" rows="2" className="form-control" placeholder="e.g. peanuts, lactose" value={f.food_allergies ?? ''} onChange={set} /></div>
    <div className="col-md-4"><label className="form-label">Health issues / medical needs</label><textarea name="health_notes" rows="2" className="form-control" placeholder="e.g. diabetic, needs ground-floor room" value={f.health_notes ?? ''} onChange={set} /></div>
    <div className="col-12"><hr className="my-1" /><h6 className="mb-0">Payment</h6></div>
    <div className="col-md-4"><label className="form-label">Is this booking payable?</label><select className="form-select" value={f.is_payable ? 'yes' : 'no'} onChange={e => setF({ ...f, is_payable: e.target.value === 'yes' })}><option value="yes">Payable</option><option value="no">Not payable (free / complimentary)</option></select></div>
    {f.is_payable ? <>
      <div className="col-md-3"><label className="form-label">Payment received?</label><select name="payment_status" className="form-select" value={f.payment_status ?? 'Not received'} onChange={set}><option>Not received</option><option>Partially received</option><option>Received</option></select></div>
      <div className="col-md-3"><label className="form-label">Amount received (₹){chosen.length > 1 && <small className="text-muted"> · total, all rooms</small>}</label><input name="payment_amount" type="number" min="0" step="0.01" className="form-control" value={f.payment_amount ?? ''} onChange={set} /></div>
      <div className="col-md-2"><label className="form-label">Payment mode</label><select name="payment_mode" className="form-select" value={f.payment_mode ?? ''} onChange={set}><option value="">—</option>{PAY_MODES.map(m => <option key={m}>{m}</option>)}</select></div></>
      : <div className="col-md-8 d-flex align-items-end"><div className="text-muted small">No payment is expected for this booking, so payment details are not recorded.</div></div>}
    {id && inGroup && <div className="col-12"><div className="form-check"><input id="aa" type="checkbox" className="form-check-input" checked={f.apply_all !== false} onChange={e => setF({ ...f, apply_all: e.target.checked })} /><label htmlFor="aa" className="form-check-label">This booking has several rooms — apply guest, reference &amp; payment changes to <strong>all its rooms</strong></label></div></div>}
    <div className="col-12"><button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save Booking'}</button> <a className="btn btn-light" href="/bookings">Cancel</a></div></div></form>);
}
