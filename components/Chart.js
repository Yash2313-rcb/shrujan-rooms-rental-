'use client';
import { useEffect, useRef } from 'react';
export default function Chart({ type = 'bar', labels, data, label, max, color = '#6366f1', fill }) {
  const ref = useRef();
  useEffect(() => { let c; import('chart.js/auto').then(({ default: C }) => { c = new C(ref.current, { type, data: { labels, datasets: [{ label, data, backgroundColor: fill ? 'rgba(99,102,241,.15)' : color, borderColor: color, fill: !!fill, tension: .3, borderRadius: type === 'bar' ? 6 : 0 }] }, options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, max, ticks: { precision: 0 } } } } }); }); return () => c?.destroy(); }, []);
  return <canvas ref={ref} height="110" />;
}
