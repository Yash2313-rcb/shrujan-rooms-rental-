'use client';
import { useEffect, useRef } from 'react';
export default function Chart({ type = 'bar', labels, data, label, max, color = '#6366f1', fill }) {
  const ref = useRef(); const key = JSON.stringify([type, labels, data, max]);
  // Re-draws whenever the data changes (before, the charts kept showing the old range after pressing "Apply").
  useEffect(() => {
    let c, dead = false;
    import('chart.js/auto').then(({ default: C }) => {
      if (dead || !ref.current) return;
      c = new C(ref.current, { type, data: { labels, datasets: [{ label, data, backgroundColor: fill ? 'rgba(99,102,241,.15)' : color, borderColor: color, fill: !!fill, tension: .3, borderRadius: type === 'bar' ? 6 : 0 }] }, options: { plugins: { legend: { display: false } }, scales: { y: { beginAtZero: true, max, ticks: { precision: 0 } } } } });
    });
    return () => { dead = true; c?.destroy(); };
  }, [key]);
  return <canvas ref={ref} height="110" />;
}
