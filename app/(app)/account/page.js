import { requireUser } from '@/lib/auth'; import { q1 } from '@/lib/db'; import { googleEnabled } from '@/lib/gcal'; import { disconnectGoogle } from '@/app/actions'; import { Flash, Title } from '@/components/ui';
export default async function Account({ searchParams }) {
  const u = await requireUser(); const g = await q1('select email,created_at from google_tokens where user_id=$1', [u.id]);
  return (<><Title>Google Calendar</Title><Flash sp={searchParams} /><div className="card card-body" style={{ maxWidth: 640 }}>
    <p>When you create a booking and it is <strong>Confirmed</strong> (or Checked In), the room booking is added to <strong>your own Google Calendar</strong>. Changes to the booking update the event; cancelling it (or setting it back to Pending) removes it.</p>
    {!googleEnabled() && <div className="alert alert-warning">Google integration is not configured on the server yet (see README, "Google Calendar setup").</div>}
    {g ? <><div className="alert alert-success">Connected as <strong>{g.email || 'your Google account'}</strong></div><form action={disconnectGoogle}><button className="btn btn-outline-danger">Disconnect</button></form></>
      : <a className={'btn btn-primary align-self-start' + (googleEnabled() ? '' : ' disabled')} href="/api/google/connect"><i className="fa-brands fa-google me-2" />Connect my Google Calendar</a>}
    <p className="small text-muted mt-3 mb-0">Only the person who created a booking gets the event. If that person has not connected Google, the booking is saved normally and no calendar event is made.</p></div></>);
}
