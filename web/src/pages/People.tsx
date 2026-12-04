import { useMemo, useState } from 'react';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { title } from '../lib/format';
import { Icon } from '../components/icons';
import { Avatar, Badge, Button, Card, Drawer, Empty, ErrorBox, Field, Loading, useAsync, useToast } from '../components/ui';

const ROLES = ['RESIDENT', 'OWNER', 'ADMIN', 'MANAGER', 'STAFF', 'SECURITY', 'VENDOR'];

/** People (staff) and the opt-in resident directory. */
export default function People({ directoryOnly }: { directoryOnly?: boolean }) {
  const { isAdmin, isStaff, lookups: lk, community } = useSession();
  const staffView = isStaff && !directoryOnly;
  const { data, loading, reload } = useAsync(() => api.get(staffView ? '/api/users?size=2000' : '/api/directory?size=2000'), [staffView]);
  const [q, setQ] = useState('');
  const [role, setRole] = useState<string | null>(null);
  const [edit, setEdit] = useState<any>(null);
  const rows = useMemo(() => (data?.content ?? []).filter((u: any) =>
    (!role || u.role === role) && (!q || `${u.firstName} ${u.lastName} ${u.email} ${lk.unitLabel(u.unitId)}`.toLowerCase().includes(q.toLowerCase()))), [data, q, role, lk]);

  return (
    <div>
      <div className="page-head">
        <div><h1>{staffView ? 'People' : 'Directory'}</h1><p>{staffView ? `Residents, owners, staff and vendors. Residents can also join with invite code ${community?.inviteCode ?? ''}.` : 'Neighbors who chose to be listed.'}</p></div>
        <div className="actions">{staffView && isAdmin && <Button kind="primary" icon="plus" onClick={() => setEdit({ role: 'RESIDENT', residentType: 'OWNER' })}>Invite person</Button>}</div>
      </div>
      <Card pad={false}>
        <div className="toolbar">
          <div className="search"><Icon name="search" size={16} /><input type="search" placeholder="Search name, email or unit…" value={q} onChange={(e) => setQ(e.target.value)} /></div>
          {staffView && <div className="chips"><button className={'chip' + (!role ? ' on' : '')} onClick={() => setRole(null)}>All</button>{ROLES.map((r) => <button key={r} className={'chip' + (role === r ? ' on' : '')} onClick={() => setRole(r)}>{title(r)}</button>)}</div>}
        </div>
        {loading && !data ? <Loading /> : rows.length === 0 ? <Empty icon="users" text="Nobody found." /> : (
          <div className="table-wrap"><table className="table table-cards">
            <thead><tr><th>Name</th><th>Unit</th>{staffView && <th>Role</th>}<th>Phone</th>{staffView && <th>Email</th>}{staffView && <th>Status</th>}</tr></thead>
            <tbody>{rows.map((u: any) => (
              <tr key={u.id} onClick={() => staffView && isAdmin && setEdit(u)}>
                <td data-label="Name"><div className="row"><Avatar name={`${u.firstName} ${u.lastName}`} small /><div><div className="strong">{u.firstName} {u.lastName}</div>{u.residentType && <div className="small muted">{title(u.residentType)}</div>}</div></div></td>
                <td data-label="Unit">{u.unitId ? lk.unitLabel(u.unitId) : '—'}</td>
                {staffView && <td data-label="Role"><Badge value={u.role} plain tone={u.role === 'RESIDENT' ? 'slate' : 'blue'} /></td>}
                <td data-label="Phone">{u.phone ? <a href={'tel:' + u.phone} onClick={(e) => e.stopPropagation()}>{u.phone}</a> : '—'}</td>
                {staffView && <td data-label="Email" className="small">{u.email}</td>}
                {staffView && <td data-label="Status"><Badge value={u.active === false ? 'INACTIVE' : 'ACTIVE'} /></td>}
              </tr>
            ))}</tbody>
          </table></div>
        )}
      </Card>
      {edit && <PersonForm person={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); lk.refresh(); }} />}
    </div>
  );
}

function PersonForm({ person, onClose, onSaved }: { person: any; onClose: () => void; onSaved: () => void }) {
  const { lookups: lk } = useSession();
  const toast = useToast();
  const [f, setF] = useState<any>({ ...person, tempPassword: '' });
  const [err, setErr] = useState<string>();
  const set = (k: string, v: any) => setF({ ...f, [k]: v });
  const save = async () => {
    try {
      if (person.id) await api.put(`/api/users/${person.id}`, { role: f.role, unitId: f.unitId ? Number(f.unitId) : null, residentType: f.residentType, active: f.active !== false, phone: f.phone });
      else await api.post('/api/users', { ...f, unitId: f.unitId ? Number(f.unitId) : null });
      toast(person.id ? 'Saved' : 'Invitation created – share the email and temporary password');
      onSaved();
    } catch (e: any) { setErr(e.message); }
  };
  return (
    <Drawer title={person.id ? `${person.firstName} ${person.lastName}` : 'Invite person'} onClose={onClose}
      footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" onClick={save}>{person.id ? 'Save' : 'Create account'}</Button></>}>
      <div className="form-grid">
        {!person.id && <>
          <Field label="First name"><input type="text" value={f.firstName || ''} onChange={(e) => set('firstName', e.target.value)} /></Field>
          <Field label="Last name"><input type="text" value={f.lastName || ''} onChange={(e) => set('lastName', e.target.value)} /></Field>
          <Field label="Email" full><input type="email" value={f.email || ''} onChange={(e) => set('email', e.target.value)} /></Field>
          <Field label="Temporary password" hint="8+ characters" full><input type="text" value={f.tempPassword} onChange={(e) => set('tempPassword', e.target.value)} /></Field>
        </>}
        <Field label="Role"><select value={f.role} onChange={(e) => set('role', e.target.value)}>{ROLES.map((r) => <option key={r} value={r}>{title(r)}</option>)}</select></Field>
        <Field label="Resident type"><select value={f.residentType || ''} onChange={(e) => set('residentType', e.target.value)}><option value="">—</option>{['OWNER', 'TENANT', 'FAMILY', 'OTHER'].map((r) => <option key={r} value={r}>{title(r)}</option>)}</select></Field>
        <Field label="Unit"><select value={f.unitId || ''} onChange={(e) => set('unitId', e.target.value)}><option value="">—</option>{lk.units.map((u) => <option key={u.id} value={u.id}>{lk.unitLabel(u.id)}</option>)}</select></Field>
        <Field label="Phone"><input type="tel" value={f.phone || ''} onChange={(e) => set('phone', e.target.value)} /></Field>
        {person.id && <label className="check full"><input type="checkbox" checked={f.active !== false} onChange={(e) => set('active', e.target.checked)} /> Account active</label>}
      </div>
      <p className="small muted mt">Roles: <b>Admin/Manager</b> run the community · <b>Owner</b> = landlord with owner statements · <b>Staff</b> = maintenance/office · <b>Security</b> = gate & parking · <b>Vendor</b> = sees only assigned work orders · <b>Resident</b> = owner-occupant or tenant.</p>
      {err && <ErrorBox text={err} />}
    </Drawer>
  );
}
