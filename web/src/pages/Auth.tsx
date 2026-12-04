import { useState } from 'react';
import { api, isDemo, serverUrl, setDemo, setServerUrl } from '../lib/api';
import { useSession } from '../lib/session';
import { registerPush } from '../lib/native';
import { Icon } from '../components/icons';
import { Button, ErrorBox, Field } from '../components/ui';

function Hero() {
  const features = [['dollar', 'Dues, rent & online payments'], ['wrench', 'Maintenance with vendors'], ['qr', 'Visitor passes & QR gate'], ['car', 'Vehicles & parking'],
    ['key', 'Leases & screening'], ['chart', 'Accounting & reports'], ['vote', 'E-voting & announcements'], ['bed', 'Short-stay front desk']];
  return (
    <div className="auth-hero">
      <div className="row" style={{ fontWeight: 800, fontSize: 20 }}><img src="./icon.svg" width={38} height={38} style={{ borderRadius: 10 }} alt="" />CommunityNest</div>
      <div>
        <h1>Run your whole community from one beautiful app.</h1>
        <p>HOAs, condos, apartments, gated and 55+ communities — built for thousands of residents, on every phone and laptop.</p>
        <div className="features">{features.map(([i, t]) => <div key={t} className="feature"><Icon name={i} size={18} />{t}</div>)}</div>
      </div>
      <div className="small" style={{ opacity: .7 }}>Works on iPhone, Android, Windows, Mac & Linux</div>
    </div>
  );
}

export function Login() {
  const { login, acceptTokens } = useSession();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [reg, setReg] = useState({ inviteCode: '', firstName: '', lastName: '', phone: '' });
  const [showServer, setShowServer] = useState(false);
  const [server, setServer] = useState(serverUrl());

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setErr(undefined);
    setBusy(true);
    try {
      if (mode === 'login') await login(email, password);
      else acceptTokens(await api.post('/api/auth/register', { ...reg, email, password }));
      registerPush();
    } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  };

  const demo = async (role: string) => {
    setDemo(true);
    setBusy(true);
    try { await login(`${role}@demo.communitynest.app`, 'demo'); } finally { setBusy(false); }
  };

  return (
    <div className="auth">
      <Hero />
      <div className="auth-form">
        <form className="box stack" onSubmit={submit}>
          <div>
            <h2 style={{ fontSize: 26 }}>{mode === 'login' ? 'Welcome back' : 'Join your community'}</h2>
            <p className="muted" style={{ marginTop: 6 }}>{mode === 'login' ? 'Sign in to your community account.' : 'Use the invite code from your community office.'}</p>
          </div>
          {mode === 'register' && <>
            <Field label="Invite code"><input type="text" value={reg.inviteCode} onChange={(e) => setReg({ ...reg, inviteCode: e.target.value.toUpperCase() })} placeholder="e.g. MAPLE2026" required /></Field>
            <div className="form-grid">
              <Field label="First name"><input type="text" value={reg.firstName} onChange={(e) => setReg({ ...reg, firstName: e.target.value })} required /></Field>
              <Field label="Last name"><input type="text" value={reg.lastName} onChange={(e) => setReg({ ...reg, lastName: e.target.value })} required /></Field>
            </div>
          </>}
          <Field label="Email"><input type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
          <Field label="Password"><input type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} minLength={mode === 'register' ? 8 : undefined} value={password} onChange={(e) => setPassword(e.target.value)} required /></Field>
          <ErrorBox text={err} />
          <Button kind="primary" size="lg" className="block" loading={busy} type="submit">{mode === 'login' ? 'Sign in' : 'Create account'}</Button>
          <div className="row between small">
            <a href="#" onClick={(e) => { e.preventDefault(); setMode(mode === 'login' ? 'register' : 'login'); }}>{mode === 'login' ? 'New resident? Join with invite code' : 'Have an account? Sign in'}</a>
            <a href="#" onClick={(e) => { e.preventDefault(); setShowServer(!showServer); }}>Server</a>
          </div>
          {showServer && (
            <div className="card" style={{ padding: 14 }}>
              <Field label="Community server address" hint="from your community office">
                <input type="url" value={server} placeholder="https://community.example.com" onChange={(e) => setServer(e.target.value)} />
              </Field>
              <Button size="sm" className="mt" onClick={() => { setServerUrl(server || null); location.reload(); }}>Save server</Button>
            </div>
          )}
          <div style={{ borderTop: '1px solid var(--border)', paddingTop: 16 }}>
            <div className="small strong muted" style={{ marginBottom: 8 }}>OR EXPLORE THE DEMO AS…</div>
            <div className="demo-tiles">
              {[['admin', 'Board admin', 'settings'], ['manager', 'Manager', 'building'], ['resident', 'Resident', 'home'], ['guard', 'Gate guard', 'shield'], ['owner', 'Landlord', 'key'], ['vendor', 'Vendor', 'truck']].map(([r, l, i]) => (
                <div key={r} className="demo-tile" onClick={() => demo(r)}><Icon name={i} size={20} />{l}</div>
              ))}
            </div>
            {isDemo() && <p className="small muted">Demo mode is on.</p>}
          </div>
        </form>
      </div>
    </div>
  );
}

/** Brand-new install: create the community and its first administrator. */
export function Setup({ onDone }: { onDone: () => void }) {
  const { acceptTokens } = useSession();
  const [f, setF] = useState({ communityName: '', type: 'HOA', city: '', state: '', firstName: '', lastName: '', email: '', password: '' });
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: string) => setF({ ...f, [k]: v });
  return (
    <div className="auth">
      <Hero />
      <div className="auth-form">
        <form className="box stack" onSubmit={async (e) => {
          e.preventDefault(); setBusy(true); setErr(undefined);
          try { acceptTokens(await api.post('/api/setup', f)); onDone(); } catch (x: any) { setErr(x.message); } finally { setBusy(false); }
        }}>
          <div><h2 style={{ fontSize: 26 }}>Create your community</h2><p className="muted" style={{ marginTop: 6 }}>Takes one minute. You'll be the administrator.</p></div>
          <Field label="Community name"><input type="text" required value={f.communityName} onChange={(e) => set('communityName', e.target.value)} placeholder="Oak Hollow HOA" /></Field>
          <div className="form-grid">
            <Field label="Type"><select value={f.type} onChange={(e) => set('type', e.target.value)}>
              {[['HOA', 'HOA'], ['CONDO', 'Condo association'], ['APARTMENT', 'Apartment community'], ['GATED', 'Gated community'], ['SENIOR_55', '55+ community'], ['MIXED', 'Mixed / other']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select></Field>
            <Field label="State"><input type="text" maxLength={2} value={f.state} onChange={(e) => set('state', e.target.value.toUpperCase())} placeholder="TX" /></Field>
            <Field label="City"><input type="text" value={f.city} onChange={(e) => set('city', e.target.value)} /></Field>
            <span />
            <Field label="Your first name"><input type="text" required value={f.firstName} onChange={(e) => set('firstName', e.target.value)} /></Field>
            <Field label="Your last name"><input type="text" required value={f.lastName} onChange={(e) => set('lastName', e.target.value)} /></Field>
          </div>
          <Field label="Your email"><input type="email" required value={f.email} onChange={(e) => set('email', e.target.value)} /></Field>
          <Field label="Choose a password" hint="8+ characters"><input type="password" required minLength={8} value={f.password} onChange={(e) => set('password', e.target.value)} /></Field>
          <ErrorBox text={err} />
          <Button kind="primary" size="lg" className="block" loading={busy} type="submit">Create community</Button>
        </form>
      </div>
    </div>
  );
}

/** Mobile app first launch: where is the community's server? */
export function ServerSetup() {
  const [url, setUrl] = useState('');
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);
  return (
    <div className="auth">
      <Hero />
      <div className="auth-form">
        <form className="box stack" onSubmit={async (e) => {
          e.preventDefault(); setBusy(true); setErr(undefined);
          let u = url.trim().replace(/\/+$/, '');
          if (!/^https?:\/\//.test(u)) u = 'https://' + u;
          try {
            const r = await fetch(u + '/api/setup/status');
            if (!r.ok) throw new Error();
            setServerUrl(u); location.reload();
          } catch { setErr("Couldn't reach that server. Check the address (ask your community office)."); } finally { setBusy(false); }
        }}>
          <div className="row"><img src="./icon.svg" width={44} height={44} style={{ borderRadius: 12 }} alt="" /><h2 style={{ fontSize: 24 }}>CommunityNest</h2></div>
          <p className="muted">Enter your community's server address. Your community office can give it to you.</p>
          <Field label="Server address"><input type="text" inputMode="url" autoCapitalize="none" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="community.example.com" required /></Field>
          <ErrorBox text={err} />
          <Button kind="primary" size="lg" className="block" loading={busy} type="submit">Continue</Button>
          <Button size="lg" className="block" type="button" onClick={() => { setDemo(true); location.reload(); }}>Try the demo instead</Button>
        </form>
      </div>
    </div>
  );
}
