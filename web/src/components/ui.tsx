import { createContext, ReactNode, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Icon } from './icons';
import { initials, title } from '../lib/format';

// ---------------------------------------------------------------- toasts
type Toast = { id: number; text: string; error?: boolean };
const ToastCtx = createContext<(text: string, error?: boolean) => void>(() => {});
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((text: string, error = false) => {
    const id = Date.now() + Math.random();
    setItems((t) => [...t, { id, text, error }]);
    setTimeout(() => setItems((t) => t.filter((x) => x.id !== id)), error ? 5000 : 2800);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" role="status">
        {items.map((t) => (
          <div key={t.id} className={'toast' + (t.error ? ' error' : '')}>
            <Icon name={t.error ? 'alert' : 'check'} size={16} /> {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

// ---------------------------------------------------------------- data hook
export function useAsync<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | undefined>();
  const [error, setError] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let live = true;
    setLoading(true);
    fn().then((d) => { if (live) { setData(d); setError(undefined); } })
      .catch((e) => { if (live) setError(e.message || 'Something went wrong'); })
      .finally(() => { if (live) setLoading(false); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, tick]);
  return { data, error, loading, reload: () => setTick((t) => t + 1), setData };
}

// ---------------------------------------------------------------- primitives
export function Button({ children, kind, size, icon, loading, className = '', ...rest }:
  { kind?: 'primary' | 'danger' | 'ghost' | 'success' | 'danger solid'; size?: 'sm' | 'lg'; icon?: string; loading?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button className={['btn', kind, size, className].filter(Boolean).join(' ')} disabled={loading || rest.disabled} {...rest}>
      {icon && <Icon name={icon} size={size === 'sm' ? 14 : 16} />}
      {loading ? 'Working…' : children}
    </button>
  );
}

export function Card({ title: t, actions, children, className = '', pad = true }: { title?: ReactNode; actions?: ReactNode; children?: ReactNode; className?: string; pad?: boolean }) {
  return (
    <div className={'card ' + className}>
      {(t || actions) && <div className="card-head"><h3>{t}</h3><div className="row">{actions}</div></div>}
      {pad ? <div className="card-body">{children}</div> : children}
    </div>
  );
}

export function Stat({ label, value, sub, icon, tone = 'blue', onClick }: { label: string; value: ReactNode; sub?: ReactNode; icon: string; tone?: string; onClick?: () => void }) {
  return (
    <div className="card stat" onClick={onClick} style={onClick ? { cursor: 'pointer' } : undefined}>
      <div className={'ico tone-' + tone}><Icon name={icon} size={20} /></div>
      <div style={{ minWidth: 0 }}>
        <div className="label">{label}</div>
        <div className="value">{value}</div>
        {sub && <div className="sub muted">{sub}</div>}
      </div>
    </div>
  );
}

const TONES: Record<string, string> = {
  ACTIVE: 'green', PAID: 'green', CONFIRMED: 'green', RESOLVED: 'green', CLOSED: 'slate', DONE: 'green', SIGNED: 'green', APPROVED: 'green', COMPLETED: 'green', AVAILABLE: 'green', SUCCEEDED: 'green', CHECKED_IN: 'green', GOING: 'green', RESIDENT: 'green', AUTHORIZED_VISITOR: 'green', OPEN_GATE: 'green', EXCELLENT: 'green', GOOD: 'green',
  OPEN: 'blue', ASSIGNED: 'blue', BOOKED: 'blue', SENT: 'blue', REQUESTED: 'blue', SCHEDULED: 'blue', OCCUPIED: 'blue', IN: 'blue', NORMAL: 'slate', INQUIRY: 'slate', DRAFT: 'slate',
  IN_PROGRESS: 'violet', PARTIAL: 'violet', RENEWED: 'violet', APPEALED: 'violet', CHECKED_OUT: 'slate', USED: 'slate', OUT: 'slate', MAYBE: 'amber',
  PENDING: 'amber', ON_HOLD: 'amber', NOTICE_GIVEN: 'amber', HIGH: 'amber', WARNING: 'amber', IMPORTANT: 'amber', FAIR: 'amber', WAITLIST: 'amber', UNKNOWN: 'amber', ISSUE: 'amber', FOLLOW_UP: 'amber', NOT_STARTED: 'slate',
  OVERDUE: 'red', EMERGENCY: 'red', VOID: 'slate', CANCELLED: 'slate', REJECTED: 'red', DECLINED: 'red', EXPIRED: 'slate', REVOKED: 'red', BANNED: 'red', TOW: 'red', BOOT: 'red', FINE: 'red', FAILED: 'red', POOR: 'red', NO_SHOW: 'red', OUT_OF_SERVICE: 'slate', ENDED: 'slate', DISMISSED: 'slate', INACTIVE: 'slate', LOW: 'slate',
};
export function Badge({ value, tone, plain }: { value?: string | null; tone?: string; plain?: boolean }) {
  if (!value) return <span className="muted">—</span>;
  const t = tone || TONES[value] || 'slate';
  return <span className={`badge tone-${t}${plain ? ' plain' : ''}`}>{title(value)}</span>;
}

export function Avatar({ name, small }: { name?: string; small?: boolean }) {
  const hue = [...(name || '')].reduce((a, c) => a + c.charCodeAt(0), 0) % 360;
  return <div className={'avatar' + (small ? ' sm' : '')} style={{ background: `hsl(${hue} 80% 93%)`, color: `hsl(${hue} 55% 38%)` }}>{initials(name)}</div>;
}

export function Empty({ icon = 'inbox', text, action }: { icon?: string; text: string; action?: ReactNode }) {
  return <div className="empty"><Icon name={icon} size={42} /><div>{text}</div>{action && <div className="mt">{action}</div>}</div>;
}

export function Loading() {
  return <div className="empty"><div className="muted">Loading…</div></div>;
}

export function ErrorBox({ text }: { text?: string }) {
  return text ? <div className="error-box">{text}</div> : null;
}

export function Field({ label, hint, children, full }: { label: string; hint?: string; children: ReactNode; full?: boolean }) {
  return (
    <label className={'field' + (full ? ' full' : '')}>
      <span>{label}{hint && <span className="hint"> · {hint}</span>}</span>
      {children}
    </label>
  );
}

export function Tabs({ tabs, value, onChange }: { tabs: { key: string; label: string; count?: number }[]; value: string; onChange: (k: string) => void }) {
  return (
    <div className="tabs" role="tablist">
      {tabs.map((t) => (
        <button key={t.key} role="tab" className={'tab' + (t.key === value ? ' on' : '')} onClick={() => onChange(t.key)}>
          {t.label}{t.count != null && <span className="muted"> · {t.count}</span>}
        </button>
      ))}
    </div>
  );
}

function useEscape(onClose: () => void) {
  const ref = useRef(onClose);
  ref.current = onClose;
  useEffect(() => {
    const on = (e: KeyboardEvent) => e.key === 'Escape' && ref.current();
    window.addEventListener('keydown', on);
    return () => window.removeEventListener('keydown', on);
  }, []);
}

export function Drawer({ title: t, onClose, children, footer, wide }: { title: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode; wide?: boolean }) {
  useEscape(onClose);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="drawer" style={wide ? { width: 'min(760px, 100%)' } : undefined} role="dialog" aria-modal="true">
        <div className="drawer-head"><h2>{t}</h2><button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" /></button></div>
        <div className="drawer-body">{children}</div>
        {footer && <div className="drawer-foot">{footer}</div>}
      </div>
    </div>
  );
}

export function Modal({ title: t, onClose, children, footer }: { title: ReactNode; onClose: () => void; children: ReactNode; footer?: ReactNode }) {
  useEscape(onClose);
  return (
    <div className="overlay center" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true">
        <div className="modal-head"><h2>{t}</h2><button className="icon-btn" onClick={onClose} aria-label="Close"><Icon name="x" /></button></div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}

/** Promise-based confirm dialog. */
let confirmImpl: (text: string, danger?: boolean) => Promise<boolean> = async (t) => window.confirm(t);
export const confirmDialog = (text: string, danger = true) => confirmImpl(text, danger);
export function ConfirmHost() {
  const [state, setState] = useState<{ text: string; danger: boolean; resolve: (v: boolean) => void } | null>(null);
  useEffect(() => {
    confirmImpl = (text, danger = true) => new Promise((resolve) => setState({ text, danger, resolve }));
  }, []);
  if (!state) return null;
  const done = (v: boolean) => { state.resolve(v); setState(null); };
  return (
    <Modal title="Please confirm" onClose={() => done(false)}
      footer={<><Button onClick={() => done(false)}>Cancel</Button><Button kind={state.danger ? 'danger solid' : 'primary'} onClick={() => done(true)}>Confirm</Button></>}>
      <p style={{ margin: 0, lineHeight: 1.5 }}>{state.text}</p>
    </Modal>
  );
}

export function Progress({ value, tone }: { value: number; tone?: string }) {
  const color = tone === 'red' ? 'var(--red)' : tone === 'amber' ? 'var(--amber)' : tone === 'green' ? 'var(--green)' : undefined;
  return <div className="progress"><div style={{ width: Math.max(0, Math.min(100, value)) + '%', background: color }} /></div>;
}

export function PlateTag({ plate, state }: { plate?: string; state?: string }) {
  if (!plate) return <span className="muted">—</span>;
  return <span className="plate">{plate}{state ? <span style={{ fontSize: 10, marginLeft: 6, opacity: .6 }}>{state}</span> : null}</span>;
}
