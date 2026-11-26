'use client';
import { useState } from 'react';
export default function GenPw() {
  const [v, setV] = useState('');
  const gen = () => { const c = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789@#$%'; const a = crypto.getRandomValues(new Uint32Array(12)); setV(Array.from(a, n => c[n % c.length]).join('')); };
  return <div className="input-group mb-2"><input name="password" type="text" className="form-control" placeholder="Password (min 8)" value={v} onChange={e => setV(e.target.value)} required minLength={8} /><button type="button" className="btn btn-outline-secondary" onClick={gen}>Generate</button></div>;
}
