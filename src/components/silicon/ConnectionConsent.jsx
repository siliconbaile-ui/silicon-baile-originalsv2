import { useState } from 'react';
import { useSilicon } from '@/lib/silicon-session';
export default function ConnectionConsent({ company }) {
  const { setRelation, close } = useSilicon();
  const [checked, setChecked] = useState(false);
  return <form className="sb-form" onSubmit={event => { event.preventDefault(); if (checked) { setRelation(company.id, 'pending'); close(); } }}>
    <label className="flex items-start gap-3"><input className="mt-1 size-4 accent-primary" type="checkbox" checked={checked} onChange={e => setChecked(e.target.checked)} required />Guardar una solicitud de ejemplo para {company.name} en esta pestaña.</label>
    <p className="sb-note">No se enviarán contactos, invitaciones ni mensajes reales. La solicitud aparecerá en «Solicitudes».</p>
    <button type="submit" disabled={!checked} className="sb-primary disabled:opacity-50">Crear solicitud de ejemplo</button>
  </form>;
}