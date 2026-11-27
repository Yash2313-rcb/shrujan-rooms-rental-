// Room bookings -> Google Sheet.  Paste into Extensions > Apps Script of your Google Sheet, then Deploy > Web app (New version after every change).
//
// AUTO COLUMNS (v3): the sheet now behaves like a database table. Whenever the app sends a field the sheet does not have yet,
// the column is CREATED AUTOMATICALLY at the end. Nothing to edit here when you add a new field to the app / database.
// Your own extra columns and any column you reorder or rename-by-moving are left alone; only the columns the app sends are updated.
const SECRET = 'PUT-A-LONG-RANDOM-SECRET-HERE';   // must equal GOOGLE_SHEETS_SECRET in Vercel
const SHEET_NAME = 'Bookings';
const KEY = 'Booking ID';                          // rows are matched on this column
// Column order used only when the sheet is brand new. New fields are appended after these.
const PREFERRED = ['Booking ID','Status','Room','Room Name','Building','Guest','Mobile','Email','Organisation','Guests','Check-in','Check-out',
  'Diet Preference','Food Allergies','Health Notes','Purpose','Special Instructions','Created By','Last Updated','Payment Status','Amount Received','Payment Mode',
  'Reference','Payable','Total Amount','Balance Due','Group'];

function doPost(e) {
  const lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.secret !== SECRET) return out({ ok: false, error: 'unauthorized' });
    const rows = d.rows || [];
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);

    // 1) current headers (row 1)
    let headers = sh.getLastColumn() > 0 ? sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String) : [];
    while (headers.length && headers[headers.length - 1] === '') headers.pop();
    const brandNew = headers.length === 0;
    if (brandNew) headers = PREFERRED.slice();

    // 2) AUTO-CREATE columns for any field we have not seen before
    const before = headers.length;
    rows.forEach(r => Object.keys(r).forEach(k => { if (headers.indexOf(k) < 0) headers.push(k); }));
    if (headers.indexOf(KEY) < 0) headers.unshift(KEY);
    if (headers.length > sh.getMaxColumns()) sh.insertColumnsAfter(sh.getMaxColumns(), headers.length - sh.getMaxColumns());
    const firstNew = brandNew ? 1 : before + 1;
    if (headers.length >= firstNew) {
      sh.getRange(1, firstNew, sh.getMaxRows(), headers.length - firstNew + 1).setNumberFormat('@');   // keep mobile numbers / IDs as text
      sh.getRange(1, firstNew, 1, headers.length - firstNew + 1).setValues([headers.slice(firstNew - 1)]).setFontWeight('bold').setBackground('#eef0ff');
    }
    if (brandNew) sh.setFrozenRows(1);

    // 3) upsert rows by Booking ID, touching only the columns the app sent
    const n = headers.length, kc = headers.indexOf(KEY);
    const last = sh.getLastRow();
    const ids = last > 1 ? sh.getRange(2, kc + 1, last - 1, 1).getValues().map(r => String(r[0])) : [];
    const aCol = headers.indexOf('Food Allergies') + 1, hCol = headers.indexOf('Health Notes') + 1;
    rows.forEach(r => {
      const i = ids.indexOf(String(r[KEY])); let row;
      if (i >= 0) {
        row = i + 2;
        const cur = sh.getRange(row, 1, 1, n).getValues()[0];
        const vals = headers.map((h, c) => (h in r) ? cell(r[h]) : (cur[c] === undefined ? '' : cur[c]));
        sh.getRange(row, 1, 1, n).setValues([vals]);
      } else {
        sh.appendRow(headers.map(h => (h in r) ? cell(r[h]) : ''));
        row = sh.getLastRow(); ids.push(String(r[KEY]));
      }
      const alert = (r['Food Allergies'] || r['Health Notes']);                    // highlight rows with allergy / health notes
      if (aCol) sh.getRange(row, aCol).setBackground(alert ? '#fde8e8' : null);
      if (hCol) sh.getRange(row, hCol).setBackground(alert ? '#fde8e8' : null);
    });
    return out({ ok: true, count: rows.length, columns: headers.length, newColumns: headers.length - before });
  } catch (err) { return out({ ok: false, error: String(err) }); }
  finally { lock.release(); }
}
function cell(v) { return (v === undefined || v === null) ? '' : String(v); }
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
