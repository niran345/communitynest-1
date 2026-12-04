import { useState } from 'react';
import { useSession } from '../lib/session';
import { ResourcePage } from '../components/ResourcePage';
import { Tabs } from '../components/ui';
import * as S from '../lib/schemas';

export default function Leasing() {
  const { isStaff } = useSession();
  const [tab, setTab] = useState('leases');
  const tabs = isStaff
    ? [{ key: 'leases', label: 'Leases' }, { key: 'applications', label: 'Applications & screening' }, { key: 'checklists', label: 'Move-in / move-out' }, { key: 'inspections', label: 'Inspections' }]
    : [{ key: 'leases', label: 'My lease' }, { key: 'applications', label: 'My applications' }, { key: 'checklists', label: 'Move checklists' }, { key: 'inspections', label: 'Inspections' }];
  return (
    <div>
      <div className="page-head"><div><h1>{isStaff ? 'Leasing' : 'My lease'}</h1><p>{isStaff ? 'Tenant profiles, leases and renewals, screening, move-in / move-out and inspections.' : 'Your lease, documents and move checklists.'}</p></div></div>
      <Tabs value={tab} onChange={setTab} tabs={tabs} />
      {tab === 'leases' && <ResourcePage def={S.leases} embedded />}
      {tab === 'applications' && <ResourcePage def={S.applications} embedded />}
      {tab === 'checklists' && <ResourcePage def={S.checklists} embedded />}
      {tab === 'inspections' && <ResourcePage def={S.inspections} embedded />}
    </div>
  );
}
