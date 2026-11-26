export const TZ = process.env.APP_TZ || 'Asia/Kolkata';
export const OFF = process.env.APP_TZ_OFFSET || '+05:30';
export const fdt = d => d ? new Date(d).toLocaleString('en-IN', { timeZone: TZ, day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }) : '—';
export const parts = d => { const s = new Date(d).toLocaleString('sv-SE', { timeZone: TZ }); return { date: s.slice(0, 10), time: s.slice(11, 16) }; };
export const toTs = (date, time = '00:00') => { const t = new Date(`${date}T${time}:00${OFF}`); return isNaN(t) ? null : t; };
export const todayStr = () => new Date().toLocaleDateString('sv-SE', { timeZone: TZ });
