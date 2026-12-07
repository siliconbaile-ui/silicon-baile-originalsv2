import { useEffect, useRef } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useSilicon } from '@/lib/silicon-session';
import Navigation from '@/components/silicon/Navigation';
import LocalDraft from '@/components/silicon/LocalDraft';
import TrackQueue from '@/components/silicon/TrackQueue';
import ConnectionConsent from '@/components/silicon/ConnectionConsent';
export default function PrototypeDialog({ active }) {
  const { modal, close } = useSilicon();
  const opener = useRef(null);
  useEffect(() => {
    const remember = e => { if (e.target instanceof HTMLElement && !e.target.closest('[role="dialog"]')) opener.current = e.target.closest('button,a,input') || opener.current; };
    document.addEventListener('focusin', remember);
    return () => document.removeEventListener('focusin', remember);
  }, []);
  return <Dialog open={Boolean(modal)} onOpenChange={isOpen => { if (!isOpen) close(); }}>
    {modal && <DialogContent className="sb-dialog" onCloseAutoFocus={e => { e.preventDefault(); opener.current?.focus(); }}>
      <DialogHeader><DialogTitle>{modal.title}</DialogTitle><DialogDescription>{modal.description}</DialogDescription></DialogHeader>
      {modal.items && <ul className="sb-list">{modal.items.map(item => <li key={item}>{item}</li>)}</ul>}
      {modal.kind === 'menu' && <Navigation active={active} />}
      {modal.kind === 'draft' && <LocalDraft key={modal.title} item={modal} />}
      {modal.kind === 'tracks' && <TrackQueue />}
      {modal.kind === 'request' && <ConnectionConsent company={modal.company} />}
      {!modal.kind && <button type="button" onClick={close} className="sb-btn justify-self-end">Cerrar</button>}
    </DialogContent>}
  </Dialog>;
}