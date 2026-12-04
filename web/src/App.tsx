import { lazy, ReactNode, Suspense, useEffect, useState } from 'react';
import { api, isDemo, needsServer, setDemo, setTokens } from './lib/api';
import { demoReset } from './lib/demo';
import { navigate, useRoute } from './lib/router';
import { Role, useSession } from './lib/session';
import { ago } from './lib/format';
import { Icon } from './components/icons';
import { Avatar, Loading, useAsync } from './components/ui';
import { ResourcePage } from './components/ResourcePage';
import * as S from './lib/schemas';
import { Login, ServerSetup, Setup } from './pages/Auth';
import { Dashboard } from './pages/Dashboard';

const Maintenance = lazy(() => import('./pages/Maintenance'));
const Gate = lazy(() => import('./pages/Gate'));
const Parking = lazy(() => import('./pages/Parking'));
const Billing = lazy(() => import('./pages/Billing'));
const Accounting = lazy(() => import('./pages/Accounting'));
const Leasing = lazy(() => import('./pages/Leasing'));
const Stay = lazy(() => import('./pages/Stay'));
const Polls = lazy(() => import('./pages/Polls'));
const Chat = lazy(() => import('./pages/Chat'));
const People = lazy(() => import('./pages/People'));
const Settings = lazy(() => import('./pages/Settings'));
const Visitors = lazy(() => import('./pages/Visitors'));
const Amenities = lazy(() => import('./pages/Amenities'));

type NavItem = { path: string; label: string; icon: string; roles?: Role[] | 'staff' | 'admin' };
const NAV: { group: string; items: NavItem[] }[] = [
  { group: '', items: [{ path: '/', label: 'Dashboard', icon: 'grid' }] },
  { group: 'Residents & leasing', items: [
    { path: '/people', label: 'People', icon: 'users', roles: 'staff' },
    { path: '/units', label: 'Units', icon: 'building', roles: 'staff' },
    { path: '/leasing', label: 'Leasing', icon: 'key' },
  ] },
  { group: 'Money', items: [
    { path: '/billing', label: 'Billing & payments', icon: 'dollar' },
    { path: '/accounting', label: 'Accounting & reports', icon: 'chart', roles: ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'OWNER'] },
    { path: '/vendors', label: 'Vendors', icon: 'truck', roles: 'staff' },
  ] },
  { group: 'Operations', items: [
    { path: '/maintenance', label: 'Maintenance', icon: 'wrench' },
    { path: '/amenities', label: 'Amenities', icon: 'pool' },
    { path: '/documents', label: 'Documents', icon: 'file' },
  ] },
  { group: 'Security & parking', items: [
    { path: '/visitors', label: 'Visitors', icon: 'qr' },
    { path: '/gate', label: 'Gate console', icon: 'shield', roles: 'staff' },
    { path: '/parking', label: 'Vehicles & parking', icon: 'car' },
  ] },
  { group: 'Community', items: [
    { path: '/announcements', label: 'Announcements', icon: 'megaphone' },
    { path: '/events', label: 'Events', icon: 'calendar' },
    { path: '/polls', label: 'Polls & voting', icon: 'vote' },
    { path: '/chat', label: 'Messages', icon: 'chat' },
    { path: '/marketplace', label: 'Marketplace', icon: 'store' },
    { path: '/directory', label: 'Directory', icon: 'phone' },
  ] },
  { group: 'Hospitality', items: [{ path: '/stay', label: 'Short stays', icon: 'bed', roles: 'staff' }] },
  { group: 'Admin', items: [{ path: '/settings', label: 'Settings', icon: 'settings', roles: 'admin' }] },
];

function allowed(item: NavItem, role: Role, staff: boolean, admin: boolean) {
  if (!item.roles) return role !== 'VENDOR' || ['/', '/maintenance', '/chat'].includes(item.path);
  if (item.roles === 'staff') return staff;
  if (item.roles === 'admin') return admin;
  return item.roles.includes(role);
}

export default function App() {
  const { user, ready } = useSession();
  const route = useRoute();
  const [setup, setSetup] = useState<boolean | null>(null);

  useEffect(() => {
    if (needsServer() || isDemo()) { setSetup(false); return; }
    api.get('/api/setup/status').then((r) => setSetup(!!r.needsSetup)).catch(() => setSetup(false));
  }, []);

  useEffect(() => {
    if ('serviceWorker' in navigator && location.protocol.startsWith('http') && !location.hostname.match(/^(localhost|127\.)/)) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }, []);

  if (!ready || setup === null) return <div style={{ height: '100%', display: 'grid', placeItems: 'center' }}><Loading /></div>;
  if (needsServer()) return <ServerSetup />;
  if (setup && !user) return <Setup onDone={() => setSetup(false)} />;
  if (!user) return <Login />;
  return <Shell path={route.path} />;
}

function Shell({ path }: { path: string }) {
  const s = useSession();
  const { user, community, isStaff, isAdmin, logout } = s;
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('cn.theme') || 'light');
  useEffect(() => { document.documentElement.dataset.theme = theme; localStorage.setItem('cn.theme', theme); }, [theme]);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => { if (community?.primaryColor) document.documentElement.style.setProperty('--brand', community.primaryColor); }, [community?.primaryColor]);

  const nav = NAV.map((g) => ({ ...g, items: g.items.filter((i) => allowed(i, user!.role, isStaff, isAdmin)) })).filter((g) => g.items.length);
  const page = pageFor(path, s);
  const isActive = (p: string) => (p === '/' ? path === '/' : path.startsWith(p));
  const tabs = isStaff
    ? [['/', 'Home', 'grid'], ['/maintenance', 'Requests', 'wrench'], ['/gate', 'Gate', 'shield'], ['/billing', 'Billing', 'dollar'], ['/chat', 'Chat', 'chat']]
    : [['/', 'Home', 'home'], ['/billing', 'Pay', 'dollar'], ['/visitors', 'Guests', 'qr'], ['/maintenance', 'Requests', 'wrench'], ['/chat', 'Chat', 'chat']];

  return (
    <div className="shell">
      <aside className={'sidebar' + (open ? ' open' : '')}>
        <div className="brand">
          <img src="./icon.svg" alt="" />
          <div>CommunityNest<small>{community?.name}</small></div>
        </div>
        <nav className="nav">
          {nav.map((g) => (
            <div className="nav-group" key={g.group || 'main'}>
              {g.group && <span>{g.group}</span>}
              {g.items.map((i) => <a key={i.path} href={'#' + i.path} className={isActive(i.path) ? 'active' : ''}><Icon name={i.icon} size={18} />{i.label}</a>)}
            </div>
          ))}
        </nav>
        <div className="sidebar-foot">
          <a href="#/profile" className="row" style={{ color: 'inherit' }}>
            <Avatar name={`${user!.firstName} ${user!.lastName}`} small />
            <div style={{ minWidth: 0 }}><div style={{ color: '#fff', fontWeight: 600 }}>{user!.firstName} {user!.lastName}</div><div className="small">{user!.role.replace('_', ' ').toLowerCase()}</div></div>
          </a>
        </div>
      </aside>
      {open && <div className="overlay" style={{ zIndex: 55 }} onClick={() => setOpen(false)} />}
      <div className="main">
        {isDemo() && <div className="demo-banner">You're exploring the CommunityNest demo with sample data.
          <button onClick={() => { const r = user!.role === 'RESIDENT' ? 'admin' : 'resident'; demoSwitch(r); }}>Switch to {user!.role === 'RESIDENT' ? 'admin' : 'resident'} view</button>
          <button onClick={() => { setDemo(false); setTokens(null, null); demoReset(); location.hash = '/'; location.reload(); }}>Exit demo</button></div>}
        <header className="topbar">
          <button className="icon-btn menu-btn" onClick={() => setOpen(true)} aria-label="Menu"><Icon name="menu" /></button>
          <div className="search"><Icon name="search" size={16} /><input placeholder="Search plate, unit, resident…" onKeyDown={(e) => {
            const v = (e.target as HTMLInputElement).value.trim();
            if (e.key === 'Enter' && v) navigate(isStaff ? `/gate?plate=${encodeURIComponent(v)}` : '/directory');
          }} /></div>
          <div className="spacer" />
          <button className="icon-btn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Toggle dark mode"><Icon name={theme === 'dark' ? 'sun' : 'moon'} /></button>
          <Notifications />
          <button className="icon-btn" onClick={logout} aria-label="Sign out" title="Sign out"><Icon name="logout" /></button>
        </header>
        <main className="content">
          <Suspense fallback={<Loading />}>{page}</Suspense>
        </main>
        <nav className="tabbar">
          {tabs.map(([p, l, i]) => <a key={p} href={'#' + p} className={isActive(p) ? 'active' : ''}><Icon name={i} size={21} />{l}</a>)}
        </nav>
      </div>
    </div>
  );
}

function demoSwitch(role: string) {
  api.post('/api/auth/login', { email: `${role}@demo.communitynest.app`, password: 'demo' }).then((r) => {
    setTokens(r.accessToken, r.refreshToken);
    location.hash = '/';
    location.reload();
  });
}

function pageFor(path: string, s: ReturnType<typeof useSession>): ReactNode {
  const seg = '/' + (path.split('/')[1] || '');
  switch (seg) {
    case '/': return <Dashboard />;
    case '/people': return <People />;
    case '/units': return <ResourcePage def={S.units} />;
    case '/leasing': return <Leasing />;
    case '/billing': return <Billing />;
    case '/accounting': return <Accounting />;
    case '/vendors': return <ResourcePage def={S.vendors} />;
    case '/maintenance': return <Maintenance />;
    case '/amenities': return <Amenities />;
    case '/documents': return <ResourcePage def={S.documents} />;
    case '/visitors': return <Visitors />;
    case '/gate': return <Gate />;
    case '/parking': return <Parking />;
    case '/announcements': return <ResourcePage def={S.announcements} />;
    case '/events': return <ResourcePage def={S.events} />;
    case '/polls': return <Polls />;
    case '/chat': return <Chat />;
    case '/marketplace': return <ResourcePage def={S.listings} />;
    case '/directory': return <People directoryOnly />;
    case '/stay': return <Stay />;
    case '/settings': return s.isAdmin ? <Settings /> : <Settings profileOnly />;
    case '/profile': return <Settings profileOnly />;
    default: return <Dashboard />;
  }
}

function Notifications() {
  const [open, setOpen] = useState(false);
  const count = useAsync(() => api.get('/api/notifications/unread-count'), [open]);
  const list = useAsync(() => (open ? api.get('/api/notifications') : Promise.resolve(null)), [open]);
  useEffect(() => { const t = setInterval(count.reload, 60000); return () => clearInterval(t); }, []);
  const n = count.data?.count || 0;
  return (
    <div style={{ position: 'relative' }}>
      <button className="icon-btn" onClick={() => setOpen(!open)} aria-label="Notifications"><Icon name="bell" />{n > 0 && <span className="dot">{n > 9 ? '9+' : n}</span>}</button>
      {open && (
        <div className="popover">
          <div className="row between" style={{ padding: '12px 14px', borderBottom: '1px solid var(--border)' }}>
            <span className="strong">Notifications</span>
            <button className="btn sm ghost" onClick={() => api.post('/api/notifications/read-all').then(() => { count.reload(); list.reload(); })}>Mark all read</button>
          </div>
          {(list.data?.content ?? []).length === 0 && <div className="empty small">You're all caught up.</div>}
          {(list.data?.content ?? []).map((x: any) => (
            <div key={x.id} className={'notif' + (x.readFlag ? '' : ' unread')} onClick={() => { setOpen(false); navigate('/' + (({ requests: 'maintenance', leases: 'leasing', applications: 'leasing' } as Record<string, string>)[x.link] || x.link || '')); }}>
              <Icon name="bell" size={16} className="muted" />
              <div style={{ flex: 1, minWidth: 0 }}><div className="strong small">{x.title}</div><div className="small muted">{x.body}</div><div className="small muted">{ago(x.createdAt)}</div></div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
