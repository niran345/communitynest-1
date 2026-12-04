import { useState } from 'react';
import { api, fileUrl } from '../lib/api';
import { useSession } from '../lib/session';
import { useRoute } from '../lib/router';
import { ago, dateTime, money, title, toCents } from '../lib/format';
import { Icon } from '../components/icons';
import { ResourceDef, ResourceForm } from '../components/ResourcePage';
import { Avatar, Badge, Button, Card, Drawer, Empty, Field, Loading, Tabs, useAsync, useToast } from '../components/ui';

export const requestDef: ResourceDef = {
  key: 'requests', title: 'Maintenance requests', icon: 'wrench', path: '/api/requests', columns: [],
  fields: [
    { key: 'title', label: 'What needs fixing?', required: true, full: true, placeholder: 'e.g. Kitchen sink is leaking' },
    { key: 'category', label: 'Category', type: 'select', options: ['PLUMBING', 'ELECTRICAL', 'HVAC', 'APPLIANCE', 'PEST', 'LANDSCAPING', 'COMMON_AREA', 'SECURITY', 'PARKING', 'OTHER'] },
    { key: 'priority', label: 'Urgency', type: 'select', options: ['LOW', 'NORMAL', 'HIGH', 'EMERGENCY'] },
    { key: 'location', label: 'Where exactly?', full: true },
    { key: 'description', label: 'Details', type: 'textarea' },
    { key: 'photoKeys', label: 'Photo', type: 'file' },
    { key: 'unitId', label: 'Unit', type: 'unit', staffOnly: true },
    { key: 'permissionToEnter', label: 'Permission to enter', type: 'check', placeholder: 'Staff may enter if I\'m not home' },
    { key: 'accessNotes', label: 'Access notes', placeholder: 'Pets, alarm code, best times…', full: true },
  ],
};

const COLS = ['OPEN', 'ASSIGNED', 'IN_PROGRESS', 'ON_HOLD', 'RESOLVED'];

export default function Maintenance() {
  const { isStaff, user, lookups: lk } = useSession();
  const route = useRoute();
  const [creating, setCreating] = useState(route.query.get('new') === '1');
  const [view, setView] = useState(isStaff ? 'board' : 'list');
  const [open, setOpen] = useState<any>(null);
  const vendorMode = user!.role === 'VENDOR';
  const { data, loading, reload } = useAsync(() => api.get(vendorMode ? '/api/requests/assigned' : '/api/requests?size=500&sort=id,desc'), []);
  const rows: any[] = data?.content ?? [];

  return (
    <div>
      <div className="page-head">
        <div><h1>{vendorMode ? 'My work orders' : 'Maintenance'}</h1><p>{isStaff ? 'Route tickets to staff or vendors and track every repair.' : vendorMode ? 'Jobs assigned to your company.' : 'Report a problem with photos and follow its progress.'}</p></div>
        <div className="actions">
          {isStaff && <div className="chips"><button className={'chip' + (view === 'board' ? ' on' : '')} onClick={() => setView('board')}>Board</button><button className={'chip' + (view === 'list' ? ' on' : '')} onClick={() => setView('list')}>List</button></div>}
          {!vendorMode && <Button kind="primary" icon="plus" onClick={() => setCreating(true)}>New request</Button>}
        </div>
      </div>
      {loading && !data ? <Loading /> : rows.length === 0 ? <Card><Empty icon="wrench" text="No requests yet." /></Card> : view === 'board' ? (
        <div className="kanban">
          {COLS.map((c) => {
            const items = rows.filter((r) => r.status === c || (c === 'RESOLVED' && r.status === 'CLOSED'));
            return (
              <div className="kcol" key={c}>
                <h4>{title(c)}<span>{items.length}</span></h4>
                {items.map((r) => (
                  <div key={r.id} className="kcard" onClick={() => setOpen(r)}>
                    <div className="row between" style={{ marginBottom: 6 }}><Badge value={r.priority} /><span className="small muted">#{r.id}</span></div>
                    <div className="t">{r.title}</div>
                    <div className="small muted">{title(r.category)}{r.unitId ? ' · ' + lk.unitLabel(r.unitId) : r.location ? ' · ' + r.location : ''}</div>
                    <div className="row between small" style={{ marginTop: 8 }}>
                      <span className="muted">{ago(r.createdAt)}</span>
                      {r.vendorId && <span className="badge tone-violet plain">{lk.vendorName(r.vendorId)}</span>}
                    </div>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      ) : (
        <Card pad={false}>
          <div className="table-wrap"><table className="table table-cards">
            <thead><tr><th>Request</th><th>Category</th><th>Priority</th>{isStaff && <th>Unit</th>}<th>Assigned</th><th>Updated</th><th>Status</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id} onClick={() => setOpen(r)}>
                <td data-label="Request"><span className="strong">{r.title}</span></td><td data-label="Category">{title(r.category)}</td><td data-label="Priority"><Badge value={r.priority} /></td>
                {isStaff && <td data-label="Unit">{r.unitId ? lk.unitLabel(r.unitId) : r.location || '—'}</td>}
                <td data-label="Assigned">{r.vendorId ? lk.vendorName(r.vendorId) : r.assignedToUserId ? lk.userName(r.assignedToUserId) : '—'}</td>
                <td data-label="Updated">{ago(r.updatedAt || r.createdAt)}</td><td data-label="Status"><Badge value={r.status} /></td>
              </tr>
            ))}</tbody>
          </table></div>
        </Card>
      )}
      {creating && <ResourceForm def={{ ...requestDef, title: 'Requests' }} initial={{ category: 'PLUMBING', priority: 'NORMAL' }} onClose={() => setCreating(false)} onSaved={() => { setCreating(false); reload(); }} />}
      {open && <RequestDetail req={open} onClose={() => setOpen(null)} onChanged={(r) => { setOpen(r); reload(); }} />}
    </div>
  );
}

function RequestDetail({ req, onClose, onChanged }: { req: any; onClose: () => void; onChanged: (r: any) => void }) {
  const { isStaff, isAdmin, user, lookups: lk } = useSession();
  const toast = useToast();
  const [tab, setTab] = useState('activity');
  const comments = useAsync(() => api.get(`/api/requests/${req.id}/comments`), [req.id, req.status]);
  const [msg, setMsg] = useState('');
  const [internal, setInternal] = useState(false);
  const [assign, setAssign] = useState({ vendorId: req.vendorId || '', staffUserId: req.assignedToUserId || '', scheduledFor: req.scheduledFor || '' });
  const [cost, setCost] = useState(req.costCents ? (req.costCents / 100).toFixed(2) : '');
  const isVendor = req.vendorUserId === user!.id || req.assignedToUserId === user!.id;
  const canWork = isStaff || isVendor;

  const call = async (fn: () => Promise<any>, ok: string) => {
    try { const r = await fn(); toast(ok); if (r && r.id) onChanged(r); comments.reload(); } catch (e: any) { toast(e.message, true); }
  };

  return (
    <Drawer title={<span>#{req.id} · {req.title}</span>} onClose={onClose} wide>
      <div className="row wrap" style={{ marginBottom: 16 }}>
        <Badge value={req.status} /><Badge value={req.priority} /><span className="badge tone-slate plain">{title(req.category)}</span>
        {req.permissionToEnter && <span className="badge tone-green plain">OK to enter</span>}
      </div>
      <dl className="dl" style={{ marginBottom: 18 }}>
        <dt>Reported by</dt><dd>{lk.userName(req.ownerUserId)} · {dateTime(req.createdAt)}</dd>
        <dt>Unit / location</dt><dd>{req.unitId ? lk.unitLabel(req.unitId) : '—'}{req.location ? ' · ' + req.location : ''}</dd>
        {req.description && <><dt>Details</dt><dd>{req.description}</dd></>}
        {req.accessNotes && <><dt>Access</dt><dd>{req.accessNotes}</dd></>}
        <dt>Assigned</dt><dd>{req.vendorId ? lk.vendorName(req.vendorId) : req.assignedToUserId ? lk.userName(req.assignedToUserId) : 'Not yet'}{req.scheduledFor ? ' · visit ' + dateTime(req.scheduledFor) : ''}</dd>
        {req.costCents > 0 && <><dt>Cost</dt><dd>{money(req.costCents)}</dd></>}
        {req.photoKeys && <><dt>Photo</dt><dd><a href={fileUrl(req.photoKeys.split(',')[0])} target="_blank" rel="noreferrer">View photo</a></dd></>}
      </dl>
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'activity', label: 'Activity' }, ...(isStaff ? [{ key: 'assign', label: 'Assign / route' }] : []), ...(canWork ? [{ key: 'status', label: 'Update status' }] : [])]} />
      {tab === 'activity' && (
        <div>
          {(comments.data ?? []).map((c: any) => (
            <div key={c.id} className="list-item" style={{ alignItems: 'flex-start' }}>
              <Avatar name={c.authorName} small />
              <div style={{ flex: 1 }}>
                <div className="small"><span className="strong">{c.authorName}</span> <span className="muted">· {ago(c.createdAt)}</span>{c.internalNote && <span className="badge tone-amber plain" style={{ marginLeft: 6 }}>Internal</span>}</div>
                <div>{c.body}</div>
              </div>
            </div>
          ))}
          {(comments.data ?? []).length === 0 && <p className="muted">No updates yet.</p>}
          <div className="mt stack">
            <textarea placeholder="Write an update…" value={msg} onChange={(e) => setMsg(e.target.value)} />
            <div className="row between">
              {canWork ? <label className="check small"><input type="checkbox" checked={internal} onChange={(e) => setInternal(e.target.checked)} /> Internal note (hidden from resident)</label> : <span />}
              <Button kind="primary" icon="send" disabled={!msg.trim()} onClick={() => call(() => api.post(`/api/requests/${req.id}/comments`, { body: msg, internalNote: internal }), 'Sent').then(() => setMsg(''))}>Send</Button>
            </div>
          </div>
          {req.ownerUserId === user!.id && ['RESOLVED', 'CLOSED'].includes(req.status) && (
            <div className="card mt" style={{ padding: 14 }}>
              <div className="strong">How did we do?</div>
              <div className="row mt">{[1, 2, 3, 4, 5].map((n) => <button key={n} className="icon-btn" onClick={() => call(() => api.post(`/api/requests/${req.id}/rate?stars=${n}`), 'Thanks for the feedback!')}><Icon name="star" className={req.rating >= n ? 'tone-amber' : 'muted'} /></button>)}</div>
            </div>
          )}
        </div>
      )}
      {tab === 'assign' && (
        <div className="stack">
          <Field label="Route to vendor"><select value={assign.vendorId} onChange={(e) => setAssign({ ...assign, vendorId: e.target.value })}><option value="">—</option>{lk.vendors.map((v) => <option key={v.id} value={v.id}>{v.name} · {title(v.trade)}{v.ratingAvg ? ` · ★${Number(v.ratingAvg).toFixed(1)}` : ''}</option>)}</select></Field>
          <Field label="Or assign to staff"><select value={assign.staffUserId} onChange={(e) => setAssign({ ...assign, staffUserId: e.target.value })}><option value="">—</option>{lk.users.filter((u) => ['STAFF', 'MANAGER', 'ADMIN'].includes(u.role)).map((u) => <option key={u.id} value={u.id}>{u.firstName} {u.lastName}</option>)}</select></Field>
          <Field label="Scheduled visit"><input type="datetime-local" value={String(assign.scheduledFor).slice(0, 16)} onChange={(e) => setAssign({ ...assign, scheduledFor: e.target.value ? e.target.value + ':00' : '' })} /></Field>
          <Button kind="primary" icon="send" onClick={() => call(() => api.post(`/api/requests/${req.id}/assign`, { vendorId: assign.vendorId || null, staffUserId: assign.staffUserId || null, scheduledFor: assign.scheduledFor || null }), 'Assigned – vendor and resident notified')}>Assign & notify</Button>
        </div>
      )}
      {tab === 'status' && (
        <div className="stack">
          <div className="row wrap">{['IN_PROGRESS', 'ON_HOLD', 'RESOLVED', 'CLOSED', 'OPEN'].map((s) => (
            <Button key={s} kind={s === 'RESOLVED' ? 'success' : undefined} onClick={() => call(() => api.post(`/api/requests/${req.id}/status`, { status: s, costCents: cost ? toCents(cost) : null, logExpense: isAdmin && s === 'RESOLVED' && !!cost }), 'Status updated')}>{title(s)}</Button>
          ))}</div>
          <Field label="Repair cost" hint={isAdmin ? 'logged as an expense when resolved' : undefined}><input type="text" inputMode="decimal" placeholder="0.00" value={cost} onChange={(e) => setCost(e.target.value)} /></Field>
        </div>
      )}
    </Drawer>
  );
}
