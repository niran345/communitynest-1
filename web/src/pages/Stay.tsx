import { useState } from 'react';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { addDays, money, today } from '../lib/format';
import { ResourceForm, ResourcePage } from '../components/ResourcePage';
import { Badge, Button, Card, Empty, Loading, Stat, Tabs, useAsync } from '../components/ui';
import * as S from '../lib/schemas';

const COLORS: Record<string, string> = { BOOKED: '#2F5BEA', CHECKED_IN: '#12A150', CHECKED_OUT: '#8A94A8', INQUIRY: '#C27803' };

export default function Stay() {
  const [tab, setTab] = useState('calendar');
  return (
    <div>
      <div className="page-head"><div><h1>Short stays</h1><p>Guest suites and nightly rentals: availability, check-in / check-out, rates and housekeeping.</p></div></div>
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'calendar', label: 'Front desk' }, { key: 'reservations', label: 'Reservations' }, { key: 'rates', label: 'Rates' }, { key: 'housekeeping', label: 'Housekeeping' }]} />
      {tab === 'calendar' && <FrontDesk />}
      {tab === 'reservations' && <ResourcePage def={S.reservations} embedded />}
      {tab === 'rates' && <ResourcePage def={S.rateRules} embedded />}
      {tab === 'housekeeping' && <ResourcePage def={S.housekeeping} embedded />}
    </div>
  );
}

function FrontDesk() {
  const { lookups: lk } = useSession();
  const [start, setStart] = useState(addDays(today(), -2));
  const days = 21;
  const end = addDays(start, days - 1);
  const grid = useAsync(() => api.get(`/api/stay/availability?from=${start}&to=${end}`), [start]);
  const td = useAsync(() => api.get('/api/stay/today'), []);
  const [edit, setEdit] = useState<any>(null);
  const reload = () => { grid.reload(); td.reload(); };
  const dates = Array.from({ length: days }, (_, i) => addDays(start, i));
  const t = today();
  return (
    <div className="stack">
      {td.data && (
        <div className="grid cols-4">
          <Stat label="Arrivals today" value={td.data.arrivals.length} icon="chevronRight" tone="blue" />
          <Stat label="Departures today" value={td.data.departures.length} icon="logout" tone="amber" />
          <Stat label="In house" value={td.data.inHouse.length} icon="bed" tone="green" />
          <Stat label="Cleaning today" value={td.data.housekeeping.length} icon="broom" tone="violet" />
        </div>
      )}
      <Card title="Availability" actions={<>
        <Button size="sm" icon="chevronLeft" onClick={() => setStart(addDays(start, -7))} />
        <Button size="sm" onClick={() => setStart(addDays(today(), -2))}>Today</Button>
        <Button size="sm" icon="chevronRight" onClick={() => setStart(addDays(start, 7))} />
        <Button size="sm" kind="primary" icon="plus" onClick={() => setEdit(S.reservations.defaults!())}>Reservation</Button>
      </>}>
        {grid.loading && !grid.data ? <Loading /> : (grid.data ?? []).length === 0 ? <Empty icon="bed" text="No short-stay units yet. Edit a unit and tick “Short-stay unit” to rent it by the night." /> : (
          <div className="timeline">
            <div className="tl-grid" style={{ gridTemplateColumns: `180px repeat(${days}, 1fr)` }}>
              <div className="tl-head" />
              {dates.map((d) => { const x = new Date(d + 'T00:00:00'); return <div key={d} className={'tl-head' + (d === t ? ' today' : '')}>{x.toLocaleDateString('en-US', { weekday: 'narrow' })}<br />{x.getDate()}</div>; })}
              {grid.data.map((row: any) => (
                <Row key={row.unit.id} row={row} dates={dates} label={lk.unitLabel(row.unit.id)} onOpen={(r) => setEdit(r)} onNew={(d) => setEdit({ ...S.reservations.defaults!(), unitId: row.unit.id, checkIn: d, checkOut: addDays(d, 2) })} />
              ))}
            </div>
          </div>
        )}
      </Card>
      {td.data && td.data.inHouse.length + td.data.arrivals.length > 0 && (
        <Card title="Today">
          {[...td.data.arrivals.map((r: any) => ({ ...r, k: 'Arriving' })), ...td.data.inHouse.map((r: any) => ({ ...r, k: 'In house' }))].map((r: any) => (
            <div key={r.id + r.k} className="list-item">
              <Badge value={r.status} /><div style={{ flex: 1 }}><div className="strong">{r.guestName}</div><div className="small muted">{lk.unitLabel(r.unitId)} · {r.checkIn} → {r.checkOut} · door code <span className="mono">{r.accessCode}</span></div></div>
              <span className="strong">{money(r.totalCents)}</span>
              {r.status === 'BOOKED' && <Button size="sm" kind="primary" onClick={() => S.act(`/api/stay/reservations/${r.id}/check-in`, 'Checked in', reload, () => {})}>Check in</Button>}
              {r.status === 'CHECKED_IN' && <Button size="sm" kind="success" onClick={() => S.act(`/api/stay/reservations/${r.id}/check-out`, 'Checked out', reload, () => {})}>Check out</Button>}
            </div>
          ))}
        </Card>
      )}
      {edit && <ResourceForm def={S.reservations} initial={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
    </div>
  );
}

function Row({ row, dates, label, onOpen, onNew }: { row: any; dates: string[]; label: string; onOpen: (r: any) => void; onNew: (d: string) => void }) {
  const first = dates[0];
  const n = dates.length;
  const idx = (d: string) => Math.round((new Date(d + 'T00:00:00').getTime() - new Date(first + 'T00:00:00').getTime()) / 86400000);
  return (
    <>
      <div className="tl-unit"><div><div>{label}</div><div className="small muted">{row.occupancyPercent}% booked · {money(row.unit.nightlyRateCents)}/nt</div></div></div>
      {dates.map((d, i) => (
        <div key={d} className="tl-cell" onDoubleClick={() => onNew(d)} title="Double-click to book">
          {i === 0 && row.reservations.map((r: any) => {
            const a = idx(r.checkIn), b = idx(r.checkOut);
            if (b < 0 || a >= n) return null;
            // bars run from mid-day of check-in to mid-day of check-out (hotel style)
            const startPos = a >= 0 ? a * 100 + 50 : 0;
            const endPos = b < n ? b * 100 + 50 : n * 100;
            return (
              <div key={r.id} className="tl-bar" onClick={() => onOpen(r)}
                style={{ left: `${startPos}%`, width: `${endPos - startPos}%`, background: COLORS[r.status] || '#8A94A8' }}>
                {r.guestName}
              </div>
            );
          })}
        </div>
      ))}
    </>
  );
}
