'use client';
import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';

export const COLORS = { Pending: '#f59e0b', Confirmed: '#3b82f6', 'Checked In': '#16a34a', 'Checked Out': '#9ca3af', Cancelled: '#ef4444' };
const DAY = 864e5, CW = 48, RW = 170;                       // day-cell width, room-column width (px)
const addDays = (ymd, n) => { const d = new Date(ymd + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const wd = ymd => new Date(ymd + 'T00:00:00Z').getUTCDay();

/* Room chart: rooms down the side, days across the top, a coloured bar for every booking. Click a bar = details. Click a free day (then a check-out day) = new booking. */
export default function RoomChart({ rooms, room, status, text, off, today, canCreate, onOpen }) {
  const r = useRouter();
  const [start, setStart] = useState(addDays(today, -1)); const [span, setSpan] = useState(14);
  const [data, setData] = useState({ b: [], m: [] }); const [loading, setLoading] = useState(true); const [sel, setSel] = useState(null);
  const t0 = Date.parse(`${start}T00:00:00${off}`), t1 = t0 + span * DAY;
  const days = useMemo(() => Array.from({ length: span }, (_, i) => addDays(start, i)), [start, span]);
  const shown = room ? rooms.filter(x => String(x.id) === String(room)) : rooms;

  useEffect(() => {
    let live = true; setLoading(true);
    const base = new URLSearchParams({ start: new Date(t0).toISOString(), end: new Date(t1).toISOString() }); if (room) base.set('room', room);
    const bq = new URLSearchParams(base); if (status) bq.set('status', status); if (text) bq.set('q', text);
    const mq = new URLSearchParams(base); mq.set('type', 'maint');
    Promise.all([fetch('/api/calendar?' + bq).then(x => x.json()), fetch('/api/calendar?' + mq).then(x => x.json())])
      .then(([b, m]) => { if (live) { setData({ b: Array.isArray(b) ? b : [], m: Array.isArray(m) ? m : [] }); setLoading(false); } }).catch(() => live && setLoading(false));
    return () => { live = false; };
  }, [start, span, room, status, text]);

  useEffect(() => { const k = e => e.key === 'Escape' && setSel(null); window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, []);

  const byRoom = useMemo(() => { const m = {}; for (const e of data.b) (m[e.extendedProps.roomId] ||= []).push(e); return m; }, [data.b]);
  const mByRoom = useMemo(() => { const m = {}; for (const e of data.m) (m[e.extendedProps.roomId] ||= []).push(e); return m; }, [data.m]);
  /* occupancy per day (rooms with a booking at midday) */
  const occ = useMemo(() => days.map(d => { const noon = Date.parse(`${d}T12:00:00${off}`); const set = new Set(); for (const e of data.b) if (e.extendedProps.status !== 'Cancelled' && Date.parse(e.start) <= noon && Date.parse(e.end) > noon) set.add(e.extendedProps.roomId); return set.size; }), [days, data.b, off]);
  const active = shown.filter(x => x.status === 'Active').length || 1;

  const bar = (e, kind) => {
    const s = Math.max(Date.parse(e.start), t0), en = Math.min(Date.parse(e.end), t1); if (en <= s) return null;
    return { left: ((s - t0) / DAY) * CW, width: Math.max(((en - s) / DAY) * CW, 8), cutL: Date.parse(e.start) < t0, cutR: Date.parse(e.end) > t1 };
  };
  function cellClick(rm, d) {
    if (!canCreate || rm.status !== 'Active') return;
    if (!sel || sel.room !== rm.id || d < sel.date) { setSel({ room: rm.id, date: d }); return; }
    r.push(`/bookings/new?room=${rm.id}&in=${sel.date}${d > sel.date ? '&out=' + d : ''}`);
  }
  const range = `${days[0].slice(8)} ${MON[+days[0].slice(5, 7) - 1]} – ${days[span - 1].slice(8)} ${MON[+days[span - 1].slice(5, 7) - 1]} ${days[span - 1].slice(0, 4)}`;

  return (<>
    <div className="d-flex flex-wrap gap-2 align-items-center mb-2">
      <div className="btn-group"><button className="btn btn-outline-secondary" onClick={() => setStart(addDays(start, -span))}><i className="fa-solid fa-chevron-left" /></button><button className="btn btn-outline-secondary" onClick={() => setStart(addDays(today, -1))}>Today</button><button className="btn btn-outline-secondary" onClick={() => setStart(addDays(start, span))}><i className="fa-solid fa-chevron-right" /></button></div>
      <strong className="mx-2">{range}</strong>
      <input type="date" className="form-control form-control-sm" style={{ width: 150 }} value={start} onChange={e => e.target.value && setStart(e.target.value)} title="Jump to date" />
      <div className="btn-group btn-group-sm ms-auto">{[7, 14, 30].map(n => <button key={n} className={'btn ' + (span === n ? 'btn-primary' : 'btn-outline-secondary')} onClick={() => setSpan(n)}>{n} days</button>)}</div>
      {loading && <span className="spinner-border spinner-border-sm text-secondary" />}
    </div>
    {sel && <div className="alert alert-primary py-2 d-flex align-items-center gap-2"><i className="fa-solid fa-hand-pointer" /><span>Room <strong>{rooms.find(x => x.id === sel.room)?.room_number}</strong>, check-in <strong>{sel.date}</strong>. Now click the <strong>check-out day</strong> in the same row (or click the same day to continue).</span><button className="btn-close ms-auto" onClick={() => setSel(null)} /></div>}
    <div className="rc-wrap"><div style={{ minWidth: RW + span * CW }}>
      <div className="rc-row rc-head"><div className="rc-room rc-sticky">Room</div>{days.map((d, i) => (
        <div key={d} className={'rc-hc' + ([0, 6].includes(wd(d)) ? ' we' : '') + (d === today ? ' today' : '')} style={{ width: CW }}>
          <small>{(i === 0 || d.endsWith('-01')) ? MON[+d.slice(5, 7) - 1] : WD[wd(d)]}</small><b>{d.slice(8)}</b>{(i === 0 || d.endsWith('-01')) && <small className="text-muted">{WD[wd(d)]}</small>}</div>))}</div>
      {shown.map(rm => (
        <div key={rm.id} className="rc-row">
          <div className={'rc-room rc-sticky' + (rm.status !== 'Active' ? ' off' : '')}><div className="fw-semibold">{rm.room_number} <span className="text-muted fw-normal small">· {rm.name}</span></div><div className="small text-muted"><i className="fa-solid fa-user-group" /> {rm.max_occupancy}{rm.status !== 'Active' && <span className="badge bg-warning text-dark ms-2">{rm.status}</span>}</div></div>
          <div className="rc-cells" style={{ width: span * CW }}>
            {days.map(d => <div key={d} className={'rc-cell' + ([0, 6].includes(wd(d)) ? ' we' : '') + (d === today ? ' today' : '') + (sel && sel.room === rm.id && sel.date === d ? ' pick' : '') + (canCreate && rm.status === 'Active' ? ' click' : '')} style={{ width: CW }} onClick={() => cellClick(rm, d)} title={canCreate && rm.status === 'Active' ? 'Click to start a booking' : ''} />)}
            {(mByRoom[rm.id] || []).map(e => { const p = bar(e); return p && <div key={e.id} className="rc-bar rc-maint" style={{ left: p.left, width: p.width }} title={`Maintenance${e.extendedProps.reason ? ': ' + e.extendedProps.reason : ''}`}><span><i className="fa-solid fa-screwdriver-wrench me-1" />Maintenance</span></div>; })}
            {(byRoom[rm.id] || []).map(e => { const p = bar(e), x = e.extendedProps; if (!p) return null; const warn = x.allergies || x.health; const unpaid = x.payable && x.payStatus !== 'Received';
              return (<div key={e.id} className={'rc-bar' + (p.cutL ? ' cl' : '') + (p.cutR ? ' cr' : '') + (x.status === 'Cancelled' ? ' cancelled' : '')} style={{ left: p.left, width: p.width, background: COLORS[x.status] }} onClick={() => onOpen({ id: e.id, ...x })}
                title={`${x.code} · ${x.status}\n${x.guest}${x.mobile ? ' (' + x.mobile + ')' : ''}\n${x.inTxt} → ${x.outTxt}\n${x.guests} guest(s)`}>
                <span>{warn && <i className="fa-solid fa-triangle-exclamation me-1" />}<b>{x.guest}</b>{p.width > 110 && <> · {x.guests} guest{x.guests > 1 ? 's' : ''}</>}{unpaid && p.width > 150 && <> · ₹ due</>}</span></div>); })}
          </div>
        </div>))}
      {!shown.length && <div className="p-4 text-center text-muted">No rooms to show.</div>}
      <div className="rc-row rc-foot"><div className="rc-room rc-sticky small fw-semibold">Occupancy</div>{occ.map((n, i) => <div key={i} className="rc-oc" style={{ width: CW, background: `rgba(67,56,202,${(n / active) * 0.35})` }} title={`${n} of ${active} rooms booked`}>{n}/{active}</div>)}</div>
    </div></div>
    <div className="small text-muted mt-2">Click a coloured bar for full details. Click a free day, then the check-out day, to start a new booking. Hatched = under maintenance. <i className="fa-solid fa-triangle-exclamation" /> = food allergy / health note. Shaded columns = weekend, blue = today.</div>
  </>);
}
