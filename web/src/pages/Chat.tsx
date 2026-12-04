import { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { ago, title } from '../lib/format';
import { Icon } from '../components/icons';
import { Avatar, Button, Card, Empty, Modal, useAsync, useToast } from '../components/ui';

/** Community messaging: channels for everyone, board, staff and buildings, plus private messages to the office. */
export default function Chat() {
  const { user, isStaff, lookups: lk } = useSession();
  const toast = useToast();
  const channels = useAsync(() => api.get('/api/chat/channels'), []);
  const [active, setActive] = useState<any>(null);
  const [mobileList, setMobileList] = useState(true);
  const [text, setText] = useState('');
  const [newDm, setNewDm] = useState(false);
  const list: any[] = channels.data ?? [];
  useEffect(() => { if (!active && list.length) setActive(list[0]); }, [list.length]);
  const msgs = useAsync(() => (active ? api.get(`/api/chat/channels/${active.id}/messages`) : Promise.resolve([])), [active?.id]);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: 'smooth' }); }, [msgs.data]);
  useEffect(() => { if (!active) return; const t = setInterval(msgs.reload, 8000); return () => clearInterval(t); }, [active?.id]);

  const send = async () => {
    if (!text.trim() || !active) return;
    try { await api.post(`/api/chat/channels/${active.id}/messages`, { body: text.trim() }); setText(''); msgs.reload(); } catch (e: any) { toast(e.message, true); }
  };
  const icon = (t: string) => ({ COMMUNITY: 'users', BOARD: 'shield', STAFF: 'wrench', BUILDING: 'building', DIRECT: 'chat', SUPPORT: 'info' } as Record<string, string>)[t] || 'chat';

  return (
    <div>
      <div className="page-head"><div><h1>Messages</h1><p>Talk with neighbors, the board and the management office.</p></div>
        <div className="actions"><Button icon="plus" onClick={() => setNewDm(true)}>{isStaff ? 'New conversation' : 'Message the office'}</Button></div></div>
      <Card pad={false}>
        <div className={'chat' + (mobileList ? ' show-list' : '')}>
          <div className="chat-list">
            {list.map((c) => (
              <button key={c.id} className={active?.id === c.id ? 'on' : ''} onClick={() => { setActive(c); setMobileList(false); }}>
                <div className="avatar sm" style={{ background: 'var(--brand-50)', color: 'var(--brand)' }}><Icon name={icon(c.type)} size={14} /></div>
                <div style={{ flex: 1, minWidth: 0 }}><div className="strong">{c.name}</div><div className="small muted">{title(c.type)}{c.lastMessageAt ? ' · ' + ago(c.lastMessageAt) : ''}</div></div>
              </button>
            ))}
            {list.length === 0 && <Empty icon="chat" text="No channels yet" />}
          </div>
          <div className="chat-main">
            {active ? <>
              <div className="row" style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
                <button className="icon-btn menu-btn" onClick={() => setMobileList(true)} aria-label="Back"><Icon name="chevronLeft" /></button>
                <div className="strong">{active.name}</div><span className="small muted">{title(active.type)}</span>
              </div>
              <div className="messages">
                {(msgs.data ?? []).map((m: any) => {
                  const mine = m.senderUserId === user!.id;
                  return (
                    <div key={m.id} className={'msg' + (mine ? ' mine' : '')}>
                      {!mine && <div className="row small" style={{ marginBottom: 3 }}><Avatar name={m.senderName} small /><span className="strong">{m.senderName}</span><span className="muted">{ago(m.createdAt)}</span></div>}
                      <div className="bubble">{m.body}</div>
                      {mine && <div className="small muted right" style={{ marginTop: 2 }}>{ago(m.createdAt)}</div>}
                    </div>
                  );
                })}
                {(msgs.data ?? []).length === 0 && <Empty icon="chat" text="Say hello 👋" />}
                <div ref={end} />
              </div>
              <form className="composer" onSubmit={(e) => { e.preventDefault(); send(); }}>
                <input type="text" placeholder={`Message ${active.name}…`} value={text} onChange={(e) => setText(e.target.value)} />
                <Button kind="primary" icon="send" type="submit">Send</Button>
              </form>
            </> : <Empty icon="chat" text="Pick a conversation" />}
          </div>
        </div>
      </Card>
      {newDm && <NewConversation onClose={() => setNewDm(false)} onCreated={(c) => { setNewDm(false); channels.reload(); setActive(c); setMobileList(false); }} people={lk.users} staff={isStaff} />}
    </div>
  );
}

function NewConversation({ onClose, onCreated, people, staff }: { onClose: () => void; onCreated: (c: any) => void; people: any[]; staff: boolean }) {
  const [type, setType] = useState(staff ? 'DIRECT' : 'SUPPORT');
  const [name, setName] = useState(staff ? '' : 'Question for the office');
  const [member, setMember] = useState('');
  return (
    <Modal title="New conversation" onClose={onClose} footer={<><Button onClick={onClose}>Cancel</Button><Button kind="primary" onClick={async () => {
      const c = await api.post('/api/chat/channels', { name: name || 'Conversation', type, memberIds: member ? [Number(member)] : [] });
      onCreated(c);
    }}>Start</Button></>}>
      <div className="stack">
        {staff && <label className="field"><span>Type</span><select value={type} onChange={(e) => setType(e.target.value)}>{['DIRECT', 'BUILDING', 'COMMUNITY', 'STAFF', 'BOARD'].map((t) => <option key={t} value={t}>{title(t)}</option>)}</select></label>}
        <label className="field"><span>Subject / channel name</span><input type="text" value={name} onChange={(e) => setName(e.target.value)} /></label>
        {type === 'DIRECT' && <label className="field"><span>With</span><select value={member} onChange={(e) => setMember(e.target.value)}><option value="">Select person…</option>{people.map((p) => <option key={p.id} value={p.id}>{p.firstName} {p.lastName}</option>)}</select></label>}
        {type === 'SUPPORT' && <p className="small muted">The management office will see this conversation and reply here.</p>}
      </div>
    </Modal>
  );
}
