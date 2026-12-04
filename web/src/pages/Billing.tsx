import { useState } from 'react';
import { api, isDemo } from '../lib/api';
import { useSession } from '../lib/session';
import { useRoute } from '../lib/router';
import { addDays, date, money, title, toCents, today } from '../lib/format';
import { ResourceDef, ResourcePage } from '../components/ResourcePage';
import { Badge, Button, Card, confirmDialog, ErrorBox, Field, Modal, Stat, Tabs, useAsync, useToast } from '../components/ui';
import * as S from '../lib/schemas';

export default function Billing() {
  const { isStaff, isAdmin } = useSession();
  const route = useRoute();
  const [tab, setTab] = useState('invoices');
  const [bulk, setBulk] = useState(route.query.get('bulk') === '1');
  const [pay, setPay] = useState<any>(null);
  const [key, setKey] = useState(0);
  const toast = useToast();
  const paid = route.query.get('paid');
  const balance = useAsync(() => (!isStaff ? api.get('/api/billing/balance') : Promise.resolve(null)), [key]);

  const payOnline = async (inv: any) => {
    try {
      const r = await api.post(`/api/invoices/${inv.id}/checkout`);
      if (r.demoPaid || isDemo()) { toast('Payment successful (demo)'); setKey((k) => k + 1); return; }
      window.location.href = r.url;
    } catch (e: any) { toast(e.message, true); }
  };

  const def: ResourceDef = {
    ...S.invoicesDef,
    rowActions: (r) => <>
      {['OPEN', 'OVERDUE', 'PARTIAL'].includes(r.status) && <Button size="sm" kind="primary" onClick={() => payOnline(r)}>Pay {money(r.amountCents - r.paidCents)}</Button>}
      {isAdmin && ['OPEN', 'OVERDUE', 'PARTIAL'].includes(r.status) && <Button size="sm" onClick={() => setPay(r)}>Record payment</Button>}
      {isAdmin && r.paidCents === 0 && r.status !== 'VOID' && <Button size="sm" kind="ghost" onClick={async () => { if (await confirmDialog('Void this invoice?')) api.post(`/api/invoices/${r.id}/void`).then(() => { toast('Voided'); setKey((k) => k + 1); }); }}>Void</Button>}
    </>,
  };

  return (
    <div>
      <div className="page-head">
        <div><h1>{isStaff ? 'Billing & payments' : 'My account'}</h1><p>{isStaff ? 'Invoices, recurring dues and rent, late fees and online payments (card & ACH via Stripe).' : 'Pay dues, rent and other charges securely online.'}</p></div>
        <div className="actions">{isAdmin && <Button icon="receipt" onClick={() => setBulk(true)}>Bill all units</Button>}</div>
      </div>
      {paid && <div className="ok-box mb">Thank you! Your payment was received. It can take a minute to show here.</div>}
      {!isStaff && balance.data && (
        <div className="grid cols-3 mb">
          <Stat label="Balance due" value={money(balance.data.balanceCents)} icon="dollar" tone={balance.data.balanceCents > 0 ? 'amber' : 'green'} sub={balance.data.balanceCents > 0 ? 'Use “Pay” on an invoice below' : 'You are all paid up 🎉'} />
          <Stat label="Payment methods" value="Card · ACH" icon="card" tone="blue" sub="Secured by Stripe" />
          <Stat label="Autopay reminders" value="On" icon="bell" tone="violet" sub="3 days before due" />
        </div>
      )}
      <Tabs value={tab} onChange={setTab} tabs={[{ key: 'invoices', label: 'Invoices' }, ...(isStaff ? [{ key: 'recurring', label: 'Recurring charges' }] : [{ key: 'payments', label: 'Payment history' }])]} />
      {tab === 'invoices' && <ResourcePage key={key} def={def} embedded />}
      {tab === 'recurring' && <ResourcePage def={S.recurring} embedded />}
      {tab === 'payments' && <PaymentHistory />}
      {bulk && <BulkCharge onClose={() => setBulk(false)} onDone={() => { setBulk(false); setKey((k) => k + 1); }} />}
      {pay && <RecordPayment inv={pay} onClose={() => setPay(null)} onDone={() => { setPay(null); setKey((k) => k + 1); }} />}
    </div>
  );
}

function PaymentHistory() {
  const { data } = useAsync(() => api.get('/api/payments'), []);
  return (
    <Card pad={false}>
      <div className="table-wrap"><table className="table table-cards">
        <thead><tr><th>Date</th><th>Method</th><th>Reference</th><th className="num">Amount</th><th>Status</th></tr></thead>
        <tbody>{(data ?? []).map((p: any) => <tr key={p.id}><td data-label="Date">{date(p.paidAt)}</td><td data-label="Method">{title(p.method)}</td><td data-label="Reference">{p.reference || '—'}</td><td data-label="Amount" className="num strong">{money(p.amountCents)}</td><td data-label="Status"><Badge value={p.status} /></td></tr>)}</tbody>
      </table></div>
      {(data ?? []).length === 0 && <div className="empty">No payments yet.</div>}
    </Card>
  );
}

function BulkCharge({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { lookups: lk, community } = useSession();
  const toast = useToast();
  const [f, setF] = useState({ description: `HOA dues ${new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}`, category: 'DUES', amount: ((community?.defaultDuesCents ?? 25000) / 100).toFixed(2), dueDate: addDays(today(), 14) });
  const [err, setErr] = useState<string>();
  const [busy, setBusy] = useState(false);
  const n = lk.units.filter((u) => !u.shortStay).length;
  return (
    <Modal title="Bill all units" onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" loading={busy} onClick={async () => {
      setBusy(true);
      try { const r = await api.post('/api/invoices/bulk', { description: f.description, category: f.category, amountCents: toCents(f.amount), dueDate: f.dueDate, unitIds: lk.units.filter((u) => !u.shortStay).map((u) => u.id) }); toast(`${r.created} invoices created – residents notified`); onDone(); } catch (e: any) { setErr(e.message); } finally { setBusy(false); }
    }}>Create {n} invoices</Button></>}>
      <div className="stack">
        <Field label="Description"><input type="text" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} /></Field>
        <div className="form-grid">
          <Field label="Type"><select value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })}>{['DUES', 'SPECIAL_ASSESSMENT', 'UTILITY', 'OTHER'].map((c) => <option key={c} value={c}>{title(c)}</option>)}</select></Field>
          <Field label="Amount per unit"><input type="text" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
          <Field label="Due date"><input type="date" value={f.dueDate} onChange={(e) => setF({ ...f, dueDate: e.target.value })} /></Field>
        </div>
        <p className="small muted">Total: <span className="strong">{money(toCents(f.amount) * n)}</span> across {n} units. Tip: set up recurring charges to bill dues and rent automatically every month.</p>
        <ErrorBox text={err} />
      </div>
    </Modal>
  );
}

function RecordPayment({ inv, onClose, onDone }: { inv: any; onClose: () => void; onDone: () => void }) {
  const toast = useToast();
  const [f, setF] = useState({ amount: ((inv.amountCents - inv.paidCents) / 100).toFixed(2), method: 'CHECK', reference: '' });
  const [err, setErr] = useState<string>();
  return (
    <Modal title={`Record payment · ${inv.number}`} onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" onClick={async () => {
      try { await api.post(`/api/invoices/${inv.id}/payments`, { amountCents: toCents(f.amount), method: f.method, reference: f.reference }); toast('Payment recorded'); onDone(); } catch (e: any) { setErr(e.message); }
    }}>Record</Button></>}>
      <div className="form-grid">
        <Field label="Amount"><input type="text" value={f.amount} onChange={(e) => setF({ ...f, amount: e.target.value })} /></Field>
        <Field label="Method"><select value={f.method} onChange={(e) => setF({ ...f, method: e.target.value })}>{['CHECK', 'CASH', 'ACH', 'MONEY_ORDER', 'CARD', 'OTHER'].map((m) => <option key={m} value={m}>{title(m)}</option>)}</select></Field>
        <Field label="Check # / reference" full><input type="text" value={f.reference} onChange={(e) => setF({ ...f, reference: e.target.value })} /></Field>
      </div>
      {err && <div className="mt"><ErrorBox text={err} /></div>}
    </Modal>
  );
}
