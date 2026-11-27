# Room Management System — Next.js + Supabase (Vercel-ready)
Internal tool for MD / Admin / HR. No public booking.

> **Upgrading an existing install to v2?** Run `db/migration-v2.sql` once in the Supabase SQL Editor **before** deploying this code (it never deletes data). See `CHANGES.md` for what is new and the speed settings.

## 1. Supabase database
1. supabase.com → New project (region: Mumbai) → note the DB password.
2. **SQL Editor → New query → paste `db/supabase.sql` → Run.** (Creates tables, constraints, RLS and users `md`, `admin`, `hr`, password `Room@12345`. It drops existing app tables, so run once.)
3. **Connect** → copy the **Transaction pooler** string (port 6543) → this is `DATABASE_URL`. Do not use "Direct connection" (IPv6 only, Vercel can't reach it).

## 2. Run locally
```bash
npm install
cp .env.example .env.local   # fill DATABASE_URL, AUTH_SECRET (openssl rand -hex 32)
npm run dev                  # http://localhost:3000/login
```
Log in as `md`; the starter accounts are forced to choose a new password at first login. The MD (super admin) creates other users in **User Management**: user ID + temporary password + role; they must change it at first login. The MD can also edit a user's name/email/role, reset passwords, and enable/disable accounts (at least one active MD is always kept). Already installed an earlier DB? Run `db/migration-user-management.sql` instead of re-running the full script.

## 3. Deploy on Vercel
Push to GitHub → import in Vercel → add env vars (`DATABASE_URL`, `AUTH_SECRET`, `APP_URL`, and the Google ones below) → Deploy.
**Speed:** `vercel.json` pins the functions to Mumbai (`bom1`) so they sit next to a Mumbai Supabase project. If your Supabase project is in another region, change `regions` to the matching Vercel region (e.g. `sin1` Singapore, `fra1` Frankfurt, `iad1` N. Virginia). The database and the functions must be in the same region.

## 4. Rooms
MD and Admin: **Room Management → Add Room** — enter your own room number/name, building, floor, type, capacity, facilities, image URL. Edit/rename any time. A room that has booking history can't be deleted, only deactivated. (Optional sample rooms are commented at the bottom of the SQL.)

## 5. Google Calendar setup (one time, ~10 min)
1. console.cloud.google.com → create a project → **APIs & Services → Library → Google Calendar API → Enable**.
2. **OAuth consent screen**: User type *External* (or *Internal* if you use Google Workspace — then no verification warning). Add scope `.../auth/calendar.events`. **Publish the app** ("In production"). If you leave it in *Testing*, Google expires every connection after 7 days.
3. **Credentials → Create credentials → OAuth client ID → Web application.** Authorised redirect URIs (exactly):
   - `http://localhost:3000/api/google/callback`
   - `https://YOUR-VERCEL-DOMAIN/api/google/callback`
4. Put the Client ID / Secret in `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`, and your deployed address in `APP_URL`.
5. Each authorised person (MD, Admin, HR) opens **Google Calendar** in the sidebar → **Connect my Google Calendar** once.

Behaviour: a booking that is Confirmed (or Checked In) creates an event in the calendar of the person who created it; edits update it; Cancelled / back-to-Pending removes it; Checked Out leaves it as history. If the creator hasn't connected Google, the booking still saves, with no event. Refresh tokens are stored encrypted (AES-256-GCM, key derived from `AUTH_SECRET`; changing `AUTH_SECRET` means everyone must reconnect).

## Double-booking prevention
- `db/supabase.sql` has an exclusion constraint (`no_double_booking`): Postgres rejects overlapping `[check_in, check_out)` ranges for one room while a booking is Pending / Confirmed / Checked In.
- `lib/bookings.js` also locks the room row in a transaction and returns "Room 101 is already reserved for the selected dates. Please select another room or date."
- Cancelled / Checked-Out never block; check-out time = next check-in time is allowed; Maintenance rooms/windows aren't bookable.

## Roles (`lib/perms.js`, enforced on every page, action and API route)
MD: all. ADMIN: all except users, logs, settings. HR: view rooms, bookings, check-in/out, history.

## Notes
- Room images are URLs (Vercel has no writable disk).
- WhatsApp (future): add a sender to `channels` in `lib/notify.js`.

## 6. Guest food & health needs
The booking form has **Food preference**, **Food allergies** and **Health issues / medical needs**. They show on the booking page and (highlighted) on the Check-in page, and go to the Google Sheet. This is sensitive personal data: share the Sheet only with people who need it, and don't export it more widely.
Existing database? Run `db/migration-guest-needs.sql` (new installs: `db/supabase.sql` already has it).

## 7. Google Sheets sync (Apps Script)
1. Create a Google Sheet. **Extensions → Apps Script**, replace the code with `google-apps-script/Code.gs`.
2. Change `SECRET` to a long random string (e.g. from https://www.random.org/strings/).
3. **Deploy → New deployment → type: Web app** — Execute as: **Me**, Who has access: **Anyone**. Authorise when asked, then copy the **Web app URL** (ends in `/exec`).
4. In Vercel add `GOOGLE_SHEETS_WEBHOOK_URL` = that URL and `GOOGLE_SHEETS_SECRET` = the same secret. Redeploy.
5. Log in as MD → **Settings → Sync all bookings to Google Sheets now** to send existing bookings. From then on every create/edit/check-in/check-out/cancel updates the row automatically (matched on Booking ID; cancelled bookings stay with Status = Cancelled). Rows with allergies or health notes are highlighted red.
If you edit the script later, use **Deploy → Manage deployments → Edit → New version** (the URL stays the same).

## 8. Payment received
The booking form has **Payment received?** (Not received / Partially received / Received), **Amount received (₹)** and **Payment mode** (Cash, UPI, Bank transfer, Cheque, Card, Other). It is only a record; no online payment is taken. A ₹ Paid / Partial / Unpaid badge shows on All Bookings, Check-in/Check-out and History; amounts are in the History CSV and the Google Sheet.
Existing database? Run `db/migration-payment.sql`. If you already use the Google Sheet, replace the Apps Script code with the new `Code.gs` and create a **New version** deployment (it updates the header row itself).


## 9. Invoice and Google Sheet auto columns (v3)
* Run `db/migration-v3-invoice.sql` once. Booking page > **Invoice** opens a printable A4 invoice; **Download PDF** saves the PDF directly (uses the `html2pdf.js` package, installed by `npm install`); **Print** opens the print window. Company name, address and logo are in `lib/company.js` and `public/shrujan-logo.png`; phone, e-mail, GSTIN and terms are set in Settings > Invoice details.
* Adding a new field: run `alter table bookings add column my_field text;` in Supabase. Its value is sent to the Google Sheet automatically and the Apps Script creates the column (header "My Field"). To control the header name or hide a column, edit `row()` / `SKIP` in `lib/sheets.js`.
