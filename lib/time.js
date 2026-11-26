export const TZ = process.env.APP_TZ || 'Asia/Kolkata';
export const OFF = process.env.APP_TZ_OFFSET || '+05:30';
export const fdt = d => d ? new Date(d).toLocaleString('en-IN', { timeZone: TZ, day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }) : '—';
export const parts = d => { const s = new Date(d).toLocaleString('sv-SE', { timeZone: TZ }); return { date: s.slice(0, 10), time: s.slice(11, 16) }; };
export const toTs = (date, time = '00:00') => { const t = new Date(`${date}T${time}:00${OFF}`); return isNaN(t) ? null : t; };
export const todayStr = () => new Date().toLocaleDateString('sv-SE', { timeZone: TZ });
export const validDate = s => /^\d{4}-\d{2}-\d{2}$/.test(s || '') && !!toTs(s);
export const monthRange = () => { const t = todayStr(), last = new Date(Date.UTC(+t.slice(0, 4), +t.slice(5, 7), 0)).getUTCDate(); return [t.slice(0, 8) + '01', t.slice(0, 8) + String(last).padStart(2, '0')]; };
/* Safe [from,to] for reports/exports: bad or reversed dates fall back to sensible values, range capped at ~1 year. */
export function pickRange(sp) {
  let [from, to] = monthRange(); if (validDate(sp?.from)) from = sp.from; if (validDate(sp?.to)) to = sp.to; if (to < from) [from, to] = [to, from];
  if (toTs(to) - toTs(from) > 366 * 864e5) to = new Date(toTs(from).getTime() + 365 * 864e5).toLocaleDateString('sv-SE', { timeZone: TZ });
  return [from, to];
}
