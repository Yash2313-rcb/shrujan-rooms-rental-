'use client';
import { useState } from 'react';
export default function InvoiceActions({ fileName, backHref }) {
  const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  /* Direct download: the invoice is drawn into an A4 PDF in the browser and saved straight to Downloads (no print window). */
  async function download() {
    const el = document.getElementById('invoice-sheet'); if (!el || busy) return; setBusy(true); setErr('');
    try {
      const html2pdf = (await import('html2pdf.js')).default;
      el.classList.add('inv-pdf');
      await html2pdf().set({ margin: [8, 8, 8, 8], filename: fileName + '.pdf', image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff', windowWidth: 900 }, jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }, pagebreak: { mode: ['avoid-all'] } }).from(el).save();
    } catch (e) { console.error(e); setErr('Could not create the PDF. Please try again, or use Print.'); }
    el.classList.remove('inv-pdf'); setBusy(false);
  }
  return (<div className="no-print mb-3"><div className="d-flex flex-wrap gap-2">
    <button type="button" className="btn btn-primary" onClick={download} disabled={busy}><i className={'fa-solid me-2 ' + (busy ? 'fa-spinner fa-spin' : 'fa-download')} />{busy ? 'Preparing PDF…' : 'Download PDF'}</button>
    <button type="button" className="btn btn-outline-dark" onClick={() => window.print()}><i className="fa-solid fa-print me-2" />Print</button>
    <a className="btn btn-light" href={backHref}>Back to booking</a></div>
    {err && <div className="alert alert-danger py-2 mt-2 mb-0">{err}</div>}</div>);
}
