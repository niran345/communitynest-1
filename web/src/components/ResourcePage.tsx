// Generic, schema-driven list + form screen used by most modules
// (search, status filters, paging, CSV export, create / edit drawer, delete, custom row actions).
import { ReactNode, useEffect, useMemo, useState } from 'react';
import { api, fileUrl, Page } from '../lib/api';
import { date, dateTime, downloadText, money, time, title, toCents, toCsv } from '../lib/format';
import { Lookups, useSession } from '../lib/session';
import { Icon } from './icons';
import { Badge, Button, Card, confirmDialog, Drawer, Empty, ErrorBox, Field, Loading, PlateTag, useAsync, useToast } from './ui';

export type FieldType = 'text' | 'textarea' | 'number' | 'money' | 'date' | 'datetime' | 'time' | 'select' | 'check' | 'unit'
  | 'user' | 'vendor' | 'amenity' | 'file' | 'email' | 'tel' | 'plate' | 'state' | 'lines' | 'percent';

export type FieldDef = {
  key: string; label: string; type?: FieldType; options?: string[]; required?: boolean; hint?: string; full?: boolean;
  staffOnly?: boolean; adminOnly?: boolean; show?: (form: any) => boolean; placeholder?: string;
};
export type ColType = 'money' | 'date' | 'datetime' | 'time' | 'badge' | 'unit' | 'user' | 'vendor' | 'amenity' | 'bool' | 'plate' | 'text' | 'file';
export type ColDef = { key: string; label: string; type?: ColType; render?: (row: any, lk: Lookups) => ReactNode; staffOnly?: boolean; num?: boolean };

export type ResourceDef = {
  key: string;
  title: string;
  subtitle?: string;
  icon: string;
  path: string;
  columns: ColDef[];
  fields: FieldDef[];
  createLabel?: string;
  canCreate?: (s: ReturnType<typeof useSession>) => boolean;
  canEdit?: (s: ReturnType<typeof useSession>, row: any) => boolean;
  statusKey?: string;
  statusOptions?: string[];
  defaults?: () => Record<string, any>;
  rowActions?: (row: any, ctx: RowCtx) => ReactNode;
  detail?: (row: any, ctx: RowCtx) => ReactNode;
  headerActions?: (ctx: { reload: () => void }) => ReactNode;
  mine?: boolean;
  emptyText?: string;
  sort?: string;
};
export type RowCtx = { reload: () => void; close: () => void; lk: Lookups; toast: (t: string, e?: boolean) => void; session: ReturnType<typeof useSession> };

export function cell(c: ColDef, row: any, lk: Lookups): ReactNode {
  if (c.render) return c.render(row, lk);
  const v = row[c.key];
  switch (c.type) {
    case 'money': return money(v);
    case 'date': return date(v);
    case 'datetime': return dateTime(v);
    case 'time': return time(v);
    case 'badge': return <Badge value={v} />;
    case 'unit': return v ? lk.unitLabel(v) : <span className="muted">—</span>;
    case 'user': return v ? lk.userName(v) : <span className="muted">—</span>;
    case 'vendor': return v ? lk.vendorName(v) : <span className="muted">—</span>;
    case 'amenity': return lk.amenityName(v);
    case 'bool': return v ? <Icon name="check" size={16} className="tone-green" /> : <span className="muted">—</span>;
    case 'plate': return <PlateTag plate={v} state={row.plateState} />;
    case 'file': return v ? <a href={fileUrl(v)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>Open</a> : '—';
    default: return v == null || v === '' ? <span className="muted">—</span> : String(v);
  }
}

const plainValue = (c: ColDef, row: any, lk: Lookups) => {
  const v = row[c.key];
  if (c.type === 'money') return (Number(v || 0) / 100).toFixed(2);
  if (c.type === 'unit') return lk.unitLabel(v);
  if (c.type === 'user') return lk.userName(v);
  if (c.type === 'vendor') return lk.vendorName(v);
  if (c.type === 'amenity') return lk.amenityName(v);
  return v ?? '';
};

export function ResourcePage({ def, embedded }: { def: ResourceDef; embedded?: boolean }) {
  const session = useSession();
  const { lookups: lk, isStaff } = session;
  const toast = useToast();
  const [pageNo, setPageNo] = useState(0);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [editing, setEditing] = useState<any | null>(null);
  const [viewing, setViewing] = useState<any | null>(null);
  const sort = def.sort || 'id,desc';
  const { data, loading, error, reload } = useAsync<Page<any>>(
    () => api.get(`${def.path}?page=${pageNo}&size=50&sort=${sort}${def.mine ? '&mine=true' : ''}`), [def.path, pageNo]);

  const cols = def.columns.filter((c) => !c.staffOnly || isStaff);
  const rows = useMemo(() => {
    let r = data?.content ?? [];
    if (status && def.statusKey) r = r.filter((x) => x[def.statusKey!] === status);
    if (q.trim()) {
      const s = q.toLowerCase();
      r = r.filter((x) => cols.some((c) => String(plainValue(c, x, lk)).toLowerCase().includes(s)));
    }
    return r;
  }, [data, q, status, lk]);

  const canCreate = def.canCreate ? def.canCreate(session) : isStaff;
  const canEdit = (row: any) => (def.canEdit ? def.canEdit(session, row) : isStaff);
  const ctx: RowCtx = { reload, close: () => setViewing(null), lk, toast, session };

  const exportCsv = () => downloadText(toCsv(rows.map((r) => Object.fromEntries(cols.map((c) => [c.key, plainValue(c, r, lk)]))), cols), `${def.key}.csv`);

  const body = (
    <>
      <Card pad={false}>
        <div className="toolbar">
          <div className="search"><Icon name="search" size={16} /><input type="search" placeholder={`Search ${def.title.toLowerCase()}…`} value={q} onChange={(e) => setQ(e.target.value)} /></div>
          {def.statusOptions && (
            <div className="chips">
              <button className={'chip' + (!status ? ' on' : '')} onClick={() => setStatus(null)}>All</button>
              {def.statusOptions.map((s) => <button key={s} className={'chip' + (status === s ? ' on' : '')} onClick={() => setStatus(s)}>{title(s)}</button>)}
            </div>
          )}
          <div style={{ marginLeft: 'auto' }} className="row">
            <Button size="sm" kind="ghost" icon="refresh" onClick={reload} title="Refresh" />
            <Button size="sm" icon="download" onClick={exportCsv}>CSV</Button>
          </div>
        </div>
        {loading && !data ? <Loading /> : error ? <div className="card-body"><ErrorBox text={error} /></div> : rows.length === 0 ? (
          <Empty icon={def.icon} text={def.emptyText || `No ${def.title.toLowerCase()} yet.`}
            action={canCreate ? <Button kind="primary" icon="plus" onClick={() => setEditing(def.defaults?.() ?? {})}>{def.createLabel || 'Add'}</Button> : undefined} />
        ) : (
          <div className="table-wrap">
            <table className="table table-cards">
              <thead><tr>{cols.map((c) => <th key={c.key} className={c.type === 'money' || c.num ? 'num' : ''}>{c.label}</th>)}{def.rowActions && <th />}</tr></thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} onClick={() => setViewing(r)}>
                    {cols.map((c) => <td key={c.key} data-label={c.label} className={c.type === 'money' || c.num ? 'num' : ''}>{cell(c, r, lk)}</td>)}
                    {def.rowActions && <td className="right" onClick={(e) => e.stopPropagation()}><div className="row" style={{ justifyContent: 'flex-end' }}>{def.rowActions(r, ctx)}</div></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {data && data.page.totalPages > 1 && (
          <div className="pager">
            <span>{data.page.totalElements} records · page {data.page.number + 1} of {data.page.totalPages}</span>
            <div className="row">
              <Button size="sm" icon="chevronLeft" disabled={pageNo === 0} onClick={() => setPageNo(pageNo - 1)}>Prev</Button>
              <Button size="sm" disabled={pageNo + 1 >= data.page.totalPages} onClick={() => setPageNo(pageNo + 1)}>Next</Button>
            </div>
          </div>
        )}
      </Card>

      {viewing && (
        <Drawer title={def.title.replace(/s$/, '') + ' details'} onClose={() => setViewing(null)}
          footer={<>
            {canEdit(viewing) && <Button kind="danger" icon="trash" onClick={async () => {
              if (!(await confirmDialog('Delete this record? This cannot be undone.'))) return;
              try { await api.del(`${def.path}/${viewing.id}`); toast('Deleted'); setViewing(null); reload(); } catch (e: any) { toast(e.message, true); }
            }}>Delete</Button>}
            <span style={{ flex: 1 }} />
            {canEdit(viewing) && <Button kind="primary" icon="edit" onClick={() => { setEditing(viewing); setViewing(null); }}>Edit</Button>}
          </>}>
          {def.detail ? def.detail(viewing, ctx) : null}
          <dl className="dl">
            {def.columns.concat(def.fields.filter((f) => !def.columns.some((c) => c.key === f.key)).map((f) => fieldAsCol(f)))
              .filter((c) => !c.staffOnly || isStaff)
              .map((c) => <FragmentRow key={c.key} label={c.label}>{cell(c, viewing, lk)}</FragmentRow>)}
          </dl>
          {def.rowActions && <div className="row wrap mt">{def.rowActions(viewing, ctx)}</div>}
        </Drawer>
      )}
      {editing && <ResourceForm def={def} initial={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); lk.refresh(); }} />}
    </>
  );

  if (embedded) {
    return <div className="stack">{canCreate && <div className="row" style={{ justifyContent: 'flex-end' }}>{def.headerActions?.({ reload })}<Button kind="primary" icon="plus" onClick={() => setEditing(def.defaults?.() ?? {})}>{def.createLabel || 'Add'}</Button></div>}{body}</div>;
  }
  return (
    <div>
      <div className="page-head">
        <div><h1>{def.title}</h1>{def.subtitle && <p>{def.subtitle}</p>}</div>
        <div className="actions">
          {def.headerActions?.({ reload })}
          {canCreate && <Button kind="primary" icon="plus" onClick={() => setEditing(def.defaults?.() ?? {})}>{def.createLabel || 'Add'}</Button>}
        </div>
      </div>
      {body}
    </div>
  );
}

function FragmentRow({ label, children }: { label: string; children: ReactNode }) {
  return <><dt>{label}</dt><dd>{children}</dd></>;
}

function fieldAsCol(f: FieldDef): ColDef {
  const map: Partial<Record<FieldType, ColType>> = { money: 'money', date: 'date', datetime: 'datetime', time: 'time', unit: 'unit', user: 'user', vendor: 'vendor', amenity: 'amenity', check: 'bool', plate: 'plate', select: 'badge', file: 'file' };
  return {
    key: f.key, label: f.label, type: map[f.type || 'text'] || 'text', staffOnly: f.staffOnly || f.adminOnly,
    render: f.type === 'lines' ? (r) => (Array.isArray(r[f.key]) ? r[f.key].join(', ') : r[f.key]) : f.type === 'percent' ? (r) => (r[f.key] ?? 0) / 100 + '%' : undefined,
  };
}

export function ResourceForm({ def, initial, onClose, onSaved }: { def: ResourceDef; initial: any; onClose: () => void; onSaved: (row: any) => void }) {
  const { lookups: lk, isStaff, isAdmin } = useSession();
  const toast = useToast();
  const [form, setForm] = useState<any>(() => ({ ...initial }));
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);
  const set = (k: string, v: any) => setForm((f: any) => ({ ...f, [k]: v }));
  useEffect(() => setErr(undefined), [form]);

  const fields = def.fields.filter((f) => (!f.staffOnly || isStaff) && (!f.adminOnly || isAdmin) && (!f.show || f.show(form)));

  const save = async () => {
    for (const f of fields) {
      if (f.required && (form[f.key] == null || form[f.key] === '')) { setErr(`${f.label} is required`); return; }
    }
    const body = { ...form };
    def.fields.forEach((f) => {
      if (f.type === 'lines' && typeof body[f.key] === 'string') body[f.key] = body[f.key].split('\n').map((s: string) => s.trim()).filter(Boolean);
      if (['number', 'unit', 'user', 'vendor', 'amenity', 'percent'].includes(f.type || '') && body[f.key] !== '' && body[f.key] != null) body[f.key] = Number(body[f.key]);
      if (body[f.key] === '') body[f.key] = null;
      if (f.type === 'plate' && body[f.key]) body[f.key] = String(body[f.key]).toUpperCase().replace(/[^A-Z0-9]/g, '');
    });
    setBusy(true);
    try {
      const saved = initial.id ? await api.put(`${def.path}/${initial.id}`, body) : await api.post(def.path, body);
      toast(initial.id ? 'Saved' : 'Created');
      onSaved(saved);
    } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <Drawer title={(initial.id ? 'Edit ' : 'New ') + def.title.replace(/s$/, '').toLowerCase()} onClose={onClose}
      footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" loading={busy} onClick={save}>{initial.id ? 'Save changes' : def.createLabel || 'Create'}</Button></>}>
      <div className="form-grid">
        {fields.map((f) => <Field key={f.key} label={f.label + (f.required ? ' *' : '')} hint={f.hint} full={f.full || f.type === 'textarea' || f.type === 'lines'}>
          <Input f={f} value={form[f.key]} onChange={(v) => set(f.key, v)} lk={lk} />
        </Field>)}
      </div>
      {err && <div className="mt"><ErrorBox text={err} /></div>}
    </Drawer>
  );
}

const US_STATES = 'AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY PR'.split(' ');

export function Input({ f, value, onChange, lk }: { f: FieldDef; value: any; onChange: (v: any) => void; lk: Lookups }) {
  const [uploading, setUploading] = useState(false);
  switch (f.type) {
    case 'textarea': return <textarea value={value ?? ''} placeholder={f.placeholder} onChange={(e) => onChange(e.target.value)} />;
    case 'lines': return <textarea value={Array.isArray(value) ? value.join('\n') : value ?? ''} placeholder="One per line" onChange={(e) => onChange(e.target.value)} />;
    case 'number': return <input type="number" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
    case 'percent': return <input type="number" step="0.01" value={value == null ? '' : value / 100} onChange={(e) => onChange(Math.round(Number(e.target.value) * 100))} />;
    case 'money': return <MoneyInput value={value} onChange={onChange} />;
    case 'date': return <input type="date" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
    case 'datetime': return <input type="datetime-local" value={value ? String(value).slice(0, 16) : ''} onChange={(e) => onChange(e.target.value ? e.target.value + ':00' : '')} />;
    case 'time': return <input type="time" value={value ? String(value).slice(0, 5) : ''} onChange={(e) => onChange(e.target.value ? e.target.value + ':00' : '')} />;
    case 'check': return <label className="check"><input type="checkbox" checked={!!value} onChange={(e) => onChange(e.target.checked)} /> {f.placeholder || 'Yes'}</label>;
    case 'email': return <input type="email" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;
    case 'tel': return <input type="tel" value={value ?? ''} placeholder="(555) 555-0100" onChange={(e) => onChange(e.target.value)} />;
    case 'plate': return <input type="text" className="mono" value={value ?? ''} placeholder="ABC1234" style={{ textTransform: 'uppercase' }} onChange={(e) => onChange(e.target.value.toUpperCase())} />;
    case 'state': return <select value={value ?? ''} onChange={(e) => onChange(e.target.value)}><option value="">—</option>{US_STATES.map((s) => <option key={s}>{s}</option>)}</select>;
    case 'select': return <select value={value ?? ''} onChange={(e) => onChange(e.target.value)}><option value="">Select…</option>{f.options!.map((o) => <option key={o} value={o}>{title(o)}</option>)}</select>;
    case 'unit': return <select value={value ?? ''} onChange={(e) => onChange(e.target.value)}><option value="">Select unit…</option>{lk.units.map((u) => <option key={u.id} value={u.id}>{lk.unitLabel(u.id)}</option>)}</select>;
    case 'user': return <select value={value ?? ''} onChange={(e) => onChange(e.target.value)}><option value="">Select person…</option>{lk.users.map((u) => <option key={u.id} value={u.id}>{u.firstName} {u.lastName}{u.role && u.role !== 'RESIDENT' ? ` (${title(u.role)})` : ''}</option>)}</select>;
    case 'vendor': return <select value={value ?? ''} onChange={(e) => onChange(e.target.value)}><option value="">Select vendor…</option>{lk.vendors.map((v) => <option key={v.id} value={v.id}>{v.name} · {title(v.trade)}</option>)}</select>;
    case 'amenity': return <select value={value ?? ''} onChange={(e) => onChange(e.target.value)}><option value="">Select amenity…</option>{lk.amenities.filter((a) => a.active !== false).map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}</select>;
    case 'file': return (
      <div className="row">
        <input type="file" accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx,.csv,.txt" onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          setUploading(true);
          try { const r = await api.upload(file, 'documents'); onChange(r.key); } finally { setUploading(false); }
        }} />
        {uploading && <span className="muted small">Uploading…</span>}
        {value && !uploading && <span className="badge tone-green">Attached</span>}
      </div>
    );
    default: return <input type="text" value={value ?? ''} placeholder={f.placeholder} onChange={(e) => onChange(e.target.value)} />;
  }
}

function MoneyInput({ value, onChange }: { value: any; onChange: (v: number) => void }) {
  const [text, setText] = useState(value != null ? (Number(value) / 100).toFixed(2) : '');
  return (
    <div style={{ position: 'relative' }}>
      <span style={{ position: 'absolute', left: 12, top: 10, color: 'var(--muted)' }}>$</span>
      <input type="text" inputMode="decimal" style={{ paddingLeft: 24 }} value={text}
        onChange={(e) => { setText(e.target.value); onChange(toCents(e.target.value)); }} placeholder="0.00" />
    </div>
  );
}
