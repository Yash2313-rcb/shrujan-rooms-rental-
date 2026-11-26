'use client';
import { useState, useMemo } from 'react'; import FullCalendar from '@fullcalendar/react'; import dayGrid from '@fullcalendar/daygrid'; import timeGrid from '@fullcalendar/timegrid'; import interaction from '@fullcalendar/interaction'; import { useRouter } from 'next/navigation';
export default function Calendar({ rooms, statuses, canCreate }) {
  const r = useRouter(); const [room, setRoom] = useState(''); const [status, setStatus] = useState(''); const [sel, setSel] = useState(null);
  const events = useMemo(() => ({ url: '/api/calendar', extraParams: { room, status } }), [room, status]);
  return (<>
    <div className="row g-2 mb-3"><div className="col-md-3"><select className="form-select" value={room} onChange={e => setRoom(e.target.value)}><option value="">All rooms</option>{rooms.map(x => <option key={x.id} value={x.id}>Room {x.room_number}</option>)}</select></div>
      <div className="col-md-3"><select className="form-select" value={status} onChange={e => setStatus(e.target.value)}><option value="">All (except cancelled)</option>{statuses.map(s => <option key={s}>{s}</option>)}</select></div>
      <div className="col small d-flex gap-3 align-items-center">{[['Pending', '#f59e0b'], ['Confirmed', '#3b82f6'], ['Checked In', '#16a34a'], ['Checked Out', '#9ca3af']].map(([l, c]) => <span key={l}><i className="fa-solid fa-square" style={{ color: c }} /> {l}</span>)}</div></div>
    <div className="card card-body"><FullCalendar plugins={[dayGrid, timeGrid, interaction]} initialView="dayGridMonth" height="auto" nowIndicator events={events}
      headerToolbar={{ left: 'prev,next today', center: 'title', right: 'dayGridMonth,timeGridWeek,timeGridDay' }}
      eventClick={i => setSel({ id: i.event.id, ...i.event.extendedProps })}
      dateClick={canCreate ? i => r.push(`/bookings/new?in=${i.dateStr.slice(0, 10)}${room ? '&room=' + room : ''}`) : undefined} /></div>
    {sel && <div className="card card-body mt-3"><div className="d-flex"><strong>{sel.code} · Room {sel.room}</strong><button className="btn-close ms-auto" onClick={() => setSel(null)} /></div>
      <div>{sel.guest}{sel.mobile ? ` (${sel.mobile})` : ''}<br />{sel.inTxt} → {sel.outTxt}<br /><span className="badge bg-secondary mt-1">{sel.status}</span></div><a className="btn btn-primary btn-sm mt-2 align-self-start" href={'/bookings/' + sel.id}>Open booking</a></div>}</>);
}
