'use client';
import { useRouter } from 'next/navigation'; import { useState } from 'react';
export default function StatusBtn({ id, to, label, cls = 'primary', ask, all = false }) {
  const r = useRouter(); const [b, setB] = useState(false);
  async function go() {
    let reason = ''; if (ask) { reason = prompt(ask); if (reason === null) return; } else if (!confirm(`Proceed: ${to}${all ? ' (all rooms of this booking)' : ''}?`)) return;
    setB(true); const j = await (await fetch(`/api/bookings/${id}/status`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ to, reason, all }) })).json();
    alert(j.msg); setB(false); if (j.ok) r.refresh();
  }
  return <button disabled={b} onClick={go} className={'btn btn-sm btn-' + cls}>{b ? 'Please wait…' : label}</button>;
}
