import { login } from '../actions'; import PasswordInput from '@/components/PasswordInput';
export const dynamic = 'force-dynamic';
export default function Login({ searchParams }) {
  return (<div className="d-flex align-items-center justify-content-center" style={{ minHeight: '100vh' }}><div className="card p-4" style={{ width: 380 }}>
    <h4 className="text-center mb-1" style={{ color: '#4338ca' }}>Room Management</h4><p className="text-center text-muted small mb-4">Internal staff login</p>
    {searchParams?.e && <div className="alert alert-danger py-2">Invalid username or password.</div>}
    <form action={login}><input className="form-control mb-3" name="username" placeholder="Username" autoComplete="username" required autoFocus /><PasswordInput name="password" placeholder="Password" autoComplete="current-password" /><button className="btn btn-primary w-100">Sign in</button></form></div></div>);
}
