import { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { dateTime, title } from '../lib/format';
import { ResourceDef, ResourcePage } from '../components/ResourcePage';
import { Button, Modal, PlateTag, useToast } from '../components/ui';
import * as S from '../lib/schemas';

/** Guest passes: residents create them and share the QR code; guards scan it at the gate console. */
export default function Visitors() {
  const { isStaff } = useSession();
  const [qr, setQr] = useState<any>(null);
  const def: ResourceDef = {
    ...S.visitorPasses,
    title: isStaff ? 'Visitors' : 'My guests',
    subtitle: isStaff ? 'All guest passes in the community. Use the gate console to scan them.' : 'Create a pass and share the QR code with your guest — the gate lets them in.',
    rowActions: (r, ctx) => <>
      {r.status === 'ACTIVE' && <Button size="sm" icon="qr" onClick={() => setQr(r)}>QR</Button>}
      {r.status === 'ACTIVE' && <Button size="sm" kind="ghost" onClick={() => api.put(`/api/visitor-passes/${r.id}`, { ...r, status: 'REVOKED' }).then(() => { ctx.toast('Pass cancelled'); ctx.reload(); })}>Cancel</Button>}
    </>,
  };
  return (
    <>
      <ResourcePage def={def} />
      {qr && <QrModal pass={qr} onClose={() => setQr(null)} />}
    </>
  );
}

function QrModal({ pass, onClose }: { pass: any; onClose: () => void }) {
  const [img, setImg] = useState<string>();
  const toast = useToast();
  const { community } = useSession();
  useEffect(() => { api.imageUrl(`/api/visitor-passes/${pass.id}/qr`).then(setImg).catch(() => {}); }, [pass.id]);
  const text = `You're invited to ${community?.name}! Show this pass at the gate: code ${pass.token} (valid ${dateTime(pass.validFrom)} – ${dateTime(pass.validTo)}).`;
  const share = async () => {
    if (navigator.share) { try { await navigator.share({ title: 'Guest pass', text }); return; } catch { /* cancelled */ } }
    await navigator.clipboard?.writeText(text);
    toast('Pass details copied – paste them into a text message');
  };
  return (
    <Modal title={`Guest pass · ${pass.guestName}`} onClose={onClose}
      footer={<><Button icon="download" onClick={() => { if (img) { const a = document.createElement('a'); a.href = img; a.download = `guest-pass-${pass.guestName}.png`; a.click(); } }}>Save image</Button><Button kind="primary" icon="send" onClick={share}>Share with guest</Button></>}>
      <div style={{ textAlign: 'center' }}>
        <div className="qr-box">{img ? <img src={img} width={240} height={240} alt="QR code" /> : <div style={{ width: 240, height: 240 }} />}</div>
        <div className="mt mono strong" style={{ fontSize: 18 }}>{pass.token}</div>
        <p className="muted">{title(pass.type)} · {dateTime(pass.validFrom)} → {dateTime(pass.validTo)}</p>
        {pass.vehiclePlate && <p><PlateTag plate={pass.vehiclePlate} state={pass.vehicleState} /> {pass.needsParking ? '· visitor parking included' : ''}</p>}
      </div>
    </Modal>
  );
}
