'use client';
import { useState, useEffect } from 'react'; import { useRouter } from 'next/navigation';
const PAY_MODES = ['Cash', 'UPI', 'Bank transfer', 'Cheque', 'Card', 'Other'];
const DIET = ['Vegetarian', 'Non-vegetarian', 'Eggetarian', 'Vegan', 'Jain', 'Other'];
export default function BookingForm({ rooms, init, id, statuses }) {
  const r = useRouter(); const [f, setF] = useState(init); const [av, setAv] = useState(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = e => setF({ ...f, [e.target.name]: e.target.value });
  useEffect(() => {
    if (!f.room_id || !f.check_in_date || !f.check_out_date) { setAv(null); return; }
    const p = new URLSearchParams({ room_id: f.room_id, check_in: f.check_in_date + ' ' + f.check_in_time, check_out: f.check_out_date + ' ' + f.check_out_time, exclude: id || 0 });
    const t = setTimeout(() => fetch('/api/availability?' + p).then(x => x.json()).then(setAv).catch(() => {}), 250); return () => clearTimeout(t);
  }, [f.room_id, f.check_in_date, f.check_in_time, f.check_out_date, f.check_out_time]);
  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr('');
    const j = await (await fetch('/api/bookings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...f, id }) })).json();
    if (j.ok) { r.push('/bookings/' + j.id); r.refresh(); } else { setErr(j.msg); setBusy(false); window.scrollTo(0, 0); }
  }
  const I = (name, label, type = 'text', cls = 'col-md-3', extra = {}) => (<div className={cls}><label className="form-label">{label}</label><input name={name} type={type} className="form-control" value={f[name] ?? ''} onChange={set} {...extra} /></div>);
  return (<form onSubmit={submit} className="card card-body">{err && <div className="alert alert-danger">{err}</div>}<div className="row g-3">
    <div className="col-md-4"><label className="form-label">Room *</label><select name="room_id" className="form-select" value={f.room_id} onChange={set} required><option value="">Select room</option>{rooms.map(x => <option key={x.id} value={x.id}>{x.room_number} – {x.name} (max {x.max_occupancy})</option>)}</select></div>
    {I('check_in_date', 'Check-in date *', 'date', 'col-md-2', { required: true })}{I('check_in_time', 'Check-in time *', 'time', 'col-md-2', { required: true })}{I('check_out_date', 'Check-out date *', 'date', 'col-md-2', { required: true })}{I('check_out_time', 'Check-out time *', 'time', 'col-md-2', { required: true })}
    <div className="col-12 small">{av && <><span className={'badge bg-' + (av.available ? 'success' : 'danger')}>{av.available ? 'Available' : 'Not available'}</span> {av.msg}</>}</div>
    {I('guest_name', 'Guest Full Name *', 'text', 'col-md-4', { required: true })}{I('guest_mobile', 'Mobile *', 'text', 'col-md-3', { required: true })}{I('guest_email', 'Email (optional)', 'email')}{I('guests_count', 'No. of Guests *', 'number', 'col-md-2', { min: 1, required: true })}
    {I('organisation', 'Organisation / Department', 'text', 'col-md-4')}{I('purpose', 'Purpose of Visit', 'text', 'col-md-5')}
    <div className="col-md-3"><label className="form-label">Booking Status</label><select name="status" className="form-select" value={f.status} onChange={set}>{statuses.map(s => <option key={s}>{s}</option>)}</select></div>
    <div className="col-md-6"><label className="form-label">Special Instructions</label><textarea name="special_instructions" rows="2" className="form-control" value={f.special_instructions ?? ''} onChange={set} /></div>
    <div className="col-md-6"><label className="form-label">Internal Remarks</label><textarea name="internal_remarks" rows="2" className="form-control" value={f.internal_remarks ?? ''} onChange={set} /></div>
    <div className="col-12"><hr className="my-1" /><h6 className="mb-0">Food &amp; health needs (for kitchen / housekeeping)</h6></div>
    <div className="col-md-4"><label className="form-label">Food preference</label><select name="dietary_preference" className="form-select" value={f.dietary_preference ?? ''} onChange={set}><option value="">No preference</option>{DIET.map(d => <option key={d}>{d}</option>)}</select></div>
    <div className="col-md-4"><label className="form-label">Food allergies</label><textarea name="food_allergies" rows="2" className="form-control" placeholder="e.g. peanuts, lactose" value={f.food_allergies ?? ''} onChange={set} /></div>
    <div className="col-md-4"><label className="form-label">Health issues / medical needs</label><textarea name="health_notes" rows="2" className="form-control" placeholder="e.g. diabetic, needs ground-floor room" value={f.health_notes ?? ''} onChange={set} /></div>
    <div className="col-12"><hr className="my-1" /><h6 className="mb-0">Payment</h6></div>
    <div className="col-md-4"><label className="form-label">Payment received?</label><select name="payment_status" className="form-select" value={f.payment_status ?? 'Not received'} onChange={set}><option>Not received</option><option>Partially received</option><option>Received</option></select></div>
    <div className="col-md-4"><label className="form-label">Amount received (₹)</label><input name="payment_amount" type="number" min="0" step="0.01" className="form-control" value={f.payment_amount ?? ''} onChange={set} /></div>
    <div className="col-md-4"><label className="form-label">Payment mode</label><select name="payment_mode" className="form-select" value={f.payment_mode ?? ''} onChange={set}><option value="">—</option>{PAY_MODES.map(m => <option key={m}>{m}</option>)}</select></div>
    <div className="col-12"><button className="btn btn-primary" disabled={busy}>Save Booking</button> <a className="btn btn-light" href="/bookings">Cancel</a></div></div></form>);
}
