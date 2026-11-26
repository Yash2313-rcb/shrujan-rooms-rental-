'use client';
export default function ResetPw({ id, action }) {
  return <form action={action} onSubmit={e => { const p = prompt('New password (min 8 characters)'); if (!p || p.length < 8) { e.preventDefault(); return; } e.target.password.value = p; }}>
    <input type="hidden" name="id" value={id} /><input type="hidden" name="password" /><button className="btn btn-sm btn-outline-primary">Reset password</button></form>;
}
