// Room bookings -> Google Sheet.  Paste into Extensions > Apps Script of your Google Sheet, then Deploy > Web app.
const SECRET = 'PUT-A-LONG-RANDOM-SECRET-HERE';   // must equal GOOGLE_SHEETS_SECRET in Vercel
const SHEET_NAME = 'Bookings';
const HEADERS = ['Booking ID','Status','Room','Room Name','Building','Guest','Mobile','Email','Organisation','Guests','Check-in','Check-out',
  'Diet Preference','Food Allergies','Health Notes','Purpose','Special Instructions','Created By','Last Updated','Payment Status','Amount Received','Payment Mode','Reference','Payable','Group'];

function doPost(e) {
  const lock = LockService.getScriptLock(); lock.waitLock(25000);
  try {
    const d = JSON.parse(e.postData.contents);
    if (d.secret !== SECRET) return out({ ok: false, error: 'unauthorized' });
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
    if (sh.getLastRow() === 0) {
      sh.getRange(1, 1, sh.getMaxRows(), HEADERS.length).setNumberFormat('@');          // keep mobile numbers / IDs as text
      sh.setFrozenRows(1);
    }
    sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold').setBackground('#eef0ff');   // keeps headers up to date
    const ids = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(r => String(r[0])) : [];
    const aCol = HEADERS.indexOf('Food Allergies') + 1;
    (d.rows || []).forEach(r => {
      const vals = HEADERS.map(h => (r[h] === undefined || r[h] === null) ? '' : String(r[h]));
      let i = ids.indexOf(String(r['Booking ID'])), row;
      if (i >= 0) { row = i + 2; sh.getRange(row, 1, 1, HEADERS.length).setValues([vals]); }
      else { sh.appendRow(vals); row = sh.getLastRow(); ids.push(String(r['Booking ID'])); }
      const alert = (r['Food Allergies'] || r['Health Notes']);                           // highlight rows with allergy / health notes
      sh.getRange(row, aCol, 1, 2).setBackground(alert ? '#fde8e8' : null);
    });
    return out({ ok: true, count: (d.rows || []).length });
  } catch (err) { return out({ ok: false, error: String(err) }); }
  finally { lock.release(); }
}
function out(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
