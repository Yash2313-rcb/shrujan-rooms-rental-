/* Company details printed on every invoice. Phone / e-mail / GSTIN / terms are optional and can be set by the MD in Settings > Invoice details. */
export const COMPANY = {
  name: 'SHRUJAN CHANDA PRIVATE LIMITED',
  address: ['B/h. G.E.B. Sub-Station', 'Bhujodi, 370020', 'Bhuj - Kutch'],
  logo: '/shrujan-logo.png',
};
export const DEFAULT_TERMS = 'Check-in / check-out as per the times stated above. Please carry a valid photo ID. This is a computer-generated invoice and does not require a signature.';

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
const two = n => n < 20 ? ONES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? ' ' + ONES[n % 10] : '');
const three = n => (n >= 100 ? ONES[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' : '') : '') + (n % 100 ? two(n % 100) : '');
/* 125000.5 -> "Rupees One Lakh Twenty Five Thousand and Fifty Paise Only" (Indian numbering) */
export function rupeesInWords(amount) {
  const n = Math.round((Number(amount) || 0) * 100), rs = Math.floor(n / 100), ps = n % 100;
  if (!rs && !ps) return 'Rupees Zero Only';
  const parts = [[Math.floor(rs / 1e7), 'Crore'], [Math.floor(rs / 1e5) % 100, 'Lakh'], [Math.floor(rs / 1e3) % 100, 'Thousand'], [rs % 1000, '']];
  const w = parts.filter(([v]) => v).map(([v, u]) => (u ? two(v) + ' ' + u : three(v))).join(' ');
  return 'Rupees ' + (w || 'Zero') + (ps ? ' and ' + two(ps) + ' Paise' : '') + ' Only';
}
