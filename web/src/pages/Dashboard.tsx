import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { navigate } from '../lib/router';
import { ago, date, dateTime, money, title } from '../lib/format';
import { Icon } from '../components/icons';
import { Badge, Button, Card, Empty, ErrorBox, Loading, PlateTag, Stat, useAsync } from '../components/ui';

export function Dashboard() {
  const { user, community, isStaff, lookups: lk } = useSession();
  const { data: d, error, loading } = useAsync(() => api.get('/api/dashboard'), []);
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  if (loading && !d) return <Loading />;
  if (error) return <ErrorBox text={error} />;
  if (!d) return null;

  const head = (
    <div className="page-head">
      <div><h1>{greet}, {user!.firstName} 👋</h1><p>{community?.name} · {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p></div>
      <div className="actions">
        {isStaff ? <>
          <Button icon="megaphone" onClick={() => navigate('/announcements')}>Announce</Button>
          <Button icon="shield" onClick={() => navigate('/gate')}>Gate console</Button>
          <Button kind="primary" icon="plus" onClick={() => navigate('/billing')}>New charge</Button>
        </> : <>
          <Button icon="qr" onClick={() => navigate('/visitors')}>Guest pass</Button>
          <Button kind="primary" icon="wrench" onClick={() => navigate('/maintenance?new=1')}>Request repair</Button>
        </>}
      </div>
    </div>
  );

  const shared = (
    <div className="grid cols-2 mt">
      <Card title="Announcements" actions={<Button size="sm" kind="ghost" onClick={() => navigate('/announcements')}>View all</Button>}>
        {d.announcements.length === 0 ? <Empty icon="megaphone" text="No announcements" /> : d.announcements.map((a: any) => (
          <div key={a.id} className="list-item">
            <div className={'stat ico tone-' + (a.priority === 'EMERGENCY' ? 'red' : a.priority === 'IMPORTANT' ? 'amber' : 'blue')} style={{ width: 36, height: 36, padding: 0, display: 'grid', placeItems: 'center', borderRadius: 10 }}><Icon name="megaphone" size={16} /></div>
            <div style={{ flex: 1, minWidth: 0 }}><div className="strong">{a.pinned ? '📌 ' : ''}{a.title}</div><div className="small muted" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{a.body}</div></div>
            <span className="small muted">{ago(a.createdAt)}</span>
          </div>
        ))}
      </Card>
      <Card title="Upcoming events" actions={<Button size="sm" kind="ghost" onClick={() => navigate('/events')}>Calendar</Button>}>
        {d.upcomingEvents.length === 0 ? <Empty icon="calendar" text="Nothing scheduled" /> : d.upcomingEvents.map((e: any) => {
          const dt = new Date(e.startsAt);
          return (
            <div key={e.id} className="list-item">
              <div style={{ width: 46, textAlign: 'center', borderRadius: 10, background: 'var(--brand-50)', color: 'var(--brand)', padding: '4px 0' }}>
                <div className="small strong">{dt.toLocaleDateString('en-US', { month: 'short' }).toUpperCase()}</div><div style={{ fontSize: 18, fontWeight: 800 }}>{dt.getDate()}</div>
              </div>
              <div style={{ flex: 1 }}><div className="strong">{e.title}</div><div className="small muted">{dateTime(e.startsAt)} · {e.location}</div></div>
              <Badge value={e.category} />
            </div>
          );
        })}
      </Card>
    </div>
  );

  if (!isStaff) {
    return (
      <div>
        {head}
        <div className="grid cols-4">
          <Stat label="Balance due" value={money(d.balanceCents)} icon="dollar" tone={d.balanceCents > 0 ? 'amber' : 'green'} sub={d.balanceCents > 0 ? 'Tap to pay online' : 'All paid — thank you!'} onClick={() => navigate('/billing')} />
          <Stat label="Open requests" value={d.myOpenRequests.length} icon="wrench" tone="violet" onClick={() => navigate('/maintenance')} />
          <Stat label="Active guest passes" value={d.myActivePasses.length} icon="qr" tone="blue" onClick={() => navigate('/visitors')} />
          <Stat label="My vehicles" value={d.myVehicles.length} icon="car" tone="slate" onClick={() => navigate('/parking')} />
        </div>
        <div className="grid cols-3 mt">
          <Card title="My requests">
            {d.myOpenRequests.length === 0 ? <Empty icon="check" text="No open requests" /> : d.myOpenRequests.map((r: any) => (
              <div key={r.id} className="list-item"><div style={{ flex: 1 }}><div className="strong">{r.title}</div><div className="small muted">{title(r.category)} · {ago(r.createdAt)}</div></div><Badge value={r.status} /></div>
            ))}
          </Card>
          <Card title="Guest passes">
            {d.myActivePasses.length === 0 ? <Empty icon="qr" text="No active passes" action={<Button size="sm" onClick={() => navigate('/visitors')}>Create one</Button>} /> : d.myActivePasses.map((p: any) => (
              <div key={p.id} className="list-item"><Icon name="qr" /><div style={{ flex: 1 }}><div className="strong">{p.guestName}</div><div className="small muted">until {dateTime(p.validTo)}</div></div>{p.vehiclePlate && <PlateTag plate={p.vehiclePlate} />}</div>
            ))}
          </Card>
          <Card title="My bookings">
            {d.myUpcomingBookings.length === 0 ? <Empty icon="calendar" text="No upcoming bookings" action={<Button size="sm" onClick={() => navigate('/amenities')}>Book an amenity</Button>} /> : d.myUpcomingBookings.map((b: any) => (
              <div key={b.id} className="list-item"><Icon name="pool" /><div style={{ flex: 1 }}><div className="strong">{lk.amenityName(b.amenityId)}</div><div className="small muted">{dateTime(b.startsAt)}</div></div><Badge value={b.status} /></div>
            ))}
          </Card>
        </div>
        {shared}
      </div>
    );
  }

  const max = Math.max(1, ...d.collectionsTrend.map((t: any) => t.collectedCents));
  const cats = Object.entries(d.requestsByCategory || {}) as [string, number][];
  const catMax = Math.max(1, ...cats.map(([, n]) => n));
  return (
    <div>
      {head}
      <div className="grid cols-4">
        <Stat label="Collected this month" value={money(d.collectedThisMonthCents, { compact: true })} icon="dollar" tone="green" onClick={() => navigate('/billing')} sub={`${money(d.outstandingCents, { compact: true })} outstanding`} />
        <Stat label="Overdue" value={money(d.overdueCents, { compact: true })} icon="alert" tone="red" onClick={() => navigate('/accounting?tab=aging')} sub="Late fees apply automatically" />
        <Stat label="Open requests" value={d.openRequests} icon="wrench" tone="violet" onClick={() => navigate('/maintenance')} sub={d.emergencyRequests ? <span className="tone-red badge plain">{d.emergencyRequests} emergency</span> : 'No emergencies'} />
        <Stat label="Units · residents" value={`${d.units} · ${d.residents}`} icon="building" tone="blue" onClick={() => navigate('/units')} sub={`${d.activeLeases} active leases`} />
        <Stat label="Visitors today" value={d.visitorsToday} icon="gate" tone="blue" onClick={() => navigate('/gate')} />
        <Stat label="Registered vehicles" value={d.registeredVehicles} icon="car" tone="slate" onClick={() => navigate('/parking')} sub={`${d.activeVisitorPermits} visitor permits active`} />
        <Stat label="Parking violations" value={d.openViolations} icon="ticket" tone="amber" onClick={() => navigate('/parking?tab=violations')} sub="open" />
        <Stat label="Guests in house" value={d.guestsInHouse} icon="bed" tone="violet" onClick={() => navigate('/stay')} sub="short-stay units" />
      </div>
      <div className="grid cols-3 mt">
        <Card title="Collections – last 6 months" className="span-2">
          <div className="bar-chart">
            {d.collectionsTrend.map((t: any) => (
              <div className="b" key={t.month} title={money(t.collectedCents)}>
                <span className="strong" style={{ color: 'var(--text-2)' }}>{money(t.collectedCents, { compact: true })}</span>
                <div style={{ height: `${(t.collectedCents / max) * 100}%` }} />
                <span>{new Date(t.month + '-01T00:00:00').toLocaleDateString('en-US', { month: 'short' })}</span>
              </div>
            ))}
          </div>
        </Card>
        <Card title="Open requests by type">
          {cats.length === 0 ? <Empty icon="check" text="All clear" /> : cats.map(([c, n]) => (
            <div key={c} style={{ marginBottom: 12 }}>
              <div className="row between small"><span className="strong">{title(c)}</span><span>{n}</span></div>
              <div className="progress"><div style={{ width: (n / catMax) * 100 + '%' }} /></div>
            </div>
          ))}
        </Card>
      </div>
      <div className="grid cols-2 mt">
        <Card title="Latest maintenance requests" actions={<Button size="sm" kind="ghost" onClick={() => navigate('/maintenance')}>Board</Button>}>
          {d.recentRequests.map((r: any) => (
            <div key={r.id} className="list-item" style={{ cursor: 'pointer' }} onClick={() => navigate('/maintenance')}>
              <Badge value={r.priority} />
              <div style={{ flex: 1, minWidth: 0 }}><div className="strong">{r.title}</div><div className="small muted">{r.unitId ? lk.unitLabel(r.unitId) + ' · ' : ''}{title(r.category)} · {date(r.createdAt)}</div></div>
              <Badge value={r.status} />
            </div>
          ))}
        </Card>
        <Card title="Quick actions">
          <div className="grid cols-2">
            {[['receipt', 'Bill all units', '/billing?bulk=1'], ['key', 'New lease', '/leasing'], ['ticket', 'Report parking violation', '/parking?tab=violations'], ['scan', 'Check in a visitor', '/gate'],
              ['bed', 'Short-stay front desk', '/stay'], ['download', 'QuickBooks / Xero export', '/accounting?tab=exports'], ['vote', 'Start a vote', '/polls'], ['users', 'Invite residents', '/people']].map(([i, l, p]) => (
              <button key={l} className="btn" style={{ height: 52, justifyContent: 'flex-start' }} onClick={() => navigate(p)}><Icon name={i} />{l}</button>
            ))}
          </div>
        </Card>
      </div>
      {shared}
    </div>
  );
}
