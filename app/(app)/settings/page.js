import { requirePerm } from '@/lib/auth'; import { q } from '@/lib/db'; import { saveSettings, syncSheetNow } from '@/app/actions'; import { sheetsEnabled } from '@/lib/sheets'; import { Flash, Title } from '@/components/ui';
export default async function Settings({ searchParams }) {
  await requirePerm('settings.manage'); const s = Object.fromEntries((await q('select k,v from settings')).map(r => [r.k, r.v]));
  return (<><Title>Settings</Title><Flash sp={searchParams} /><form action={saveSettings} className="card card-body" style={{ maxWidth: 640 }}><label className="form-label">Organisation name</label><input name="org_name" className="form-control mb-3" defaultValue={s.org_name} />
    <label className="form-label">Session timeout (minutes)</label><input type="number" name="session_timeout_min" className="form-control mb-3" defaultValue={s.session_timeout_min} />
    <p className="small text-muted">Blocking policy (fixed, enforced by the database): Pending, Confirmed and Checked-In bookings block a room; Cancelled and Checked-Out never block. A booking may start exactly when another ends.</p><button className="btn btn-primary">Save</button></form>
    <div className="card card-body mt-3" style={{ maxWidth: 640 }}><h6>Google Sheets sync</h6><p className="small text-muted">Every new or changed booking is sent automatically to your Google Sheet (via Apps Script), including food preference, allergies and health notes. Use the button to send all existing bookings.</p>
      {sheetsEnabled() ? <form action={syncSheetNow}><button className="btn btn-outline-success">Sync all bookings to Google Sheets now</button></form> : <div className="alert alert-warning mb-0">Not configured yet. Set GOOGLE_SHEETS_WEBHOOK_URL and GOOGLE_SHEETS_SECRET (see README).</div>}</div></>);
}
