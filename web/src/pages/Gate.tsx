import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { useRoute } from '../lib/router';
import { dateTime, money, title } from '../lib/format';
import { Icon } from '../components/icons';
import { ResourcePage } from '../components/ResourcePage';
import { Badge, Button, Card, ErrorBox, Field, Modal, PlateTag, Tabs, useToast } from '../components/ui';
import * as S from '../lib/schemas';

const VERDICT: Record<string, { label: string; icon: string; text: string }> = {
  RESIDENT: { label: 'Resident vehicle', icon: 'check', text: 'Registered to a home in the community. OK to enter.' },
  AUTHORIZED_VISITOR: { label: 'Authorized visitor', icon: 'check', text: 'Has a valid guest pass or parking permit.' },
  UNKNOWN: { label: 'Not registered', icon: 'alert', text: 'No vehicle, pass or permit found. Call the resident or issue a pass.' },
  BANNED: { label: 'Banned vehicle', icon: 'x', text: 'Do not admit. Notify management.' },
};

export default function Gate() {
  const route = useRoute();
  const [tab, setTab] = useState('console');
  return (
    <div>
      <div className="page-head"><div><h1>Gate console</h1><p>Scan guest QR codes, look up plates and log every entry and exit.</p></div></div>
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'console', label: 'Console' }, { key: 'log', label: 'Gate log' }]} />
      {tab === 'console' ? <Console initialPlate={route.query.get('plate') || ''} /> : <ResourcePage def={S.gateLogs} embedded />}
    </div>
  );
}

function Console({ initialPlate }: { initialPlate: string }) {
  const toast = useToast();
  const { lookups: lk } = useSession();
  const [plate, setPlate] = useState(initialPlate);
  const [result, setResult] = useState<any>(null);
  const [token, setToken] = useState('');
  const [pass, setPass] = useState<any>(null);
  const [err, setErr] = useState<string>();
  const [scanning, setScanning] = useState(false);
  const [gate, setGate] = useState(localStorage.getItem('cn.gate') || 'Main gate');
  useEffect(() => { localStorage.setItem('cn.gate', gate); }, [gate]);
  useEffect(() => { if (initialPlate) lookup(initialPlate); }, [initialPlate]);

  const lookup = async (p = plate) => {
    if (!p.trim()) return;
    setErr(undefined);
    try { setResult(await api.get(`/api/vehicles/lookup?plate=${encodeURIComponent(p)}`)); } catch (e: any) { setErr(e.message); }
  };
  const logPlate = async (direction: string) => {
    try {
      const r = await api.post('/api/gate/plate-event', { plate: result.plate, direction, gateName: gate, method: 'PLATE' });
      toast(r.action === 'OPEN' ? `${direction === 'IN' ? 'Entry' : 'Exit'} logged – open gate` : 'Logged as DENIED', r.action !== 'OPEN');
    } catch (e: any) { toast(e.message, true); }
  };
  const verify = async (t = token) => {
    if (!t.trim()) return;
    setErr(undefined);
    try { setPass(await api.get(`/api/visitors/verify/${encodeURIComponent(t.trim())}`)); } catch (e: any) { setPass(null); setErr(e.message); }
  };
  const checkIn = async (dir: 'check-in' | 'check-out') => {
    try {
      const log = await api.post(`/api/visitors/${dir}/${encodeURIComponent(pass.pass.token)}?gate=${encodeURIComponent(gate)}`);
      toast(log.allowed ? (dir === 'check-in' ? `${pass.pass.guestName} checked in – resident notified` : 'Checked out') : 'Entry denied: ' + log.note, !log.allowed);
      verify(pass.pass.token);
    } catch (e: any) { toast(e.message, true); }
  };

  const v = result ? VERDICT[result.verdict] : null;
  return (
    <div className="grid cols-2">
      <div className="stack">
        <Card title="Licence plate lookup" actions={<select value={gate} onChange={(e) => setGate(e.target.value)} style={{ height: 32, width: 150 }}>{['Main gate', 'North gate', 'Service gate', 'Garage'].map((g) => <option key={g}>{g}</option>)}</select>}>
          <form onSubmit={(e) => { e.preventDefault(); lookup(); }} className="stack">
            <input className="plate-input" placeholder="ABC1234" value={plate} onChange={(e) => setPlate(e.target.value.toUpperCase())} autoFocus />
            <Button kind="primary" size="lg" icon="search" type="submit">Check plate</Button>
          </form>
        </Card>
        {result && v && (
          <>
            <div className={'verdict ' + result.verdict}>
              <Icon name={v.icon} size={40} stroke={2.4} />
              <div><div className="small" style={{ opacity: .85 }}><PlateTag plate={result.plate} /></div><h2>{v.label}</h2><div style={{ opacity: .9 }}>{v.text}</div></div>
            </div>
            <div className="row"><Button kind="success" icon="chevronRight" className="block" onClick={() => logPlate('IN')}>Log entry</Button><Button className="block" onClick={() => logPlate('OUT')}>Log exit</Button></div>
            <Card>
              {result.vehicles.map((c: any) => <div key={c.id} className="list-item"><Icon name="car" /><div style={{ flex: 1 }}><div className="strong">{[c.year, c.color, c.make, c.model].filter(Boolean).join(' ')}</div><div className="small muted">{lk.unitLabel(c.unitId)} · permit {c.permitNumber}</div></div><Badge value={c.status} /></div>)}
              {result.visitorPasses.map((p: any) => <div key={p.id} className="list-item"><Icon name="qr" /><div style={{ flex: 1 }}><div className="strong">Guest: {p.guestName}</div><div className="small muted">Visiting {lk.unitLabel(p.unitId)} · until {dateTime(p.validTo)}</div></div><Badge value={p.status} /></div>)}
              {result.permits.map((p: any) => <div key={p.id} className="list-item"><Icon name="ticket" /><div style={{ flex: 1 }}><div className="strong">{title(p.type)} permit {p.permitCode}</div><div className="small muted">{p.guestName} · until {dateTime(p.endsAt)}</div></div><Badge value={p.status} /></div>)}
              {result.violations.length > 0 && <div className="mt small strong muted">VIOLATION HISTORY</div>}
              {result.violations.map((x: any) => <div key={x.id} className="list-item"><Icon name="alert" /><div style={{ flex: 1 }}>{title(x.type)} · {x.location}<div className="small muted">{dateTime(x.observedAt)}{x.fineCents ? ' · ' + money(x.fineCents) : ''}</div></div><Badge value={x.status} /></div>)}
              {result.similar?.length > 0 && <div className="small muted mt">Similar plates: {result.similar.map((s: any) => s.plate).join(', ')}</div>}
              {!result.vehicles.length && !result.visitorPasses.length && !result.permits.length && !result.violations.length && <div className="muted">No records for this plate.</div>}
            </Card>
          </>
        )}
      </div>
      <div className="stack">
        <Card title="Visitor pass (QR)">
          <form onSubmit={(e) => { e.preventDefault(); verify(); }} className="stack">
            <Field label="Scan or type the pass code"><input type="text" value={token} onChange={(e) => setToken(e.target.value)} placeholder="Pass code" className="mono" /></Field>
            <div className="row">
              <Button kind="primary" icon="check" type="submit" className="block">Verify</Button>
              <Button icon="scan" type="button" className="block" onClick={() => setScanning(true)}>Scan with camera</Button>
            </div>
          </form>
          <p className="small muted" style={{ marginBottom: 0 }}>Demo codes: <span className="mono">demo-sarah</span>, <span className="mono">demo-maria</span>, <span className="mono">demo-amzn</span></p>
        </Card>
        <ErrorBox text={err} />
        {pass && (
          <>
            <div className={'verdict ' + (pass.valid ? 'ok' : 'bad')}>
              <Icon name={pass.valid ? 'check' : 'x'} size={40} stroke={2.4} />
              <div><h2>{pass.valid ? 'Valid pass' : 'Not valid'}</h2><div style={{ opacity: .9 }}>{pass.valid ? `${pass.pass.guestName} → ${pass.unit}` : pass.reason}</div></div>
            </div>
            <Card>
              <dl className="dl">
                <dt>Guest</dt><dd className="strong">{pass.pass.guestName}</dd>
                <dt>Visiting</dt><dd>{pass.unit || '—'}</dd>
                <dt>Type</dt><dd>{title(pass.pass.type)}{pass.pass.recurringDays ? ' · ' + pass.pass.recurringDays : ''}</dd>
                <dt>Valid</dt><dd>{dateTime(pass.pass.validFrom)} → {dateTime(pass.pass.validTo)}</dd>
                <dt>Vehicle</dt><dd><PlateTag plate={pass.pass.vehiclePlate} state={pass.pass.vehicleState} /> {pass.pass.vehicleDescription}</dd>
                <dt>Entries</dt><dd>{pass.pass.usesCount}{pass.pass.maxUses ? ' / ' + pass.pass.maxUses : ''}</dd>
                {pass.pass.notes && <><dt>Note</dt><dd>{pass.pass.notes}</dd></>}
              </dl>
              <div className="row mt">
                <Button kind="success" className="block" disabled={!pass.valid} onClick={() => checkIn('check-in')}>Check in</Button>
                <Button className="block" onClick={() => checkIn('check-out')}>Check out</Button>
              </div>
            </Card>
          </>
        )}
      </div>
      {scanning && <QrScanner onClose={() => setScanning(false)} onCode={(c) => { setScanning(false); const t = c.replace(/^CNPASS:/, ''); setToken(t); verify(t); }} />}
    </div>
  );
}

/** Camera QR scanner using the browser's BarcodeDetector (Chrome / Edge / Android). */
function QrScanner({ onClose, onCode }: { onClose: () => void; onCode: (c: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [msg, setMsg] = useState('Point the camera at the guest\'s QR code');
  useEffect(() => {
    let stream: MediaStream | null = null;
    let stop = false;
    const Detector = (window as any).BarcodeDetector;
    if (!Detector || !navigator.mediaDevices) { setMsg('Camera scanning is not supported on this device – type the code instead.'); return; }
    const det = new Detector({ formats: ['qr_code'] });
    navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(async (s) => {
      stream = s;
      if (!video.current) return;
      video.current.srcObject = s;
      await video.current.play();
      const loop = async () => {
        if (stop || !video.current) return;
        try { const codes = await det.detect(video.current); if (codes[0]?.rawValue) { onCode(codes[0].rawValue); return; } } catch { /* frame not ready */ }
        requestAnimationFrame(loop);
      };
      loop();
    }).catch(() => setMsg('Camera permission denied.'));
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); };
  }, []);
  return (
    <Modal title="Scan QR code" onClose={onClose}>
      <video ref={video} playsInline muted style={{ width: '100%', borderRadius: 12, background: '#000', minHeight: 240 }} />
      <p className="muted small">{msg}</p>
    </Modal>
  );
}
