# What changed in v3

| Request | What it does now |
|---|---|
| **Cleaner booking form** | Rebuilt in 6 numbered sections (Room, Stay dates, Guest, Food & health, Payment, Status & notes). Rooms are tap-cards, a live **Booking summary** panel (rooms, dates, nights, guests vs capacity, total / received / balance, availability) stays beside the form, helper text under fields, and the payment status updates itself from the amounts. Works on mobile (summary stacks, big Save button). |
| **Total amount** | New **Total amount** field (the bill) next to **Amount received**; **Balance due** is calculated. Received cannot exceed the total. |
| **Google Sheet auto columns** | The Apps Script now creates any missing column by itself (like adding a column in SQL). Any column you later add to the `bookings` table (`alter table bookings add column vehicle_no text;`) appears in the sheet automatically as "Vehicle No" on the next sync. Your own extra sheet columns are never overwritten. Also new: Total Amount, Balance Due, Actual Check In/Out, Cancel Reason, Created At. |
| **Invoice** | Every non-cancelled booking has an **Invoice** button (booking page + All Bookings list). A4 layout with the Shrujan logo and SHRUJAN CHANDA PRIVATE LIMITED address, guest details, room(s), nights, total / received / balance, amount in words, PAID / PART PAID / UNPAID stamp, terms and signature line. Multi-room bookings give ONE invoice for all rooms. **Download PDF** saves the invoice straight to Downloads as a PDF (no print window); **Print** is still there. Phone / e-mail / GSTIN / terms can be added in **Settings > Invoice details**. |
| **Detailed calendar** | New **Room chart** (rooms down the side, days across): coloured booking bars, maintenance hatched, weekends/today shaded, daily occupancy row, 7/14/30-day range, jump-to-date. Click a bar for a full details window (guest, stay, payment balance, food/allergy/health, group rooms, Open / Edit / Invoice). Click a free day then the check-out day to start a new booking with room and dates filled in. Month / Week / Day / **Agenda** views kept, with richer entries. Search by guest, mobile, ID, reference or organisation; room and status filters. Top tiles: rooms available now, occupied, arrivals, departures (with overdue) and in-house guests, plus a Today list. |

## Upgrade steps (in this order)
1. Supabase > SQL Editor > run **`db/migration-v3-invoice.sql`** (once; safe to run again).
2. Push this code to GitHub; Vercel redeploys (it installs the new `html2pdf.js` and `@fullcalendar/list` packages; run `npm install` if working locally).
3. Google Sheet: paste the new `google-apps-script/Code.gs` (keep your SECRET), **Deploy > Manage deployments > Edit > New version**, then **Settings > Sync now** once. New columns are created on that sync.
4. Open any booking > **Invoice**. Fill Settings > Invoice details (phone, e-mail, GSTIN) if you want them printed.

Old bookings have no Total amount, so their invoice shows "—" for the total until you edit the booking and enter it.

---

# What changed in v2

## New features
| Request | What it does now |
|---|---|
| **Reference name** | New "Reference name" field on every booking (who referred the guest). Shown in the booking, All Bookings, History, searchable, exported to CSV and Google Sheets, and summarised in Reports ("Bookings by reference name"). |
| **Multiple rooms** | New Booking now lets you **tick several rooms** for one guest. Each room is saved as its own booking (so the double-booking guard, calendar and check-in keep working per room) and all rooms share one group. The booking page lists every room of the group, **Edit** can add more rooms, edits can be applied to all rooms, and **Cancel all rooms** is available. Capacity = sum of the rooms' max occupancy. |
| **Payable / Not payable** | New "Is this booking payable?" choice. *Not payable* (free / complimentary) hides the payment fields and shows a "Not payable" badge. Reports count these separately. |
| **Mobile number optional** | Mobile can be left empty. If typed it is still validated. |
| **Reports page** | Rebuilt: payment summary (amount received, payable, free, pending), bookings by reference, payments pending, plus the old charts/tables. Fixed: charts did not refresh after pressing *Apply*; bad dates no longer crash the page; multi-room bookings are counted once; new "Bookings CSV" and "Reference CSV" exports; if a report ever fails you now get a clear message instead of a blank error. |

## Why saving / entries were slow, and the fixes
1. **Google Sheets / Calendar ran before the page replied.** Every save waited for the Apps Script web app (often 3-10 s). They now run **in the background** after the response (`lib/bg.js`, `@vercel/functions`), so Save returns as soon as the database commit is done.
2. **Region mismatch.** Vercel functions default to the USA while the database is in Mumbai: every query paid ~200 ms and a save made ~12 sequential queries. `vercel.json` now pins functions to `bom1`.
3. **Far fewer queries per save.** Room lock, maintenance check and conflict check are done for all rooms in single queries, inserts are one multi-row statement, history/log are merged. Availability check = 3 parallel queries.
4. **Pages loaded data one query at a time.** Dashboard, reports, history, bookings, check-in, rooms and logs now run their queries in parallel; the user lookup is shared between layout and page.
5. **Double render after saving** removed (`staleTimes.dynamic = 0` instead of an extra `router.refresh()`), the form button disables itself while saving, and pages show an instant "Loading…" state.
6. **Indexes** added for the hot queries (`db/migration-v2.sql`), Google access tokens are reused for 2 minutes.

## Upgrade steps (in this order)
1. Supabase → SQL Editor → run **`db/migration-v2.sql`** (once; safe to run again).
2. Push this code to GitHub; Vercel redeploys. `npm install` adds `@vercel/functions` automatically.
3. Vercel → Settings → Functions → make sure the region is **Mumbai (bom1)** (the `vercel.json` does this; match it to your Supabase region).
4. Google Sheets users: paste the new `google-apps-script/Code.gs` (it adds Reference / Payable / Group columns; keep your SECRET), **Deploy → Manage deployments → Edit → New version**, then in the app open **Settings → Sync now** once.

## Notes
* Reports are visible to MD and Admin (HR has no Reports permission - change `lib/perms.js` if HR should see them).
* Multi-room bookings: guests and payment amount are entered once for the whole booking and copied to each room; reports count the amount once per booking.
