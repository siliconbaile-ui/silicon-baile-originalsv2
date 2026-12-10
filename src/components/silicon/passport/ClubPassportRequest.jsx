import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { CircleCheck, Loader2, ShieldCheck } from 'lucide-react';
import { miElegibilidadClub, solicitarAccesoClub, TEXTO_CONSENTIMIENTO_CLUB, VERSION_CONSENTIMIENTO_CLUB } from '@/lib/club.functions';

export default function ClubPassportRequest({ passport }) {
  const [aceptado, setAceptado] = useState(false);
  const cargar = useServerFn(miElegibilidadClub);
  const solicitar = useServerFn(solicitarAccesoClub);
  const estado = useQuery({ queryKey: ['club-eligibility', passport?.created_by_id], queryFn: () => cargar(), enabled: !!passport });
  const mutation = useMutation({
    mutationFn: () => solicitar({ data: { aceptado: true, version: VERSION_CONSENTIMIENTO_CLUB } }),
    onSuccess: () => { setAceptado(false); estado.refetch(); },
  });
  const completo = passport?.nombre?.trim() && passport?.pais?.trim() && passport?.actividad?.trim();
  if (!passport) return null;

  const estadoActual = estado.data?.estado;
  return <section className="sb-surface grid gap-3 p-4" aria-labelledby="club-solicitud-titulo">
    <div className="flex items-start gap-3"><ShieldCheck className="mt-1 h-5 w-5 shrink-0 text-primary" aria-hidden="true" /><div className="grid gap-1"><h3 id="club-solicitud-titulo" className="sb-h3">Acceso a The Club</h3><p className="sb-note">Puedes solicitar una revisión privada de este Passport. No necesitas publicar tu ficha en el directorio.</p></div></div>
    {estado.isPending && <p className="sb-note" role="status">Consultando tu solicitud…</p>}
    {estado.isError && <p className="text-sm text-destructive" role="alert">No pudimos consultar el estado de tu solicitud.</p>}
    {estadoActual === 'en_revision' && <p className="sb-chip justify-self-start" role="status">Solicitud recibida · pendiente de revisión</p>}
    {estadoActual === 'aprobado' && <p className="sb-chip justify-self-start" role="status"><CircleCheck className="h-4 w-4" />Acceso aprobado para {estado.data.startup}</p>}
    {estadoActual === 'rechazada' && <p className="sb-note" role="status">La solicitud anterior fue rechazada. Puedes corregir la información y solicitar otra revisión.</p>}
    {estadoActual === 'cambios_pendientes' && <p className="sb-note" role="status">Editaste tu Passport después de la aprobación. Se requiere una nueva revisión para recuperar el acceso.</p>}
    {(!estadoActual || estadoActual === 'sin_solicitud' || estadoActual === 'rechazada' || estadoActual === 'cambios_pendientes') && <>
      <p className="sb-note">La administración revisará el nombre, país y actividad de la startup. Esta revisión registra una aprobación de acceso; no es una verificación legal de identidad ni publica tus datos.</p>
      <label className="flex items-start gap-2 text-sm leading-relaxed" htmlFor="consentimiento-revision-club">
        <input id="consentimiento-revision-club" type="checkbox" checked={aceptado} onChange={e => setAceptado(e.target.checked)} aria-describedby="texto-consentimiento-club" />
        <span id="texto-consentimiento-club">{TEXTO_CONSENTIMIENTO_CLUB}</span>
      </label>
      <button type="button" className="sb-primary justify-self-start" onClick={() => mutation.mutate()} disabled={!completo || !aceptado || mutation.isPending}>
        {mutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}Solicitar revisión privada
      </button>
      {!completo && <p className="sb-note">Completa y guarda nombre, país y actividad antes de solicitar acceso.</p>}
    </>}
    {mutation.error && <p className="text-sm text-destructive" role="alert">{mutation.error.message || 'No se pudo registrar la solicitud.'}</p>}
  </section>;
}
