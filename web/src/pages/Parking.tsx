import { useState } from 'react';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { navigate, useRoute } from '../lib/router';
import { money, title } from '../lib/format';
import { ResourceForm, ResourcePage } from '../components/ResourcePage';
import { Button, Card, Loading, Stat, Tabs, useAsync } from '../components/ui';
import * as S from '../lib/schemas';

export default function Parking() {
  const { isStaff, community } = useSession();
  const route = useRoute();
  const [tab, setTab] = useState(route.query.get('tab') || 'vehicles');
  const summary = useAsync(() => (isStaff ? api.get('/api/parking/summary') : Promise.resolve(null)), []);
  const tabs = [
    { key: 'vehicles', label: isStaff ? 'Vehicles' : 'My vehicles' },
    ...(isStaff ? [{ key: 'spaces', label: 'Spaces' }] : []),
    { key: 'permits', label: isStaff ? 'Visitor & temp permits' : 'Visitor parking' },
    { key: 'violations', label: isStaff ? 'Violations' : 'My notices' },
  ];
  return (
    <div>
      <div className="page-head">
        <div><h1>Vehicles & parking</h1><p>{isStaff ? 'Vehicle registry, parking spaces, visitor permits and enforcement.' : `Register your cars and get visitor parking passes (max ${community?.visitorParkingMaxHours ?? 72}h each).`}</p></div>
        <div className="actions">{isStaff && <Button icon="search" onClick={() => navigate('/gate')}>Plate lookup</Button>}</div>
      </div>
      {isStaff && summary.data && (
        <div className="grid cols-4 mb">
          <Stat label="Registered vehicles" value={summary.data.registeredVehicles} icon="car" tone="blue" onClick={() => setTab('vehicles')} />
          <Stat label="Active visitor permits" value={summary.data.activeVisitorPermits} icon="ticket" tone="green" onClick={() => setTab('permits')} />
          <Stat label="Open violations" value={summary.data.openViolations} icon="alert" tone="amber" onClick={() => setTab('violations')} />
          <Stat label="Fine per violation" value={money(community?.parkingViolationFineCents)} icon="dollar" tone="slate" sub="change in Settings" />
        </div>
      )}
      <Tabs value={tab} onChange={setTab} tabs={tabs} />
      {tab === 'vehicles' && <ResourcePage def={S.vehicles} embedded />}
      {tab === 'spaces' && <SpacesMap />}
      {tab === 'permits' && <ResourcePage def={S.parkingPermits} embedded />}
      {tab === 'violations' && <ResourcePage def={S.violations} embedded />}
    </div>
  );
}

function SpacesMap() {
  const { lookups: lk, isAdmin } = useSession();
  const { data, loading, reload } = useAsync(() => api.get('/api/parking-spaces?size=1000&sort=label,asc'), []);
  const [edit, setEdit] = useState<any>(null);
  const [list, setList] = useState(false);
  if (loading && !data) return <Loading />;
  const spaces: any[] = data?.content ?? [];
  const lots = [...new Set(spaces.map((s) => s.lot || 'Main lot'))];
  if (list) return <div><div className="row mb"><Button size="sm" onClick={() => setList(false)}>Show map</Button></div><ResourcePage def={S.parkingSpaces} embedded /></div>;
  return (
    <div className="stack">
      <div className="row between">
        <div className="row small"><span className="space AVAILABLE" style={{ padding: '2px 10px' }}>Available</span><span className="space OCCUPIED" style={{ padding: '2px 10px' }}>Assigned</span><span className="space OUT_OF_SERVICE" style={{ padding: '2px 10px' }}>Out of service</span></div>
        <div className="row">{isAdmin && <Button kind="primary" icon="plus" size="sm" onClick={() => setEdit({ lot: lots[0] || 'Main lot', type: 'ASSIGNED', status: 'AVAILABLE' })}>Add space</Button>}<Button size="sm" onClick={() => setList(true)}>Table view</Button></div>
      </div>
      {lots.map((lot) => (
        <Card key={lot} title={lot} actions={<span className="small muted">{spaces.filter((s) => (s.lot || 'Main lot') === lot && s.status === 'AVAILABLE').length} available</span>}>
          <div className="spaces">
            {spaces.filter((s) => (s.lot || 'Main lot') === lot).map((s) => (
              <div key={s.id} className={'space ' + s.status} onClick={() => isAdmin && setEdit(s)} title={title(s.type)}>
                {s.label}
                <small>{s.assignedUnitId ? lk.unitLabel(s.assignedUnitId) : s.type === 'ASSIGNED' ? 'unassigned' : title(s.type)}</small>
              </div>
            ))}
          </div>
        </Card>
      ))}
      {edit && <ResourceForm def={S.parkingSpaces} initial={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
    </div>
  );
}
