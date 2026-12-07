import { useEffect, useRef, useState } from 'react';
import { Send, CircleUserRound } from 'lucide-react';
import { conversation } from '@/lib/silicon-data';
import { useSilicon } from '@/lib/silicon-session';
import Artwork from '@/components/silicon/Artwork';
export default function TextConversation() {
  const { data, update } = useSilicon();
  const [draft, setDraft] = useState('');
  const list = useRef(null);
  useEffect(() => { if (data.messages.length && list.current) list.current.scrollTop = list.current.scrollHeight; }, [data.messages.length]);
  function send(e) {
    e.preventDefault(); const text = draft.trim(); if (!text || data.messages.length >= 60) return;
    const entry = { id: crypto.randomUUID(), who: 'local', author: 'Tú', role: 'Aporte local', time: new Intl.DateTimeFormat('es-CL', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Santiago', hourCycle: 'h23' }).format(new Date()), text };
    update(old => ({ messages: [...old.messages, entry] })); setDraft('');
  }
  return <><div role="log" aria-label="Conversación de ejemplo, solo en esta pestaña" aria-live="polite" className="sb-chat-list" ref={list}>{[...conversation, ...data.messages].map(m => <article key={m.id} className="sb-msg">{m.who === 'local' ? <CircleUserRound className="sb-msg-face" /> : <Artwork kind={m.who} className="sb-msg-face" />}<div className="sb-msg-body"><div className="sb-msg-head"><strong>{m.author}</strong>{m.role && <small>· {m.role}</small>}<time>{m.time}</time></div><p>{m.text}</p></div></article>)}</div>
    <form className="sb-compose" onSubmit={send}><label className="sr-only" htmlFor="aporte">Aporte local de demostración, no se envía a otras personas</label><input id="aporte" className="sb-input" maxLength={500} autoComplete="off" placeholder="Escribe un mensaje para la mesa…" value={draft} onChange={e => setDraft(e.target.value)} disabled={data.messages.length >= 60}/><button type="submit" aria-label="Añadir aporte local" className="sb-primary" disabled={!draft.trim() || data.messages.length >= 60}><Send /></button></form>{data.messages.length >= 60 && <p className="sb-note p-2" role="status">Se alcanzó el límite de 60 aportes de esta demostración.</p>}
  </>;
}