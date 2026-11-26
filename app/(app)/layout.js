import { requireUser, } from '@/lib/auth'; import { can, NAV } from '@/lib/perms'; import { q1 } from '@/lib/db'; import Shell from '@/components/Shell'; import { logout } from '../actions';
export const dynamic = 'force-dynamic';
export default async function AppLayout({ children }) {
  const [u, o] = await Promise.all([requireUser({ allowChange: true }), q1(`select v from settings where k='org_name'`)]); const org = o?.v || 'Rooms';
  return <Shell user={{ name: u.name, role: u.role }} org={org} nav={NAV.filter(n => !n[3] || can(u, n[3]))} logoutAction={logout}>{children}</Shell>;
}
