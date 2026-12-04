// Signed-in user, community, role helpers and shared look-up lists (units, people, vendors, amenities).
import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { api, isDemo, setDemo, setTokens, setUnauthorizedHandler, tokens } from './api';

export type Role = 'SUPER_ADMIN' | 'ADMIN' | 'MANAGER' | 'OWNER' | 'STAFF' | 'VENDOR' | 'SECURITY' | 'RESIDENT';
export type User = { id: number; email: string; firstName: string; lastName: string; role: Role; unitId?: number; phone?: string;
  residentType?: string; avatarUrl?: string; directoryOptIn?: boolean; notifyEmail?: boolean; notifySms?: boolean; notifyPush?: boolean; active?: boolean };
export type Community = Record<string, any> & { id: number; name: string; type: string };

export type Lookups = {
  units: any[]; users: any[]; vendors: any[]; amenities: any[];
  unitLabel: (id?: number | null) => string;
  userName: (id?: number | null) => string;
  vendorName: (id?: number | null) => string;
  amenityName: (id?: number | null) => string;
  refresh: () => void;
};

type Session = {
  user: User | null;
  community: Community | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  acceptTokens: (r: { accessToken: string; refreshToken: string; user: User; community: Community }) => void;
  logout: () => void;
  setUser: (u: User) => void;
  setCommunity: (c: Community) => void;
  isStaff: boolean;
  isAdmin: boolean;
  lookups: Lookups;
};

const Ctx = createContext<Session>(null as unknown as Session);
export const useSession = () => useContext(Ctx);

const STAFF: Role[] = ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'STAFF', 'SECURITY'];
const ADMIN: Role[] = ['SUPER_ADMIN', 'ADMIN', 'MANAGER'];

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [community, setCommunity] = useState<Community | null>(null);
  const [ready, setReady] = useState(false);
  const [lk, setLk] = useState({ units: [] as any[], users: [] as any[], vendors: [] as any[], amenities: [] as any[] });
  const [lkTick, setLkTick] = useState(0);

  const logout = useCallback(() => {
    setTokens(null, null);
    setUser(null);
    setCommunity(null);
    if (isDemo()) setDemo(false);
    window.location.hash = '/';
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => { setUser(null); setCommunity(null); });
    if (!tokens().access && !isDemo()) { setReady(true); return; }
    if (isDemo() && !tokens().access) { setReady(true); return; }
    api.get('/api/auth/me').then((r) => { setUser(r.user); setCommunity(r.community); })
      .catch(() => setTokens(null, null)).finally(() => setReady(true));
  }, []);

  const staff = !!user && STAFF.includes(user.role);
  const admin = !!user && ADMIN.includes(user.role);

  // shared look-up lists, loaded once after sign-in
  useEffect(() => {
    if (!user) return;
    const safe = (p: Promise<any>) => p.then((r) => r?.content ?? r ?? []).catch(() => []);
    Promise.all([
      safe(api.get('/api/units?size=2000&sort=number')),
      staff ? safe(api.get('/api/users?size=2000')) : safe(api.get('/api/directory?size=2000')),
      staff ? safe(api.get('/api/vendors?size=500')) : Promise.resolve([]),
      safe(api.get('/api/amenities?size=200')),
    ]).then(([units, users, vendors, amenities]) => setLk({ units, users, vendors, amenities }));
  }, [user?.id, staff, lkTick]);

  const by = (list: any[]) => new Map(list.map((x) => [x.id, x]));
  const uMap = by(lk.units), pMap = by(lk.users), vMap = by(lk.vendors), aMap = by(lk.amenities);
  const lookups: Lookups = {
    ...lk,
    unitLabel: (id) => { const u = id ? uMap.get(id) : null; return u ? `${u.building ? u.building + ' · ' : ''}${u.number}` : id ? '#' + id : '—'; },
    userName: (id) => { const u = id ? pMap.get(id) : null; return u ? `${u.firstName} ${u.lastName}` : id ? (id === user?.id ? `${user.firstName} ${user.lastName}` : 'User #' + id) : '—'; },
    vendorName: (id) => (id ? vMap.get(id)?.name ?? 'Vendor #' + id : '—'),
    amenityName: (id) => (id ? aMap.get(id)?.name ?? '#' + id : '—'),
    refresh: () => setLkTick((t) => t + 1),
  };

  const acceptTokens: Session['acceptTokens'] = (r) => {
    setTokens(r.accessToken, r.refreshToken);
    setUser(r.user);
    setCommunity(r.community);
  };

  const login = async (email: string, password: string) => {
    const r = await api.post('/api/auth/login', { email, password });
    acceptTokens(r);
  };

  return (
    <Ctx.Provider value={{ user, community, ready, login, acceptTokens, logout, setUser, setCommunity, isStaff: staff, isAdmin: admin, lookups }}>
      {children}
    </Ctx.Provider>
  );
}
