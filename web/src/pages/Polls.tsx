import { useState } from 'react';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { dateTime, title } from '../lib/format';
import { Icon } from '../components/icons';
import { ResourceDef, ResourceForm } from '../components/ResourcePage';
import { Badge, Button, Card, Empty, Loading, Progress, useAsync, useToast } from '../components/ui';

const pollDef: ResourceDef = {
  key: 'polls', title: 'Polls', icon: 'vote', path: '/api/polls', columns: [],
  fields: [
    { key: 'title', label: 'Question', required: true, full: true },
    { key: 'kind', label: 'Type', type: 'select', options: ['POLL', 'ELECTION', 'BYLAW_AMENDMENT', 'BUDGET_APPROVAL', 'SURVEY'] },
    { key: 'quorumPercent', label: 'Quorum (% of units)', type: 'number' },
    { key: 'options', label: 'Choices (one per line)', type: 'lines', required: true },
    { key: 'opensAt', label: 'Opens', type: 'datetime' }, { key: 'closesAt', label: 'Closes', type: 'datetime' },
    { key: 'secretBallot', label: 'Secret ballot', type: 'check' }, { key: 'description', label: 'Details', type: 'textarea' },
  ],
};

export default function Polls() {
  const { isAdmin } = useSession();
  const { data, loading, reload } = useAsync(() => api.get('/api/polls?size=100&sort=id,desc'), []);
  const [creating, setCreating] = useState(false);
  return (
    <div>
      <div className="page-head">
        <div><h1>Polls & voting</h1><p>Secure online voting — one vote per household, weighted by unit, with quorum tracking.</p></div>
        <div className="actions">{isAdmin && <Button kind="primary" icon="plus" onClick={() => setCreating(true)}>New vote</Button>}</div>
      </div>
      {loading && !data ? <Loading /> : (data?.content ?? []).length === 0 ? <Card><Empty icon="vote" text="No votes yet." /></Card> : (
        <div className="grid cols-2">{data.content.map((p: any) => <PollCard key={p.id} poll={p} onChanged={reload} />)}</div>
      )}
      {creating && <ResourceForm def={pollDef} initial={{ kind: 'POLL', quorumPercent: 0, secretBallot: true, status: 'OPEN', options: 'Yes\nNo\nAbstain' }} onClose={() => setCreating(false)} onSaved={() => { setCreating(false); reload(); }} />}
    </div>
  );
}

function PollCard({ poll, onChanged }: { poll: any; onChanged: () => void }) {
  const { isAdmin } = useSession();
  const toast = useToast();
  const r = useAsync(() => api.get(`/api/polls/${poll.id}/results`), [poll.id]);
  const [choice, setChoice] = useState<number | null>(null);
  const res = r.data;
  const total = res ? res.results.reduce((s: number, x: any) => s + x.votes, 0) : 0;
  const open = poll.status === 'OPEN' && (!poll.closesAt || new Date(poll.closesAt) > new Date());
  return (
    <Card title={poll.title} actions={<Badge value={open ? 'OPEN' : 'CLOSED'} />}>
      <div className="small muted mb">{title(poll.kind)}{poll.closesAt ? ' · closes ' + dateTime(poll.closesAt) : ''}{poll.quorumPercent ? ` · quorum ${poll.quorumPercent}%` : ''}</div>
      {poll.description && <p style={{ marginTop: 0 }}>{poll.description}</p>}
      {!res ? <Loading /> : res.youVoted || !open || res.results.length ? (
        <div className="stack">
          {res.results.map((x: any) => {
            const pct = total ? Math.round((x.votes / total) * 100) : 0;
            return <div key={x.option}><div className="row between small"><span className="strong">{x.option}</span><span>{x.votes} · {pct}%</span></div><Progress value={pct} /></div>;
          })}
          {res.results.length === 0 && <p className="muted">Results are shown after you vote.</p>}
          <div className="row between small muted">
            <span>{res.turnoutPercent}% of households voted</span>
            {poll.quorumPercent > 0 && <span className={res.quorumMet ? 'badge tone-green' : 'badge tone-amber'}>{res.quorumMet ? 'Quorum met' : 'Quorum not yet met'}</span>}
          </div>
          {res.youVoted && <div className="ok-box"><Icon name="check" size={14} /> Your household's vote is recorded.</div>}
        </div>
      ) : null}
      {res && open && !res.youVoted && (
        <div className="stack mt">
          {poll.options.map((o: string, i: number) => (
            <label key={o} className="check card" style={{ padding: '10px 12px', borderColor: choice === i ? 'var(--brand)' : undefined }}>
              <input type="radio" name={'p' + poll.id} checked={choice === i} onChange={() => setChoice(i)} /> {o}
            </label>
          ))}
          <Button kind="primary" disabled={choice == null} onClick={async () => {
            try { await api.post(`/api/polls/${poll.id}/vote?option=${choice}`); toast('Vote submitted'); r.reload(); } catch (e: any) { toast(e.message, true); }
          }}>Submit vote</Button>
        </div>
      )}
      {isAdmin && open && <Button size="sm" kind="ghost" className="mt" onClick={() => api.post(`/api/polls/${poll.id}/close`).then(onChanged)}>Close voting</Button>}
    </Card>
  );
}
