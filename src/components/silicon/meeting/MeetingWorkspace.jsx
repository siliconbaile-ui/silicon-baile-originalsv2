import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ArrowLeft, Check, Download, FileText, Loader2, Send, ShieldCheck, Users } from 'lucide-react';
import {
  aportarReunionStudio, cerrarReunionStudio, consentirActaReunionStudio,
  generarActaReunionStudio, iniciarReunionStudio, obtenerReunionStudio,
  retirarConsentimientoActaReunionStudio, TEXTO_CONSENTIMIENTO_ACTA_STUDIO,
  VERSION_CONSENTIMIENTO_ACTA_STUDIO, salirReunionStudio,
} from '@/lib/reuniones-studio.functions';
import Md from '@/components/silicon/continuity/Md';
import { descargarTexto } from '@/lib/descargar';

const fecha = value => value ? new Date(value).toLocaleString('es-CL', { timeZone: 'America/Santiago', dateStyle: 'medium', timeStyle: 'short' }) : '';
const estado = value => ({ programada: 'Programada', en_curso: 'En curso', cerrada: 'Cerrada' }[value] || value);

export default function MeetingWorkspace({ id, onVolver }) {
  const [texto, setTexto] = useState('');
  const [consentimiento, setConsentimiento] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [errorCopiar, setErrorCopiar] = useState(false);
  const queryClient = useQueryClient();
  const cargar = useServerFn(obtenerReunionStudio);
  const iniciar = useServerFn(iniciarReunionStudio);
  const cerrar = useServerFn(cerrarReunionStudio);
  const aportar = useServerFn(aportarReunionStudio);
  const consentir = useServerFn(consentirActaReunionStudio);
  const retirar = useServerFn(retirarConsentimientoActaReunionStudio);
  const salir = useServerFn(salirReunionStudio);
  const generar = useServerFn(generarActaReunionStudio);
  const queryKey = ['meeting-studio-session', id];
  const sala = useQuery({ queryKey, queryFn: () => cargar({ data: { id } }), refetchInterval: 5000 });
  const refrescar = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey }),
      queryClient.invalidateQueries({ queryKey: ['meeting-studio-list'] }),
    ]);
  };
  const mutation = useMutation({
    mutationFn: async ({ tipo }) => {
      if (tipo === 'iniciar') return iniciar({ data: { id } });
      if (tipo === 'cerrar') return cerrar({ data: { id } });
      if (tipo === 'aportar') return aportar({ data: { id, texto } });
      if (tipo === 'consentir') return consentir({ data: { id, aceptado: true, version: VERSION_CONSENTIMIENTO_ACTA_STUDIO } });
      if (tipo === 'retirar') return retirar({ data: { id } });
      if (tipo === 'salir') return salir({ data: { id } });
      return generar({ data: { id } });
    },
    onSuccess: async (_, variables) => {
      if (variables.tipo === 'aportar') setTexto('');
      if (variables.tipo === 'consentir') setConsentimiento(false);
      if (variables.tipo === 'salir') {
        await queryClient.invalidateQueries({ queryKey: ['meeting-studio-list'] });
        onVolver();
        return;
      }
      await refrescar();
    },
  });

  if (sala.isPending) return <p className="sb-note" role="status">Abriendo el espacio privado…</p>;
  if (sala.isError) return <div className="grid gap-3"><p className="text-sm text-destructive" role="alert">{sala.error.message || 'No pudimos abrir esta reunión.'}</p><button type="button" className="sb-small-btn justify-self-start" onClick={onVolver}><ArrowLeft />Volver a Meeting Studio</button></div>;
  const { reunion, yo, participantes, aportes, puedeGenerar } = sala.data;
  const pedir = (tipo) => mutation.mutate({ tipo });
  const copiarCodigo = async () => { try { await navigator.clipboard.writeText(reunion.codigo); setCopiado(true); setErrorCopiar(false); } catch { setErrorCopiar(true); setCopiado(false); } };
  const hayActa = Boolean(reunion.acta_generada_en);
  return <section className="sb-surface grid gap-5 p-4 md:p-5" aria-labelledby="meeting-active-title">
    <button type="button" className="sb-small-btn justify-self-start" onClick={onVolver}><ArrowLeft />Mis reuniones</button>
    <header className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2"><span className="sb-eyebrow">Meeting Studio · espacio privado</span><span className="sb-chip"><Users className="h-4 w-4" />{participantes.length} participantes</span><span className="sb-chip">{reunion.estado === 'procesando_acta' ? 'Procesando acta' : estado(reunion.estado)}</span></div>
      <h2 id="meeting-active-title" className="sb-h2">{reunion.titulo}</h2>
      {reunion.objetivo && <p className="sb-note">Objetivo · {reunion.objetivo}</p>}
      {reunion.inicio_programado && <p className="sb-note">Horario · {fecha(reunion.inicio_programado)}</p>}
      {reunion.codigo && <div className="flex flex-wrap items-center gap-2"><span className="sb-note">Código de invitación</span><code className="rounded bg-well px-2 py-1 font-mono">{reunion.codigo}</code><button type="button" className="sb-small-btn" onClick={copiarCodigo}><Clipboard />Copiar código</button>{copiado && <span className="text-xs" role="status">Código copiado</span>}{errorCopiar && <span className="text-xs text-destructive" role="alert">No pudimos copiar; selecciona el código.</span>}</div>}
      <p className="sb-note">Solo agenda y texto. No se activa audio ni se inicia una llamada.</p>
    </header>

    <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(16rem,1fr)]">
      <div className="grid content-start gap-4">
        {reunion.agenda && <section className="sb-room-box grid gap-2"><h3 className="sb-h3">Agenda</h3><p className="whitespace-pre-wrap text-sm">{reunion.agenda}</p></section>}
        <section className="sb-room-box grid gap-3" aria-labelledby="aportes-reunion-title">
          <h3 id="aportes-reunion-title" className="sb-h3">Aportes de la reunión</h3>
          <div role="log" aria-label="Aportes compartidos" aria-live="polite" className="sb-chat-list max-h-96">
            {aportes.length ? aportes.map(aporte => <article key={aporte.id} className="sb-msg"><div className="sb-msg-body"><div className="sb-msg-head"><strong>{aporte.user_id === (yo.user_id || '') ? 'Tú' : aporte.nombre}</strong><time>{fecha(aporte.momento)}</time></div><p className="whitespace-pre-wrap">{aporte.texto}</p></div></article>) : <p className="sb-note p-4">No hay aportes todavía. Cuando la reunión esté en curso, cada participante puede dejar sus puntos aquí.</p>}
          </div>
          {reunion.estado === 'en_curso' && <form className="grid gap-2" onSubmit={e => { e.preventDefault(); if (texto.trim() && !mutation.isPending) pedir('aportar'); }}>
            <label className="sb-field" htmlFor="meeting-aporte">Tu aporte · máximo 1.200 caracteres<textarea id="meeting-aporte" className="sb-input min-h-24" maxLength={1200} value={texto} onChange={e => setTexto(e.target.value)} disabled={mutation.isPending} /></label>
            <button type="submit" className="sb-primary justify-self-start" disabled={!texto.trim() || mutation.isPending}>{mutation.isPending && mutation.variables?.tipo === 'aportar' ? <Loader2 className="animate-spin" /> : <Send />}Compartir aporte</button>
          </form>}
        </section>
      </div>

      <aside className="grid content-start gap-4">
        <section className="sb-room-box grid gap-2"><h3 className="sb-h3"><Users className="mr-2 inline h-4 w-4" />Participantes</h3><ul className="sb-list">{participantes.map(p => <li key={p.id} className="flex flex-wrap items-center justify-between gap-2"><span>{p.nombre}{p.rol === 'organizador' && <small> · Organiza</small>}</span>{reunion.estado === 'cerrada' && !hayActa && <small>{p.acepto_acta ? 'Aceptó procesar acta' : 'Pendiente de aceptación'}</small>}</li>)}</ul></section>
        {!yo.organizador && !hayActa && <button type="button" className="sb-small-btn justify-self-start" disabled={mutation.isPending || reunion.estado === 'procesando_acta'} onClick={() => window.confirm('¿Salir de esta reunión? Tus aportes escritos se quitarán del espacio antes de procesar el acta.') && pedir('salir')}>Salir de esta reunión</button>}
        {yo.organizador && <section className="sb-room-box grid gap-2"><h3 className="sb-h3">Control de la reunión</h3>{reunion.estado === 'programada' && <button type="button" className="sb-primary justify-self-start" onClick={() => pedir('iniciar')} disabled={mutation.isPending}>{mutation.isPending && mutation.variables?.tipo === 'iniciar' ? <Loader2 className="animate-spin" /> : <Check />}Iniciar reunión</button>}{reunion.estado === 'en_curso' && <button type="button" className="sb-primary justify-self-start" onClick={() => pedir('cerrar')} disabled={mutation.isPending}>{mutation.isPending && mutation.variables?.tipo === 'cerrar' ? <Loader2 className="animate-spin" /> : <Check />}Cerrar reunión</button>}<p className="sb-note">Al cerrar, se detienen los aportes y cada persona puede decidir por separado si autoriza el procesamiento del acta.</p></section>}
      </aside>
    </div>

    {reunion.estado === 'cerrada' && !hayActa && <section className="sb-room-box grid gap-3" aria-labelledby="meeting-consent-title">
      <h3 id="meeting-consent-title" className="sb-h3"><ShieldCheck className="mr-2 inline h-4 w-4" />Consentimiento individual para el acta</h3>
      <p className="sb-note">Se requiere la aceptación de todas las personas activas antes de enviar los aportes a la IA de Base44. No se envían audio ni transcripciones.</p>
      {!yo.acepto_acta
        ? <><label className="flex items-start gap-2 text-xs leading-relaxed"><input type="checkbox" checked={consentimiento} onChange={e => setConsentimiento(e.target.checked)} /><span>{TEXTO_CONSENTIMIENTO_ACTA_STUDIO}</span></label><button type="button" className="sb-primary justify-self-start" disabled={!consentimiento || mutation.isPending} onClick={() => pedir('consentir')}>{mutation.isPending && mutation.variables?.tipo === 'consentir' ? <Loader2 className="animate-spin" /> : <ShieldCheck />}Autorizar procesamiento del acta</button></>
        : <div className="grid justify-items-start gap-2"><p className="sb-chip"><Check className="h-4 w-4" />Aceptaste el procesamiento del acta</p><button type="button" className="sb-small-btn" disabled={mutation.isPending} onClick={() => pedir('retirar')}>Retirar consentimiento antes de generar</button></div>}
      {yo.organizador && <button type="button" className="sb-primary justify-self-start" disabled={!puedeGenerar || mutation.isPending} onClick={() => pedir('generar')}>{mutation.isPending && mutation.variables?.tipo === 'generar' ? <Loader2 className="animate-spin" /> : <FileText />}Generar acta ejecutiva</button>}
    </section>}

    {hayActa && <section className="sb-room-box grid gap-3" aria-labelledby="meeting-acta-title">
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 id="meeting-acta-title" className="sb-h3">Acta ejecutiva · {fecha(reunion.acta_generada_en)}</h3><button type="button" className="sb-btn" onClick={() => descargarTexto(`${reunion.acta_markdown}${reunion.tareas.length ? `\n\n## Tareas\n\n${reunion.tareas.map(t => `- ${t.descripcion}${t.responsable ? ` · ${t.responsable}` : ''}${t.fecha ? ` · ${t.fecha}` : ''}`).join('\n')}` : ''}`, `acta-meeting-studio-${reunion.acta_generada_en.slice(0, 10)}.md`)}><Download />Descargar acta</button></div>
      <Md>{reunion.acta_markdown}</Md>
      {reunion.tareas.length > 0 && <section className="grid gap-2" aria-label="Tareas acordadas"><h4 className="text-sm font-semibold">Tareas acordadas</h4><ul className="sb-list">{reunion.tareas.map((t, i) => <li key={`${i}-${t.descripcion}`}><strong>{t.descripcion}</strong><p className="sb-note mt-1">{t.responsable || 'Responsable por definir'} · {t.fecha || 'Fecha por definir'}</p></li>)}</ul></section>}
    </section>}
    {mutation.error && <p className="text-sm text-destructive" role="alert">{mutation.error.message || 'No se pudo guardar el cambio.'}</p>}
  </section>;
}
