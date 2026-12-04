import { useState } from 'react';
import { api, isDemo, serverUrl } from '../lib/api';
import { useSession } from '../lib/session';
import { ago, money, toCents } from '../lib/format';
import { ResourcePage } from '../components/ResourcePage';
import { Badge, Button, Card, ErrorBox, Field, Tabs, useAsync, useToast } from '../components/ui';
import * as S from '../lib/schemas';

export default function Settings({ profileOnly }: { profileOnly?: boolean }) {
  const [tab, setTab] = useState(profileOnly ? 'profile' : 'community');
  const tabs = profileOnly ? [{ key: 'profile', label: 'My profile' }] : [
    { key: 'community', label: 'Community' }, { key: 'parking', label: 'Parking & billing rules' }, { key: 'units', label: 'Units' },
    { key: 'integrations', label: 'Integrations & API' }, { key: 'audit', label: 'Audit log' }, { key: 'profile', label: 'My profile' },
  ];
  return (
    <div>
      <div className="page-head"><div><h1>{profileOnly ? 'My profile' : 'Settings'}</h1><p>{profileOnly ? 'Your details and notification preferences.' : 'Community details, rules, integrations and security.'}</p></div></div>
      <Tabs value={tab} onChange={setTab} tabs={tabs} />
      {tab === 'community' && <CommunitySettings />}
      {tab === 'parking' && <RulesSettings />}
      {tab === 'units' && <ResourcePage def={S.units} embedded />}
      {tab === 'integrations' && <Integrations />}
      {tab === 'audit' && <Audit />}
      {tab === 'profile' && <Profile />}
    </div>
  );
}

function useCommunityForm() {
  const { community, setCommunity } = useSession();
  const toast = useToast();
  const [f, setF] = useState<any>({ ...community });
  const [err, setErr] = useState<string>();
  const save = async () => {
    try { const c = await api.put('/api/community', f); setCommunity(c); toast('Settings saved'); } catch (e: any) { setErr(e.message); }
  };
  return { f, set: (k: string, v: any) => setF({ ...f, [k]: v }), save, err, setF };
}

function CommunitySettings() {
  const { f, set, save, err, setF } = useCommunityForm();
  const toast = useToast();
  return (
    <div className="grid cols-2">
      <Card title="Community">
        <div className="form-grid">
          <Field label="Name" full><input type="text" value={f.name || ''} onChange={(e) => set('name', e.target.value)} /></Field>
          <Field label="Type"><select value={f.type} onChange={(e) => set('type', e.target.value)}>{[['HOA', 'HOA'], ['CONDO', 'Condo'], ['APARTMENT', 'Apartments'], ['GATED', 'Gated'], ['SENIOR_55', '55+'], ['MIXED', 'Mixed']].map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></Field>
          <Field label="Time zone"><select value={f.timezone} onChange={(e) => set('timezone', e.target.value)}>{['America/New_York', 'America/Chicago', 'America/Denver', 'America/Phoenix', 'America/Los_Angeles', 'America/Anchorage', 'Pacific/Honolulu', 'America/Puerto_Rico'].map((z) => <option key={z}>{z}</option>)}</select></Field>
          <Field label="Address" full><input type="text" value={f.addressLine || ''} onChange={(e) => set('addressLine', e.target.value)} /></Field>
          <Field label="City"><input type="text" value={f.city || ''} onChange={(e) => set('city', e.target.value)} /></Field>
          <div className="form-grid" style={{ gap: 10 }}>
            <Field label="State"><input type="text" maxLength={2} value={f.state || ''} onChange={(e) => set('state', e.target.value.toUpperCase())} /></Field>
            <Field label="ZIP"><input type="text" value={f.zip || ''} onChange={(e) => set('zip', e.target.value)} /></Field>
          </div>
          <Field label="Office email"><input type="email" value={f.contactEmail || ''} onChange={(e) => set('contactEmail', e.target.value)} /></Field>
          <Field label="Office phone"><input type="tel" value={f.contactPhone || ''} onChange={(e) => set('contactPhone', e.target.value)} /></Field>
          <Field label="Brand color"><input type="color" value={f.primaryColor || '#2F5BEA'} onChange={(e) => set('primaryColor', e.target.value)} style={{ padding: 4 }} /></Field>
        </div>
        <ErrorBox text={err} />
        <Button kind="primary" className="mt" onClick={save}>Save</Button>
      </Card>
      <Card title="Resident sign-up">
        <p className="muted">Residents download the app and join with this code. Change it if it was shared too widely.</p>
        <div className="row"><span className="mono strong" style={{ fontSize: 26, letterSpacing: '.12em' }}>{f.inviteCode}</span>
          <Button size="sm" onClick={() => api.post('/api/community/invite-code').then((c) => { setF({ ...f, inviteCode: c.inviteCode }); toast('New code created'); })}>New code</Button></div>
        <div className="mt small muted">Server address for the mobile app: <span className="mono">{serverUrl() || window.location.origin}</span></div>
      </Card>
    </div>
  );
}

function RulesSettings() {
  const { f, set, save, err } = useCommunityForm();
  const dollars = (k: string) => <input type="text" defaultValue={((f[k] || 0) / 100).toFixed(2)} onChange={(e) => set(k, toCents(e.target.value))} />;
  return (
    <div className="grid cols-2">
      <Card title="Vehicles & parking">
        <div className="form-grid">
          <Field label="Max vehicles per home"><input type="number" value={f.maxVehiclesPerUnit} onChange={(e) => set('maxVehiclesPerUnit', Number(e.target.value))} /></Field>
          <Field label="Visitor permit max hours"><input type="number" value={f.visitorParkingMaxHours} onChange={(e) => set('visitorParkingMaxHours', Number(e.target.value))} /></Field>
          <Field label="Visitor permits per home / month"><input type="number" value={f.visitorParkingMaxPassesPerMonth} onChange={(e) => set('visitorParkingMaxPassesPerMonth', Number(e.target.value))} /></Field>
          <Field label="Default violation fine ($)">{dollars('parkingViolationFineCents')}</Field>
        </div>
      </Card>
      <Card title="Dues & voting">
        <div className="form-grid">
          <Field label="Default monthly dues ($)">{dollars('defaultDuesCents')}</Field>
          <Field label="Dues day of month"><input type="number" min={1} max={28} value={f.duesDayOfMonth} onChange={(e) => set('duesDayOfMonth', Number(e.target.value))} /></Field>
          <label className="check full"><input type="checkbox" checked={!!f.votePerUnit} onChange={(e) => set('votePerUnit', e.target.checked)} /> One vote per household (weighted by unit vote weight)</label>
        </div>
        <p className="small muted">Current default dues: {money(f.defaultDuesCents)}. Late fees and reminders run automatically every morning.</p>
      </Card>
      <div className="span-2"><ErrorBox text={err} /><Button kind="primary" onClick={save}>Save rules</Button></div>
    </div>
  );
}

function Integrations() {
  const toast = useToast();
  const [key, setKey] = useState<string>();
  const base = serverUrl() || window.location.origin;
  return (
    <div className="stack">
      <div className="grid cols-3">
        {[['Stripe', 'Card & ACH payments', 'Set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET on the server. Webhook URL: /api/payments/stripe/webhook'],
          ['QuickBooks & Xero', 'Accounting sync', 'Download journal entries under Accounting → Exports and import them. Or use a webhook + Zapier for live sync.'],
          ['E-signature', 'DocuSign, Dropbox Sign, PandaDoc', 'Leases fire “lease.signature_requested”; your e-sign tool calls /api/integrations/esign/callback when signed.'],
          ['Smart access', 'Gates, smart locks, LPR cameras', 'Gate controllers POST plates to /api/gate/plate-event and get OPEN/DENY. Webhooks fire on visitor & guest check-in.'],
          ['Amazon Web Services', 'S3, SES email, SNS SMS & push', 'Set S3_BUCKET, SES_FROM, SNS_ENABLED on the server (see docs/AWS.md).'],
          ['REST API', 'Everything is an API', `Interactive docs: ${base}/swagger-ui.html`]].map(([t, s, d]) => (
          <Card key={t} title={t}><div className="small strong muted">{s}</div><p className="small" style={{ marginBottom: 0 }}>{d}</p></Card>
        ))}
      </div>
      <Card title="Integration key" actions={<Button size="sm" onClick={() => api.post('/api/integrations/key').then((r) => setKey(r.key))}>Create / rotate key</Button>}>
        <p className="small muted">Outside systems (e-signature callback, gate hardware) send this in the <span className="mono">X-CommunityNest-Key</span> header. It's shown only once.</p>
        {key && <div className="ok-box mono">{key}</div>}
      </Card>
      <ResourcePage def={{ ...S.webhooks, headerActions: () => <Button onClick={() => api.post('/api/integrations/webhooks/test').then(() => toast('Test event sent'))}>Send test event</Button> }} embedded />
    </div>
  );
}

function Audit() {
  const { data } = useAsync(() => api.get('/api/integrations/audit-log'), []);
  return (
    <Card pad={false}>
      <div className="table-wrap"><table className="table table-cards">
        <thead><tr><th>When</th><th>Who</th><th>Action</th><th>What</th><th>IP</th></tr></thead>
        <tbody>{(data?.content ?? []).map((l: any) => <tr key={l.id}><td data-label="When">{ago(l.createdAt)}</td><td data-label="Who">{l.userEmail}</td><td data-label="Action"><Badge value={l.action} plain tone={l.action === 'DELETE' ? 'red' : l.action === 'EXPORT' ? 'violet' : 'blue'} /></td><td data-label="What" className="mono small">{l.resource}</td><td data-label="IP" className="small muted">{l.ip}</td></tr>)}</tbody>
      </table></div>
    </Card>
  );
}

function Profile() {
  const { user, setUser } = useSession();
  const toast = useToast();
  const [f, setF] = useState<any>({ ...user });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '' });
  const [textSize, setTextSize] = useState(localStorage.getItem('cn.text') || 'normal');
  const set = (k: string, v: any) => setF({ ...f, [k]: v });
  return (
    <div className="grid cols-2">
      <Card title="My details">
        <div className="form-grid">
          <Field label="First name"><input type="text" value={f.firstName} onChange={(e) => set('firstName', e.target.value)} /></Field>
          <Field label="Last name"><input type="text" value={f.lastName} onChange={(e) => set('lastName', e.target.value)} /></Field>
          <Field label="Phone" full><input type="tel" value={f.phone || ''} onChange={(e) => set('phone', e.target.value)} /></Field>
          <label className="check full"><input type="checkbox" checked={f.directoryOptIn !== false} onChange={(e) => set('directoryOptIn', e.target.checked)} /> Show me in the resident directory</label>
          <label className="check"><input type="checkbox" checked={!!f.notifyPush} onChange={(e) => set('notifyPush', e.target.checked)} /> Push notifications</label>
          <label className="check"><input type="checkbox" checked={!!f.notifyEmail} onChange={(e) => set('notifyEmail', e.target.checked)} /> Email</label>
          <label className="check"><input type="checkbox" checked={!!f.notifySms} onChange={(e) => set('notifySms', e.target.checked)} /> Text messages (SMS)</label>
        </div>
        <Button kind="primary" className="mt" onClick={() => api.put('/api/auth/me', f).then((u) => { setUser(u); toast('Saved'); })}>Save</Button>
      </Card>
      <div className="stack">
        <Card title="Display">
          <div className="row">
            <span>Text size</span>
            <div className="chips">{['normal', 'large'].map((t) => <button key={t} className={'chip' + (textSize === t ? ' on' : '')} onClick={() => { setTextSize(t); localStorage.setItem('cn.text', t); document.documentElement.dataset.text = t; }}>{t === 'large' ? 'Large (easier to read)' : 'Normal'}</button>)}</div>
          </div>
        </Card>
        {!isDemo() && <Card title="Change password">
          <div className="stack">
            <Field label="Current password"><input type="password" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} /></Field>
            <Field label="New password" hint="8+ characters"><input type="password" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} /></Field>
            <Button onClick={() => api.post('/api/auth/change-password', pw).then(() => { toast('Password changed'); setPw({ currentPassword: '', newPassword: '' }); }).catch((e) => toast(e.message, true))}>Change password</Button>
          </div>
        </Card>}
      </div>
    </div>
  );
}
