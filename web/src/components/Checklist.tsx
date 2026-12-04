import { useState } from 'react';
import { api } from '../lib/api';
import { Button, Progress, useToast } from './ui';
import { Icon } from './icons';

type Item = { label: string; done: boolean; note?: string };

/** Tick-off checklist stored as JSON on move-in / move-out records. */
export function ChecklistEditor({ row, path, editable, onSaved }: { row: any; path: string; editable: boolean; onSaved: () => void }) {
  const toast = useToast();
  const [items, setItems] = useState<Item[]>(() => { try { return JSON.parse(row.itemsJson || '[]'); } catch { return []; } });
  const [newItem, setNewItem] = useState('');
  const [busy, setBusy] = useState(false);
  const done = items.filter((i) => i.done).length;
  const save = async () => {
    setBusy(true);
    try {
      const allDone = items.length > 0 && done === items.length;
      await api.put(`${path}/${row.id}`, { ...row, itemsJson: JSON.stringify(items), completedAt: allDone ? row.completedAt || new Date().toISOString() : null });
      toast('Checklist saved');
      onSaved();
    } catch (e: any) { toast(e.message, true); } finally { setBusy(false); }
  };
  return (
    <div className="card" style={{ padding: 16, marginBottom: 18 }}>
      <div className="row between mb"><span className="strong">{done} of {items.length} complete</span><span className="muted small">{items.length ? Math.round((done / items.length) * 100) : 0}%</span></div>
      <Progress value={items.length ? (done / items.length) * 100 : 0} tone={done === items.length && items.length ? 'green' : undefined} />
      <div className="mt">
        {items.map((it, i) => (
          <div key={i} className="checklist-item">
            <input type="checkbox" checked={it.done} disabled={!editable} style={{ width: 18, height: 18, accentColor: 'var(--brand)' }}
              onChange={(e) => setItems(items.map((x, n) => (n === i ? { ...x, done: e.target.checked } : x)))} />
            <span style={{ flex: 1, textDecoration: it.done ? 'line-through' : undefined, color: it.done ? 'var(--muted)' : undefined }}>{it.label}</span>
            {editable && <button className="icon-btn" style={{ width: 28, height: 28 }} onClick={() => setItems(items.filter((_, n) => n !== i))} aria-label="Remove"><Icon name="x" size={14} /></button>}
          </div>
        ))}
      </div>
      {editable && (
        <div className="row mt">
          <input type="text" placeholder="Add an item…" value={newItem} onChange={(e) => setNewItem(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && newItem.trim()) { setItems([...items, { label: newItem.trim(), done: false }]); setNewItem(''); } }} />
          <Button onClick={() => { if (newItem.trim()) { setItems([...items, { label: newItem.trim(), done: false }]); setNewItem(''); } }}>Add</Button>
          <Button kind="primary" loading={busy} onClick={save}>Save</Button>
        </div>
      )}
    </div>
  );
}
