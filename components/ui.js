import Link from 'next/link';
const C = { Pending: 'warning text-dark', Confirmed: 'primary', 'Checked In': 'success', 'Checked Out': 'secondary', Cancelled: 'danger', Active: 'success', Maintenance: 'warning text-dark', Inactive: 'secondary' };
export const Badge = ({ s }) => <span className={'badge bg-' + (C[s] || 'light text-dark')}>{s}</span>;
const PC = { 'Not received': 'danger', 'Partially received': 'warning text-dark', Received: 'success' };
export const PayBadge = ({ s, payable = true }) => payable === false ? <span className="badge bg-info text-dark">Not payable</span> : <span className={'badge bg-' + (PC[s] || 'secondary')}>{s === 'Received' ? '₹ Paid' : s === 'Partially received' ? '₹ Partial' : '₹ Unpaid'}</span>;
export const Flash = ({ sp }) => (<>{sp?.msg && <div className="alert alert-success">{sp.msg}</div>}{sp?.err && <div className="alert alert-danger">{sp.err}</div>}</>);
export const Title = ({ children, right }) => <div className="d-flex align-items-center mb-3"><h4 className="m-0">{children}</h4><div className="ms-auto">{right}</div></div>;
export { Link };
