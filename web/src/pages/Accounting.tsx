import { useState } from 'react';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { useRoute } from '../lib/router';
import { date, downloadText, money, title, toCsv } from '../lib/format';
import { ResourcePage } from '../components/ResourcePage';
import { Badge, Button, Card, Empty, ErrorBox, Field, Loading, Progress, Stat, Tabs, useAsync, useToast } from '../components/ui';
import * as S from '../lib/schemas';

const yearStart = () => `${new Date().getFullYear()}-01-01`;
const todayIso = () => new Date().toISOString().slice(0, 10);

export default function Accounting() {
  const { user, isAdmin } = useSession();
  const route = useRoute();
  const ownerOnly = user!.role === 'OWNER';
  const [tab, setTab] = useState(ownerOnly ? 'owner' : route.query.get('tab') || 'pl');
  const tabs = ownerOnly ? [{ key: 'owner', label: 'Owner statement' }] : [
    { key: 'pl', label: 'Income statement' }, { key: 'budget', label: 'Budget vs actual' }, { key: 'aging', label: 'Receivables aging' },
    { key: 'rentroll', label: 'Rent roll' }, { key: 'owner', label: 'Owner statements' }, { key: 'expenses', label: 'Expenses' },
    { key: 'budgets', label: 'Budgets' }, { key: 'exports', label: 'Exports' },
  ];
  return (
    <div>
      <div className="page-head"><div><h1>{ownerOnly ? 'My owner statement' : 'Accounting & reports'}</h1><p>{ownerOnly ? 'Income and expenses for the units you own.' : 'Audit-ready books: income, expenses, budgets, owner statements and QuickBooks / Xero exports.'}</p></div>
        <div className="actions"><Button icon="download" onClick={() => window.print()}>Print / PDF</Button></div></div>
      <Tabs value={tab} onChange={setTab} tabs={tabs} />
      {tab === 'pl' && <IncomeStatement />}
      {tab === 'budget' && <BudgetVsActual />}
      {tab === 'aging' && <Aging />}
      {tab === 'rentroll' && <RentRoll />}
      {tab === 'owner' && <OwnerStatement ownerOnly={ownerOnly} />}
      {tab === 'expenses' && <ResourcePage def={S.expenses} embedded />}
      {tab === 'budgets' && <ResourcePage def={S.budgets} embedded />}
      {tab === 'exports' && isAdmin && <Exports />}
    </div>
  );
}

function Range({ from, to, setFrom, setTo }: { from: string; to: string; setFrom: (v: string) => void; setTo: (v: string) => void }) {
  return <div className="row mb wrap">
    <Field label="From"><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
    <Field label="To"><input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
  </div>;
}

function Lines({ rows }: { rows: [string, number][] }) {
  return <>{rows.map(([k, v]) => <div key={k} className="list-item"><span style={{ flex: 1 }}>{title(k)}</span><span className="strong">{money(v)}</span></div>)}</>;
}

function IncomeStatement() {
  const [from, setFrom] = useState(yearStart());
  const [to, setTo] = useState(todayIso());
  const { data, loading, error } = useAsync(() => api.get(`/api/reports/income-statement?from=${from}&to=${to}`), [from, to]);
  return (
    <div>
      <Range from={from} to={to} setFrom={setFrom} setTo={setTo} />
      {loading && !data ? <Loading /> : error ? <ErrorBox text={error} /> : data && <>
        <div className="grid cols-3 mb">
          <Stat label="Income collected" value={money(data.totalIncomeCents)} icon="dollar" tone="green" />
          <Stat label="Expenses" value={money(data.totalExpenseCents)} icon="card" tone="red" />
          <Stat label="Net operating income" value={money(data.netCents)} icon="chart" tone={data.netCents >= 0 ? 'blue' : 'red'} />
        </div>
        <div className="grid cols-2">
          <Card title="Income"><Lines rows={Object.entries(data.income) as any} /><div className="list-item"><span className="strong" style={{ flex: 1 }}>Total income</span><span className="strong">{money(data.totalIncomeCents)}</span></div></Card>
          <Card title="Expenses"><Lines rows={Object.entries(data.expenses) as any} /><div className="list-item"><span className="strong" style={{ flex: 1 }}>Total expenses</span><span className="strong">{money(data.totalExpenseCents)}</span></div></Card>
        </div>
      </>}
    </div>
  );
}

function BudgetVsActual() {
  const [year, setYear] = useState(new Date().getFullYear());
  const { data, loading } = useAsync(() => api.get(`/api/reports/budget-vs-actual?year=${year}`), [year]);
  const ytd = (new Date().getMonth() + 1) / 12 * 100;
  return (
    <div>
      <div className="row mb"><Field label="Fiscal year"><select value={year} onChange={(e) => setYear(Number(e.target.value))}>{[0, 1, 2].map((n) => <option key={n}>{new Date().getFullYear() - n}</option>)}</select></Field></div>
      {loading && !data ? <Loading /> : (data ?? []).length === 0 ? <Card><Empty icon="chart" text="No budget lines for this year. Add them under Budgets." /></Card> : (
        <Card pad={false}>
          <div className="table-wrap"><table className="table table-cards">
            <thead><tr><th>Category</th><th>Kind</th><th className="num">Budget</th><th className="num">Actual</th><th className="num">Remaining</th><th style={{ width: 220 }}>Used (year {Math.round(ytd)}% elapsed)</th></tr></thead>
            <tbody>{data.map((r: any) => (
              <tr key={r.category + r.kind}>
                <td data-label="Category" className="strong">{title(r.category)}</td><td data-label="Kind"><Badge value={r.kind} plain /></td>
                <td data-label="Budget" className="num">{money(r.budgetCents)}</td><td data-label="Actual" className="num">{money(r.actualCents)}</td>
                <td data-label="Remaining" className="num">{money(r.varianceCents)}</td>
                <td data-label="Used"><div className="row"><div style={{ flex: 1 }}><Progress value={r.percentUsed} tone={r.kind === 'EXPENSE' && r.percentUsed > ytd + 10 ? 'red' : r.kind === 'INCOME' ? 'green' : undefined} /></div><span className="small strong">{r.percentUsed}%</span></div></td>
              </tr>
            ))}</tbody>
          </table></div>
        </Card>
      )}
    </div>
  );
}

function Aging() {
  const { data, loading } = useAsync(() => api.get('/api/reports/aging'), []);
  if (loading && !data) return <Loading />;
  const t = data.totals;
  const cols = [['currentCents', 'Not yet due'], ['d1_30Cents', '1–30 days'], ['d31_60Cents', '31–60'], ['d61_90Cents', '61–90'], ['over90Cents', '90+']];
  return (
    <div>
      <div className="grid cols-4 mb">
        <Stat label="Total receivable" value={money(t.totalCents)} icon="dollar" tone="blue" />
        <Stat label="1–30 days late" value={money(t.d1_30Cents)} icon="clock" tone="amber" />
        <Stat label="31–90 days late" value={money(t.d31_60Cents + t.d61_90Cents)} icon="alert" tone="red" />
        <Stat label="Over 90 days" value={money(t.over90Cents)} icon="alert" tone="red" sub="consider collections" />
      </div>
      <Card pad={false}>
        <div className="table-wrap"><table className="table table-cards">
          <thead><tr><th>Unit</th>{cols.map(([, l]) => <th key={l} className="num">{l}</th>)}<th className="num">Total</th></tr></thead>
          <tbody>{data.rows.map((r: any) => <tr key={r.unitId}><td data-label="Unit" className="strong">{r.unit}</td>{cols.map(([k, l]) => <td key={k} data-label={l} className="num">{r[k] ? money(r[k]) : '—'}</td>)}<td data-label="Total" className="num strong">{money(r.totalCents)}</td></tr>)}</tbody>
        </table></div>
        {data.rows.length === 0 && <Empty icon="check" text="Nothing outstanding 🎉" />}
      </Card>
    </div>
  );
}

function RentRoll() {
  const { data, loading } = useAsync(() => api.get('/api/reports/rent-roll'), []);
  if (loading && !data) return <Loading />;
  const rows: any[] = data ?? [];
  const cols = [{ key: 'unit', label: 'Unit' }, { key: 'occupancy', label: 'Status' }, { key: 'tenant', label: 'Tenant' }, { key: 'leaseStart', label: 'Lease start' }, { key: 'leaseEnd', label: 'Lease end' }, { key: 'rent', label: 'Rent' }, { key: 'balance', label: 'Balance' }];
  return (
    <Card pad={false} title="Rent roll" actions={<Button size="sm" icon="download" onClick={() => downloadText(toCsv(rows.map((r) => ({ ...r, rent: (r.rentCents / 100).toFixed(2), balance: (r.balanceCents / 100).toFixed(2) })), cols), 'rent-roll.csv')}>CSV</Button>}>
      <div className="table-wrap" style={{ marginTop: 12 }}><table className="table table-cards">
        <thead><tr>{cols.map((c) => <th key={c.key} className={['rent', 'balance'].includes(c.key) ? 'num' : ''}>{c.label}</th>)}</tr></thead>
        <tbody>{rows.map((r) => <tr key={r.unitId}><td data-label="Unit" className="strong">{r.unit}</td><td data-label="Status"><Badge value={r.occupancy} /></td><td data-label="Tenant">{r.tenant || '—'}</td><td data-label="Lease start">{date(r.leaseStart)}</td><td data-label="Lease end">{date(r.leaseEnd)}</td><td data-label="Rent" className="num">{r.rentCents ? money(r.rentCents) : '—'}</td><td data-label="Balance" className={'num ' + (r.balanceCents > 0 ? 'strong' : 'muted')}>{money(r.balanceCents)}</td></tr>)}</tbody>
      </table></div>
    </Card>
  );
}

function OwnerStatement({ ownerOnly }: { ownerOnly: boolean }) {
  const { lookups: lk } = useSession();
  const owners = lk.users.filter((u) => u.role === 'OWNER');
  const [owner, setOwner] = useState<string>('');
  const [from, setFrom] = useState(() => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - 1); return d.toISOString().slice(0, 10); });
  const [to, setTo] = useState(todayIso());
  const [fee, setFee] = useState(8);
  const ownerId = ownerOnly ? '' : owner || String(owners[0]?.id || '');
  const { data, loading, error } = useAsync(() => (ownerOnly || ownerId ? api.get(`/api/reports/owner-statement?from=${from}&to=${to}&managementFeeBps=${Math.round(fee * 100)}${ownerId ? '&ownerUserId=' + ownerId : ''}`) : Promise.resolve(null)), [ownerId, from, to, fee]);
  return (
    <div>
      <div className="row mb wrap">
        {!ownerOnly && <Field label="Owner"><select value={ownerId} onChange={(e) => setOwner(e.target.value)}>{owners.map((o) => <option key={o.id} value={o.id}>{o.firstName} {o.lastName}</option>)}</select></Field>}
        <Field label="From"><input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></Field>
        <Field label="To"><input type="date" value={to} onChange={(e) => setTo(e.target.value)} /></Field>
        {!ownerOnly && <Field label="Management fee %"><input type="number" step="0.5" value={fee} onChange={(e) => setFee(Number(e.target.value))} style={{ width: 110 }} /></Field>}
      </div>
      {!ownerOnly && owners.length === 0 && <Card><Empty icon="users" text="No owners yet. Invite a person with the Owner role and link units to them." /></Card>}
      {loading && !data ? <Loading /> : error ? <ErrorBox text={error} /> : data && (
        <Card title={`Owner statement · ${data.owner}`} actions={<span className="small muted">{date(data.from)} – {date(data.to)}</span>}>
          <p className="small muted">Units: {data.units.join(', ') || '—'}</p>
          <div className="grid cols-2">
            <div><div className="strong mb">Income</div><Lines rows={Object.entries(data.income) as any} /></div>
            <div><div className="strong mb">Expenses</div>{data.expenses.map((e: any) => <div key={e.id} className="list-item"><span style={{ flex: 1 }}>{date(e.date)} · {e.description || title(e.category)}</span><span>{money(e.amountCents)}</span></div>)}{data.expenses.length === 0 && <p className="muted">No unit expenses.</p>}</div>
          </div>
          <div className="mt" style={{ borderTop: '2px solid var(--border)', paddingTop: 12 }}>
            {[['Total income', data.totalIncomeCents], ['Unit expenses', -data.totalExpenseCents], ['Management fee', -data.managementFeeCents]].map(([l, v]) => <div key={l} className="row between" style={{ padding: '4px 0' }}><span>{l}</span><span>{money(v as number)}</span></div>)}
            <div className="row between" style={{ fontSize: 18, fontWeight: 800, paddingTop: 8 }}><span>Net to owner</span><span>{money(data.netToOwnerCents)}</span></div>
          </div>
        </Card>
      )}
    </div>
  );
}

function Exports() {
  const toast = useToast();
  const [from, setFrom] = useState(yearStart());
  const [to, setTo] = useState(todayIso());
  const items = [
    ['journal', 'Journal entries (QuickBooks Online & Xero)', 'Double-entry journal of every payment and expense. Import in QuickBooks: Settings → Import data → Journal entries. Xero: Accounting → Manual journals → Import.'],
    ['invoices', 'Invoices', 'Every charge with amount, paid, balance and status.'],
    ['payments', 'Payments', 'All money received with method and reference.'],
    ['expenses', 'Expenses', 'All bills paid, with category and GL account.'],
  ];
  return (
    <div>
      <Range from={from} to={to} setFrom={setFrom} setTo={setTo} />
      <div className="grid cols-2">
        {items.map(([k, t, d]) => (
          <Card key={k} title={t}>
            <p className="small muted" style={{ minHeight: 40 }}>{d}</p>
            <Button icon="download" onClick={() => api.download(`/api/reports/export/${k}.csv?from=${from}&to=${to}`, `communitynest-${k}-${from}-to-${to}.csv`).then(() => toast('Downloaded')).catch((e) => toast(e.message, true))}>Download CSV</Button>
          </Card>
        ))}
      </div>
    </div>
  );
}
