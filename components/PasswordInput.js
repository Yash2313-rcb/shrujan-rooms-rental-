'use client';
import { useState } from 'react';
export default function PasswordInput({ name, placeholder, autoComplete, minLength, className = 'mb-3' }) {
  const [show, setShow] = useState(false);
  return (<div className={'input-group ' + className}>
    <input type={show ? 'text' : 'password'} name={name} placeholder={placeholder} autoComplete={autoComplete} minLength={minLength} required className="form-control" />
    <button type="button" className="btn btn-outline-secondary" tabIndex={-1} title={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}><i className={'fa-solid ' + (show ? 'fa-eye-slash' : 'fa-eye')} /></button>
  </div>);
}
