import { requirePerm } from '@/lib/auth'; import { q, q1 } from '@/lib/db'; import { parts, TZ } from '@/lib/time'; import { notFound } from 'next/navigation';
import { COMPANY, DEFAULT_TERMS, rupeesInWords } from '@/lib/company'; import InvoiceActions from '@/components/InvoiceActions';
const inr = n => '₹ ' + (Number(n) || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const day = d => new Date(d).toLocaleDateString('en-IN', { timeZone: TZ, day: '2-digit', month: 'short', year: 'numeric' });
const clock = d => new Date(d).toLocaleTimeString('en-IN', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: true });
const nightsOf = (a, b) => Math.max(1, Math.round((Date.parse(parts(b).date) - Date.parse(parts(a).date)) / 864e5));
export const metadata = { title: 'Invoice' };

export default async function Invoice({ params }) {
  await requirePerm('bookings.view'); const id = +params.id;
  const b = await q1('select * from bookings where id=$1', [id]); if (!b) notFound();
  const [rows, st] = await Promise.all([
    q(`select b.id,b.booking_code,b.check_in,b.check_out,r.room_number,r.name rname,r.room_type,r.ac_type from bookings b join rooms r on r.id=b.room_id where ${b.group_id ? 'b.group_id=$1' : 'b.id=$1'} and b.status<>'Cancelled' order by b.id`, [b.group_id || id]),
    q(`select k,v from settings where k like 'inv_%'`)]);
  const s = Object.fromEntries(st.map(r => [r.k, r.v]));
  if (b.status === 'Cancelled' || !rows.length) return (<div className="alert alert-warning">An invoice is not available for a cancelled booking.</div>);
  const no = 'INV-' + rows[0].booking_code, payable = b.is_payable !== false, total = Number(b.total_amount) || 0, got = Number(b.payment_amount) || 0, bal = Math.max(0, total - got);
  const hasTotal = payable && b.total_amount != null;
  const stamp = !payable ? 'COMPLIMENTARY' : !hasTotal ? null : bal <= 0 && total > 0 ? 'PAID' : got > 0 ? 'PART PAID' : 'UNPAID';
  const file = `Invoice-${no}-${b.guest_name.replace(/[^A-Za-z0-9]+/g, '-')}`;
  const nightsTotal = rows.reduce((n, r) => n + nightsOf(r.check_in, r.check_out), 0);
  return (<>
    <InvoiceActions fileName={file} backHref={'/bookings/' + id} />
    <div className="inv" id="invoice-sheet">
      <div className="inv-top">
        <div className="inv-brand"><img src={COMPANY.logo} alt="Shrujan" className="inv-logo" />
          <div><div className="inv-co">{COMPANY.name}</div>{COMPANY.address.map(l => <div key={l}>{l}</div>)}{s.inv_phone && <div>Phone: {s.inv_phone}</div>}{s.inv_email && <div>Email: {s.inv_email}</div>}{s.inv_gstin && <div>GSTIN: {s.inv_gstin}</div>}</div></div>
        <div className="inv-meta"><div className="inv-title">INVOICE</div>
          <table><tbody><tr><td>Invoice no.</td><th>{no}</th></tr><tr><td>Date</td><th>{day(b.created_at)}</th></tr><tr><td>Booking ID</td><th>{rows.map(r => r.booking_code).join(', ')}</th></tr></tbody></table></div>
      </div>

      <div className="inv-grid">
        <div><div className="inv-h">Billed to</div><div className="inv-guest">{b.guest_name}</div>{b.organisation && <div>{b.organisation}</div>}{b.guest_mobile && <div>Mobile: {b.guest_mobile}</div>}{b.guest_email && <div>Email: {b.guest_email}</div>}</div>
        <div><div className="inv-h">Stay details</div><div>Guests: <strong>{b.guests_count}</strong></div>{b.purpose && <div>Purpose: {b.purpose}</div>}{b.reference_name && <div>Reference: {b.reference_name}</div>}</div>
      </div>

      <table className="inv-table"><thead><tr><th style={{ width: 36 }}>#</th><th>Room</th><th>Check-in</th><th>Check-out</th><th className="text-end">Nights</th></tr></thead><tbody>
        {rows.map((r, i) => <tr key={r.id}><td>{i + 1}</td><td><strong>Room {r.room_number}</strong><div className="small">{r.rname}{r.room_type ? ' · ' + r.room_type : ''}{r.ac_type ? ' · ' + r.ac_type : ''}</div></td>
          <td>{day(r.check_in)}<div className="small">{clock(r.check_in)}</div></td><td>{day(r.check_out)}<div className="small">{clock(r.check_out)}</div></td><td className="text-end">{nightsOf(r.check_in, r.check_out)}</td></tr>)}
      </tbody></table>

      <div className="inv-bottom">
        <div className="inv-notes">
          {payable && hasTotal && <div className="mb-2"><div className="inv-h">Amount in words</div><div>{rupeesInWords(total)}</div></div>}
          {payable && b.payment_mode && <div>Payment mode: <strong>{b.payment_mode}</strong></div>}
          {stamp && <div className={'inv-stamp ' + (stamp === 'UNPAID' ? 'red' : stamp === 'PART PAID' ? 'amber' : 'green')}>{stamp}</div>}
        </div>
        <table className="inv-sum"><tbody>
          {!payable ? <tr><td>Room charges</td><th>Complimentary — no charge</th></tr> : <>
            <tr><td>Room charges{rows.length > 1 ? ` (${rows.length} rooms, ${nightsTotal} room-nights)` : ` (${nightsTotal} night${nightsTotal > 1 ? 's' : ''})`}</td><th>{hasTotal ? inr(total) : '—'}</th></tr>
            <tr className="inv-total"><td>Total</td><th>{hasTotal ? inr(total) : '—'}</th></tr>
            <tr><td>Amount received</td><th>{inr(got)}</th></tr>
            <tr className="inv-bal"><td>Balance due</td><th>{hasTotal ? inr(bal) : '—'}</th></tr></>}
        </tbody></table>
      </div>

      <div className="inv-foot">
        <div className="inv-terms"><div className="inv-h">Terms</div>{s.inv_terms || DEFAULT_TERMS}</div>
        <div className="inv-sign">For <strong>{COMPANY.name}</strong><div className="inv-line">Authorised signatory</div></div>
      </div>
    </div></>);
}
