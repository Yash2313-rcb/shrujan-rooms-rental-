'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

const PAY_MODES = ['Cash', 'UPI', 'Bank transfer', 'Cheque', 'Card', 'Other'];
const DIET = ['Vegetarian', 'Non-vegetarian', 'Eggetarian', 'Vegan', 'Jain', 'Other'];
const inr = n => '₹' + (Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const dayDiff = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
const fmtDate = d => d ? new Date(d + 'T00:00:00Z').toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—';
const fmtTime = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`; };

/* Small layout helpers */
const Section = ({ n, title, hint, cls = 'col-12', children }) => (
  <div className={cls}><div className="card bf-section h-100">
    <div className="bf-head"><span className="bf-num">{n}</span><div><div className="bf-title">{title}</div>{hint && <div className="bf-hint">{hint}</div>}</div></div>
    <div className="card-body pt-2"><div className="row g-3">{children}</div></div>
  </div></div>
);
const Field = ({ label, req, hint, cls = 'col-md-6', children }) => (
  <div className={cls}><label className="form-label bf-label">{label}{req && <span className="text-danger"> *</span>}</label>{children}{hint && <div className="form-text">{hint}</div>}</div>
);

/* rooms: rooms you can pick. New booking: tick ONE OR MORE rooms (f.room_ids). Edit: this booking's room (f.room_id) + optional extra rooms (f.add_room_ids). */
export default function BookingForm({ rooms, init, id, statuses, addRooms = [], inGroup = false }) {
  const r = useRouter();
  const [f, setF] = useState(init); const [av, setAv] = useState(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const set = e => setF(p => ({ ...p, [e.target.name]: e.target.value }));
  const pick = (key, rid) => setF(p => ({ ...p, [key]: p[key].includes(rid) ? p[key].filter(x => x !== rid) : [...p[key], rid] }));
  const chosen = id ? [f.room_id && +f.room_id, ...f.add_room_ids].filter(Boolean) : f.room_ids;
  const chosenRooms = [...rooms, ...addRooms].filter(x => chosen.includes(x.id));
  const capacity = chosenRooms.reduce((n, x) => n + x.max_occupancy, 0);
  const nights = f.check_in_date && f.check_out_date ? dayDiff(f.check_in_date, f.check_out_date) : 0;
  const total = Number(f.total_amount) || 0, got = Number(f.payment_amount) || 0, balance = Math.max(0, total - got);
  const overCap = chosen.length > 0 && Number(f.guests_count) > capacity;
  const badDates = f.check_in_date && f.check_out_date && (nights < 0 || (nights === 0 && f.check_out_time <= f.check_in_time));

  useEffect(() => {
    if (!chosen.length || !f.check_in_date || !f.check_out_date) { setAv(null); return; }
    let live = true; const p = new URLSearchParams({ room_ids: chosen.join(','), check_in: f.check_in_date + ' ' + f.check_in_time, check_out: f.check_out_date + ' ' + f.check_out_time, exclude: id || 0 });
    const t = setTimeout(() => fetch('/api/availability?' + p).then(x => x.json()).then(j => live && setAv(j)).catch(() => {}), 300); return () => { live = false; clearTimeout(t); };
  }, [chosen.join(','), f.check_in_date, f.check_in_time, f.check_out_date, f.check_out_time]);

  /* typing the total / amount received keeps "Payment status" in step (you can still change it by hand) */
  function money(e) {
    const { name, value } = e.target; const n = { ...f, [name]: value }; const t = Number(n.total_amount) || 0, g = Number(n.payment_amount) || 0;
    if (t > 0) n.payment_status = g <= 0 ? 'Not received' : g >= t ? 'Received' : 'Partially received';
    setF(n);
  }
  async function submit(e) {
    e.preventDefault(); if (busy) return; setBusy(true); setErr('');
    try {
      const j = await (await fetch('/api/bookings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...f, id }) })).json();
      if (j.ok) { r.push('/bookings/' + j.id + '?msg=' + encodeURIComponent('Booking saved. You can now download or print the invoice.')); return; }   // stay disabled while the next page opens (prevents double-saving)
      setErr(j.msg); window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch { setErr('Network problem. Please check your connection and try again.'); window.scrollTo({ top: 0, behavior: 'smooth' }); }
    setBusy(false);
  }

  const roomGrid = (list, field) => (
    <div className="bf-rooms">
      {list.map(x => {
        const on = f[field].includes(x.id), bad = on && av?.rooms?.find(a => a.id === x.id && !a.available);
        return (
          <label key={x.id} className={'bf-room' + (on ? ' on' : '') + (bad ? ' bad' : '')}>
            <input type="checkbox" checked={on} onChange={() => pick(field, x.id)} />
            <span className="bf-room-no">{x.room_number}</span>
            <span className="bf-room-name">{x.name}</span>
            <span className="bf-room-cap"><i className="fa-solid fa-user-group" /> up to {x.max_occupancy}</span>
          </label>);
      })}
      {!list.length && <span className="text-muted small">No rooms available to add.</span>}
    </div>);

  return (
    <form onSubmit={submit}>
      {err && <div className="alert alert-danger">{err}</div>}
      <div className="row g-3 mb-3">

        <Section full n="1" title="Room" hint={id ? 'Change the room, or add more rooms to this booking.' : 'Tap one or more rooms for the same guest.'}>
          {!id ? <div className="col-12">{roomGrid(rooms, 'room_ids')}</div> : <>
            <Field label="Room" req cls="col-md-6"><select name="room_id" className="form-select" value={f.room_id} onChange={set} required>{rooms.map(x => <option key={x.id} value={x.id}>{x.room_number} – {x.name} (max {x.max_occupancy})</option>)}</select></Field>
            <div className="col-12"><label className="form-label bf-label">Add more rooms <span className="text-muted fw-normal">(optional)</span></label>{roomGrid(addRooms, 'add_room_ids')}</div></>}
        </Section>

        <Section n="2" title="Stay dates" hint="Check-out must be after check-in.">
          <Field label="Check-in date" req cls="col-6"><input name="check_in_date" type="date" className="form-control" value={f.check_in_date} onChange={set} required /></Field>
          <Field label="Check-in time" req cls="col-6"><input name="check_in_time" type="time" className="form-control" value={f.check_in_time} onChange={set} required /></Field>
          <Field label="Check-out date" req cls="col-6"><input name="check_out_date" type="date" className="form-control" value={f.check_out_date} min={f.check_in_date || undefined} onChange={set} required /></Field>
          <Field label="Check-out time" req cls="col-6"><input name="check_out_time" type="time" className="form-control" value={f.check_out_time} onChange={set} required /></Field>
          <div className="col-12">
            {badDates && <div className="alert alert-warning py-2 mb-2">Check-out must be after check-in.</div>}
            {av && !badDates && <div className={'alert py-2 mb-0 alert-' + (av.available ? 'success' : 'danger')}><i className={'fa-solid me-2 ' + (av.available ? 'fa-circle-check' : 'fa-circle-xmark')} />{av.available ? 'Available — ' : 'Not available — '}{av.msg}</div>}
            {!av && nights > 0 && <div className="text-muted small">{nights} night{nights > 1 ? 's' : ''}</div>}
          </div>
        </Section>

        <Section n="3" title="Guest details">
          <Field label="Guest full name" req cls="col-md-6"><input name="guest_name" className="form-control" value={f.guest_name} onChange={set} required placeholder="As on the invoice" /></Field>
          <Field label="No. of guests" req cls="col-md-6" hint={chosen.length ? `Capacity: ${capacity}` : 'Select a room first'}><input name="guests_count" type="number" min="1" className={'form-control' + (overCap ? ' is-invalid' : '')} value={f.guests_count} onChange={set} required />{overCap && <div className="invalid-feedback">More than the room capacity ({capacity}).</div>}</Field>
          <Field label="Mobile" cls="col-md-6" hint="Optional"><input name="guest_mobile" type="tel" className="form-control" value={f.guest_mobile ?? ''} onChange={set} placeholder="e.g. 98765 43210" /></Field>
          <Field label="Email" cls="col-md-6" hint="Optional"><input name="guest_email" type="email" className="form-control" value={f.guest_email ?? ''} onChange={set} /></Field>
          <Field label="Organisation / Department" cls="col-md-6"><input name="organisation" className="form-control" value={f.organisation ?? ''} onChange={set} /></Field>
          <Field label="Reference name" cls="col-md-6" hint="Who referred this guest"><input name="reference_name" className="form-control" value={f.reference_name ?? ''} onChange={set} /></Field>
          <Field label="Purpose of visit" cls="col-12"><input name="purpose" className="form-control" value={f.purpose ?? ''} onChange={set} /></Field>
        </Section>

        <Section n="4" title="Food & health needs" hint="Optional — shown to kitchen / housekeeping.">
          <Field label="Food preference" cls="col-12"><select name="dietary_preference" className="form-select" value={f.dietary_preference ?? ''} onChange={set}><option value="">No preference</option>{DIET.map(d => <option key={d}>{d}</option>)}</select></Field>
          <Field label="Food allergies" cls="col-md-6"><textarea name="food_allergies" rows="3" className="form-control" placeholder="e.g. peanuts, lactose" value={f.food_allergies ?? ''} onChange={set} /></Field>
          <Field label="Health / medical needs" cls="col-md-6"><textarea name="health_notes" rows="3" className="form-control" placeholder="e.g. diabetic, ground-floor room" value={f.health_notes ?? ''} onChange={set} /></Field>
        </Section>

        <Section n="5" title="Payment" hint="Used for the invoice. Only a record — no online payment.">
          <div className="col-12">
            <div className="btn-group w-100 bf-seg" role="group">
              <button type="button" className={'btn ' + (f.is_payable ? 'btn-primary' : 'btn-outline-secondary')} onClick={() => setF({ ...f, is_payable: true })}>Payable</button>
              <button type="button" className={'btn ' + (!f.is_payable ? 'btn-primary' : 'btn-outline-secondary')} onClick={() => setF({ ...f, is_payable: false })}>Free / complimentary</button>
            </div>
          </div>
          {f.is_payable ? <>
            <Field label={chosen.length > 1 ? 'Total amount (₹), all rooms' : 'Total amount (₹)'} cls="col-md-6"><input name="total_amount" type="number" min="0" step="0.01" className="form-control" value={f.total_amount ?? ''} onChange={money} placeholder="0.00" /></Field>
            <Field label="Amount received (₹)" cls="col-md-6"><input name="payment_amount" type="number" min="0" step="0.01" className={'form-control' + (total > 0 && got > total ? ' is-invalid' : '')} value={f.payment_amount ?? ''} onChange={money} placeholder="0.00" />{total > 0 && got > total && <div className="invalid-feedback">More than the total.</div>}</Field>
            <Field label="Payment status" cls="col-md-6"><select name="payment_status" className="form-select" value={f.payment_status ?? 'Not received'} onChange={set}><option>Not received</option><option>Partially received</option><option>Received</option></select></Field>
            <Field label="Payment mode" cls="col-md-6"><select name="payment_mode" className="form-select" value={f.payment_mode ?? ''} onChange={set}><option value="">—</option>{PAY_MODES.map(m => <option key={m}>{m}</option>)}</select></Field></>
            : <div className="col-12"><div className="text-muted small">No payment is expected. The invoice will show "Complimentary".</div></div>}
        </Section>

        <Section full n="6" title="Booking status & notes">
          <Field label="Booking status" cls="col-md-4"><select name="status" className="form-select" value={f.status} onChange={set}>{statuses.map(s => <option key={s}>{s}</option>)}</select></Field>
          <Field label="Special instructions" cls="col-md-4" hint="Visible to staff on the booking"><textarea name="special_instructions" rows="2" className="form-control" value={f.special_instructions ?? ''} onChange={set} /></Field>
          <Field label="Internal remarks" cls="col-md-4" hint="Not printed on the invoice"><textarea name="internal_remarks" rows="2" className="form-control" value={f.internal_remarks ?? ''} onChange={set} /></Field>
          {!!id && inGroup && <div className="col-12"><div className="form-check"><input id="aa" type="checkbox" className="form-check-input" checked={f.apply_all !== false} onChange={e => setF({ ...f, apply_all: e.target.checked })} /><label htmlFor="aa" className="form-check-label">This booking has several rooms — apply guest, reference &amp; payment changes to <strong>all its rooms</strong></label></div></div>}
        </Section>
      </div>

      {/* Summary + Save bar (sticks to the bottom of the screen) */}
      <div className="bf-bar card">
        <div className="card-body d-flex flex-wrap align-items-center gap-3">
          <div className="bf-chip"><span>Rooms</span><strong>{chosenRooms.length ? chosenRooms.map(x => x.room_number).join(', ') : '—'}</strong></div>
          <div className="bf-chip"><span>Stay</span><strong>{nights > 0 ? nights + ' night' + (nights > 1 ? 's' : '') : '—'}</strong></div>
          <div className="bf-chip"><span>Guests</span><strong className={overCap ? 'text-danger' : ''}>{f.guests_count || 0} / {capacity || '—'}</strong></div>
          {f.is_payable ? <>
            <div className="bf-chip"><span>Total</span><strong>{total ? inr(total) : '—'}</strong></div>
            <div className="bf-chip"><span>Received</span><strong>{inr(got)}</strong></div>
            <div className="bf-chip"><span>Balance</span><strong className={balance > 0 ? 'text-danger' : 'text-success'}>{total ? inr(balance) : '—'}</strong></div></>
            : <div className="bf-chip"><span>Payment</span><strong>Complimentary</strong></div>}
          {av && <span className={'badge bg-' + (av.available ? 'success' : 'danger')}>{av.available ? 'Available' : 'Not available'}</span>}
          <div className="ms-auto d-flex gap-2"><a className="btn btn-light" href="/bookings">Cancel</a><button className="btn btn-primary px-4" disabled={busy}>{busy ? 'Saving…' : 'Save Booking'}</button></div>
        </div>
      </div>
    </form>);
}
