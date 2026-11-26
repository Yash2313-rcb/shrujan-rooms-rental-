import { requireUser } from '@/lib/auth'; import { changePassword } from '@/app/actions'; import { Flash, Title } from '@/components/ui'; import PasswordInput from '@/components/PasswordInput';
export default async function Password({ searchParams }) {
  const u = await requireUser({ allowChange: true });
  return (<><Title>Change Password</Title><Flash sp={searchParams} />{u.must_change_password && <div className="alert alert-warning">For security, please choose a new password before continuing.</div>}
    <form action={changePassword} className="card card-body" style={{ maxWidth: 480 }}>
      <label className="form-label">Current password</label><PasswordInput name="current" autoComplete="current-password" />
      <label className="form-label">New password (min 8 characters)</label><PasswordInput name="password" autoComplete="new-password" minLength={8} />
      <label className="form-label">Confirm new password</label><PasswordInput name="confirm" autoComplete="new-password" minLength={8} />
      <p className="small text-muted">Tip: click the eye icon to check what you typed.</p><button className="btn btn-primary">Update password</button></form></>);
}
