'use client';
import { useState, useMemo, useEffect } from 'react';
import FullCalendar from '@fullcalendar/react'; import dayGrid from '@fullcalendar/daygrid'; import timeGrid from '@fullcalendar/timegrid'; import listPlugin from '@fullcalendar/list'; import interaction from '@fullcalendar/interaction';
import { useRouter } from 'next/navigation';
import RoomChart, { COLORS } from './RoomChart';

const VIEWS = [['chart', 'Room chart', 'fa-table-cells'], ['dayGridMonth', 'Month', 'fa-calendar'], ['timeGridWeek', 'Week', 'fa-calendar-week'], ['timeGridDay', 'Day', 'fa-calendar-day'], ['listMonth', 'Agenda', 'fa-list']];
const inr = n => '₹' + (Number(n) || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const PAY = { 'Not received': 'danger', 'Partially received': 'warning text-dark', Received: 'success' };

/* Full details of one booking, opened by clicking a bar / event */
function Details({ b, onClose, canEdit }) {
  useEffect(() => { const k = e => e.key === 'Escape' && onClose(); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, []);
  const total = Number(b.total) || 0, got = Number(b.received) || 0, closed = ['Checked Out', 'Cancelled'].includes(b.status);
  const Row = ({ k, v }) => v ? <div className="cal-dr"><span>{k}</span><strong>{v}</strong></div> : null;
  return (<div className="cal-modal" onClick={onClose}><div className="card cal-dlg" onClick={e => e.stopPropagation()}>
    <div className="card-header d-flex align-items-center gap-2" style={{ borderTop: `5px solid ${COLORS[b.status]}` }}>
      <span>{b.code} · {b.rooms.length > 1 ? 'Rooms ' + b.rooms.join(', ') : 'Room ' + b.room}</span><span className="badge ms-1" style={{ background: COLORS[b.status] }}>{b.status}</span><button className="btn-close ms-auto" onClick={onClose} /></div>
    <div className="card-body small">
      <div className="fs-5 fw-semibold mb-1">{b.guest}</div>
      <div className="row g-3">
        <div className="col-md-6">
          <div className="cal-h">Stay</div>
          <Row k="Check-in" v={b.inTxt} /><Row k="Check-out" v={b.outTxt} /><Row k="Nights" v={b.nights} /><Row k="Guests" v={b.guests} /><Row k="Room" v={b.roomName ? `${b.room} · ${b.roomName}` : b.room} />
          <Row k="Actual check-in" v={b.actualIn} /><Row k="Actual check-out" v={b.actualOut} /><Row k="Purpose" v={b.purpose} />
        </div>
        <div className="col-md-6">
          <div className="cal-h">Guest</div>
          <Row k="Mobile" v={b.mobile && <a href={'tel:' + b.mobile}>{b.mobile}</a>} /><Row k="Email" v={b.email} /><Row k="Organisation" v={b.org} /><Row k="Reference" v={b.reference} />
          <div className="cal-h mt-3">Payment</div>
          {b.payable ? <><Row k="Status" v={<span className={'badge bg-' + (PAY[b.payStatus] || 'secondary')}>{b.payStatus}</span>} /><Row k="Total" v={b.total != null ? inr(total) : null} /><Row k="Received" v={inr(got)} />{b.total != null && <Row k="Balance" v={<span className={total - got > 0 ? 'text-danger' : 'text-success'}>{inr(Math.max(0, total - got))}</span>} />}<Row k="Mode" v={b.payMode} /></>
            : <Row k="Payment" v="Complimentary (not payable)" />}
        </div>
      </div>
      {(b.diet || b.allergies || b.health || b.special) && <div className={'mt-3 p-2 rounded ' + (b.allergies || b.health ? 'bg-danger bg-opacity-10' : 'bg-light')}>
        <div className="cal-h">Food, health &amp; notes</div>
        <Row k="Food" v={b.diet} /><Row k="Allergies" v={b.allergies} /><Row k="Health" v={b.health} /><Row k="Instructions" v={b.special} /></div>}
      <div className="d-flex flex-wrap gap-2 mt-3">
        <a className="btn btn-primary btn-sm" href={'/bookings/' + b.id}>Open booking</a>
        {canEdit && !closed && <a className="btn btn-outline-primary btn-sm" href={`/bookings/${b.id}/edit`}>Edit</a>}
        {b.status !== 'Cancelled' && <a className="btn btn-outline-dark btn-sm" href={`/bookings/${b.id}/invoice`}><i className="fa-solid fa-file-invoice me-1" />Invoice</a>}
      </div>
    </div></div></div>);
}

export default function Calendar({ rooms, statuses, canCreate, canEdit, off, today }) {
  const r = useRouter();
  const [view, setView] = useState('chart'); const [room, setRoom] = useState(''); const [status, setStatus] = useState(''); const [text, setText] = useState(''); const [q, setQ] = useState(''); const [sel, setSel] = useState(null);
  useEffect(() => { const t = setTimeout(() => setQ(text.trim()), 350); return () => clearTimeout(t); }, [text]);
  const sources = useMemo(() => [{ url: '/api/calendar', extraParams: { room, status, q } }, { url: '/api/calendar', extraParams: { type: 'maint', room }, display: 'background', color: '#9ca3af' }], [room, status, q]);

  return (<>
    <div className="card card-body mb-3 py-2"><div className="d-flex flex-wrap gap-2 align-items-center">
      <div className="btn-group">{VIEWS.map(([v, l, i]) => <button key={v} className={'btn btn-sm ' + (view === v ? 'btn-primary' : 'btn-outline-secondary')} onClick={() => setView(v)}><i className={'fa-solid me-1 ' + i} />{l}</button>)}</div>
      <select className="form-select form-select-sm" style={{ width: 150 }} value={room} onChange={e => setRoom(e.target.value)}><option value="">All rooms</option>{rooms.map(x => <option key={x.id} value={x.id}>Room {x.room_number}</option>)}</select>
      <select className="form-select form-select-sm" style={{ width: 190 }} value={status} onChange={e => setStatus(e.target.value)}><option value="">All (except cancelled)</option>{statuses.map(s => <option key={s}>{s}</option>)}</select>
      <input className="form-control form-control-sm" style={{ width: 210 }} placeholder="Search guest, mobile, ID, reference…" value={text} onChange={e => setText(e.target.value)} />
      {(room || status || text) && <button className="btn btn-sm btn-link" onClick={() => { setRoom(''); setStatus(''); setText(''); }}>Clear</button>}
      <div className="ms-auto small d-flex flex-wrap gap-3">{statuses.filter(s => s !== 'Cancelled').map(s => <span key={s}><i className="fa-solid fa-square" style={{ color: COLORS[s] }} /> {s}</span>)}<span><i className="fa-solid fa-square" style={{ color: '#9ca3af', opacity: .5 }} /> Maintenance</span></div>
    </div></div>

    <div className="card card-body">
      {view === 'chart'
        ? <RoomChart rooms={rooms} room={room} status={status} text={q} off={off} today={today} canCreate={canCreate} onOpen={setSel} />
        : <FullCalendar key={view} plugins={[dayGrid, timeGrid, listPlugin, interaction]} initialView={view} height="auto" nowIndicator weekNumbers navLinks eventSources={sources}
            dayMaxEventRows={4} moreLinkText={n => `+${n} more`} slotMinTime="05:00:00" slotMaxTime="24:00:00" scrollTime="08:00:00" eventTimeFormat={{ hour: 'numeric', minute: '2-digit', meridiem: 'short' }}
            headerToolbar={{ left: 'prev,next today', center: 'title', right: '' }} buttonText={{ today: 'Today' }}
            eventDisplay="block" displayEventTime={view !== 'dayGridMonth'}
            eventContent={i => {
              const x = i.event.extendedProps; if (x.maint) return null; const warn = x.allergies || x.health, unpaid = x.payable && x.payStatus !== 'Received';
              return (<div className="fce"><div className="fce-t">{warn && <i className="fa-solid fa-triangle-exclamation me-1" />}<b>{x.room}</b> · {x.guest}</div>
                {view !== 'dayGridMonth' && <div className="fce-s">{x.guests} guest{x.guests > 1 ? 's' : ''} · {x.nights} night{x.nights > 1 ? 's' : ''}{unpaid ? ' · ₹ due' : ''}{x.mobile ? ' · ' + x.mobile : ''}</div>}</div>);
            }}
            eventDidMount={i => { const x = i.event.extendedProps; if (!x.maint) i.el.title = `${x.code} · ${x.status}\n${x.guest}${x.mobile ? ' (' + x.mobile + ')' : ''}\n${x.inTxt} → ${x.outTxt}\n${x.guests} guest(s)`; }}
            eventClick={i => { if (i.event.extendedProps.maint) return; i.jsEvent.preventDefault(); setSel({ id: i.event.id, ...i.event.extendedProps }); }}
            dateClick={canCreate ? i => r.push(`/bookings/new?in=${i.dateStr.slice(0, 10)}${room ? '&room=' + room : ''}`) : undefined} />}
    </div>
    {sel && <Details b={sel} onClose={() => setSel(null)} canEdit={canEdit} />}
  </>);
}
