import { useState } from 'react';
import { useSession } from '../lib/session';
import { time, money, title } from '../lib/format';
import { Icon } from '../components/icons';
import { ResourceForm, ResourcePage } from '../components/ResourcePage';
import { Button, Card, Tabs } from '../components/ui';
import * as S from '../lib/schemas';

const ICON: Record<string, string> = { POOL: 'pool', GYM: 'bolt', EV_CHARGER: 'bolt', GUEST_SUITE: 'bed', PARTY_ROOM: 'calendar', CLUBHOUSE: 'building' };

export default function Amenities() {
  const { lookups: lk, isAdmin } = useSession();
  const [tab, setTab] = useState('book');
  const [booking, setBooking] = useState<any>(null);
  return (
    <div>
      <div className="page-head"><div><h1>Amenities</h1><p>Book the pool, clubhouse, courts, guest suites and EV chargers.</p></div></div>
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'book', label: 'Book' }, { key: 'bookings', label: 'Bookings' }, ...(isAdmin ? [{ key: 'manage', label: 'Manage amenities' }] : [])]} />
      {tab === 'book' && (
        <div className="grid cols-3">
          {lk.amenities.filter((a) => a.active !== false).map((a) => (
            <Card key={a.id}>
              <div className="row" style={{ alignItems: 'flex-start' }}>
                <div className="stat" style={{ padding: 0 }}><div className="ico tone-blue"><Icon name={ICON[a.kind] || 'pool'} size={20} /></div></div>
                <div style={{ flex: 1 }}>
                  <div className="strong" style={{ fontSize: 16 }}>{a.name}</div>
                  <div className="small muted">{title(a.kind)} · {time(a.opensAt)}–{time(a.closesAt)} · up to {a.capacity}</div>
                </div>
              </div>
              {a.rules && <p className="small muted" style={{ minHeight: 40 }}>{a.rules}</p>}
              <div className="row between mt">
                <span className="strong">{a.feeCents ? money(a.feeCents) + ' / booking' : 'Free'}{a.requiresApproval ? <span className="badge tone-amber plain" style={{ marginLeft: 6 }}>Approval</span> : null}</span>
                <Button kind="primary" size="sm" onClick={() => setBooking({ ...S.bookings.defaults!(), amenityId: a.id })}>Book</Button>
              </div>
            </Card>
          ))}
        </div>
      )}
      {tab === 'bookings' && <ResourcePage def={S.bookings} embedded />}
      {tab === 'manage' && <ResourcePage def={S.amenities} embedded />}
      {booking && <ResourceForm def={S.bookings} initial={booking} onClose={() => setBooking(null)} onSaved={() => { setBooking(null); setTab('bookings'); }} />}
    </div>
  );
}
