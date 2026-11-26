'use client';
import { useState } from 'react'; import Link from 'next/link'; import { usePathname } from 'next/navigation';
export default function Shell({ user, org, nav, logoutAction, children }) {
  const path = usePathname(); const [open, setOpen] = useState(false);
  const active = h => (h === '/' ? path === '/' : path === h || (path.startsWith(h + '/') && !(h === '/bookings' && path === '/bookings/new')));
  return (<>
    <aside className={'sidebar' + (open ? ' show' : '')}><div className="brand"><i className="fa-solid fa-building-user" /> {org}</div>
      <nav>{nav.map(([h, l, i]) => <Link key={h} href={h} onClick={() => setOpen(false)} className={active(h) ? 'active' : ''}><i className={'fa-solid ' + i} /> {l}</Link>)}
        <form action={logoutAction}><button className="btn btn-link text-start text-decoration-none w-100" style={{ padding: '11px 20px', color: '#4b5563', fontSize: '.93rem' }}><i className="fa-solid fa-right-from-bracket me-2" /> Logout</button></form></nav></aside>
    <div className="main"><header className="topbar"><button className="btn btn-light d-lg-none" onClick={() => setOpen(!open)}><i className="fa-solid fa-bars" /></button>
      <div className="ms-auto text-end small"><strong>{user.name}</strong><br /><span className="text-muted">{user.role}</span></div></header>
      <main className="content">{children}</main></div></>);
}
