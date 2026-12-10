import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { CalendarClock, CircleCheck, Clipboard, Loader2, Plus, Users } from 'lucide-react';
import {
  crearReunionStudio, listarReunionesStudio, unirseReunionStudio,
  VERSION_CONSENTIMIENTO_PARTICIPACION, TEXTO_CONSENTIMIENTO_PARTICIPACION,
} from '@/lib/reuniones-studio.functions';
import MeetingWorkspace from '@/components/silicon/meeting/MeetingWorkspace';

const fecha = value => value ? new Date(value).toLocaleString('es-CL', { timeZone: 'America/Santiago', dateStyle: 'medium', timeStyle: 'short' }) : 'Sin horario programado';
const estado = value => ({ programada: 'Programada', en_curso: 'En curso', cerrada: 'Cerrada' }[value] || value);

export default function MeetingStudioCollab({ initialReuniones = [] }) {
  const [activo, setActivo] = useState(null);
  const [titulo, setTitulo] = useState('');
  const [objetivo, setObjetivo] = useState('');
  const [agenda, setAgenda] = useState('');
  const [inicio, setInicio] = useState('');
  const [codigo, setCodigo] = useState('');
  const [aceptoCrear, setAceptoCrear] = useState(false);
  const [aceptoUnir, setAceptoUnir] = useState(false);
  const queryClient = useQueryClient();
  const listar = useServerFn(listarReunionesStudio);
  const crear = useServerFn(crearReunionStudio);
  const unirse = useServerFn(unirseReunionStudio);
  const lista = useQuery({ queryKey: ['meeting-studio-list'], queryFn: () => listar(), initialData: initialReuniones, refetchInterval: 15000 });
  const invalidar = () => queryClient.invalidateQueries({ queryKey: ['meeting-studio-list'] });
  const crearMutation = useMutation({
    mutationFn: () => crear({ data: {
      titulo,
      objetivo,
      agenda,
      ...(inicio ? { inicio_programado: new Date(inicio).toISOString() } : {}),
      aceptado: true,
      version: VERSION_CONSENTIMIENTO_PARTICIPACION,
    } }),
    onSuccess: result => { setActivo(result.id); setTitulo(''); setObjetivo(''); setAgenda(''); setInicio(''); setAceptoCrear(false); invalidar(); },
  });
  const unirseMutation = useMutation({
    mutationFn: () => unirse({ data: { codigo: codigo.trim(), aceptado: true, version: VERSION_CONSENTIMIENTO_PARTICIPACION } }),
    onSuccess: result => { setCodigo(''); setAceptoUnir(false); setActivo(result.id); invalidar(); },
  });

  if (activo) return <MeetingWorkspace id={activo} onVolver={() => { setActivo(null); invalidar(); }} />;
  const enviando = crearMutation.isPending || unirseMutation.isPending;
  return <section className="sb-surface grid gap-5 p-4 md:p-5" aria-labelledby="meeting-studio-colab-title">
    <header className="grid gap-2"><p className="sb-eyebrow">Meeting Studio · multiusuario</p><h2 id="meeting-studio-colab-title" className="sb-h2">Espacios ejecutivos</h2><p className="sb-note">Crea una reunión y comparte su código con las personas asistentes. La agenda y los aportes quedan visibles solo para participantes. Esta sala de trabajo no tiene micrófono, grabación ni llamada de voz.</p></header>
    <div className="grid gap-4 lg:grid-cols-2">
      <form className="sb-room-box grid content-start gap-3" onSubmit={e => { e.preventDefault(); if (aceptoCrear && titulo.trim()) crearMutation.mutate(); }}>
        <h3 className="sb-h3"><Plus className="mr-2 inline h-4 w-4" />Crear espacio privado</h3>
        <label className="sb-field" htmlFor="meeting-titulo">Nombre de la reunión<input id="meeting-titulo" className="sb-input" value={titulo} onChange={e => setTitulo(e.target.value)} maxLength={120} required /></label>
        <label className="sb-field" htmlFor="meeting-objetivo">Objetivo <span className="text-muted-foreground">· opcional</span><input id="meeting-objetivo" className="sb-input" value={objetivo} onChange={e => setObjetivo(e.target.value)} maxLength={500} /></label>
        <label className="sb-field" htmlFor="meeting-agenda">Agenda <span className="text-muted-foreground">· opcional</span><textarea id="meeting-agenda" className="sb-input min-h-24" value={agenda} onChange={e => setAgenda(e.target.value)} maxLength={3000} /></label>
        <label className="sb-field" htmlFor="meeting-inicio"><CalendarClock className="mr-1 inline h-4 w-4" />Fecha y hora <span className="text-muted-foreground">· opcional</span><input id="meeting-inicio" type="datetime-local" className="sb-input" value={inicio} onChange={e => setInicio(e.target.value)} /></label>
        <label className="flex items-start gap-2 text-xs leading-relaxed"><input type="checkbox" checked={aceptoCrear} onChange={e => setAceptoCrear(e.target.checked)} /><span>{TEXTO_CONSENTIMIENTO_PARTICIPACION}</span></label>
        <button type="submit" className="sb-primary justify-self-start" disabled={!aceptoCrear || !titulo.trim() || enviando}>{enviando ? <Loader2 className="animate-spin" /> : <Plus />}Crear reunión</button>
        {crearMutation.error && <p className="text-sm text-destructive" role="alert">{crearMutation.error.message || 'No se pudo crear la reunión.'}</p>}
      </form>
      <form className="sb-room-box grid content-start gap-3" onSubmit={e => { e.preventDefault(); if (aceptoUnir && codigo.trim()) unirseMutation.mutate(); }}>
        <h3 className="sb-h3"><Users className="mr-2 inline h-4 w-4" />Unirse con un código</h3>
        <p className="sb-note">Pide el código de invitación a quien organiza. Necesitas iniciar sesión y aceptar las reglas de participación antes de entrar.</p>
        <label className="sb-field" htmlFor="meeting-codigo">Código de invitación<input id="meeting-codigo" className="sb-input font-mono uppercase" autoCapitalize="characters" autoComplete="off" value={codigo} onChange={e => setCodigo(e.target.value.toUpperCase().slice(0, 12))} maxLength={12} required /></label>
        <label className="flex items-start gap-2 text-xs leading-relaxed"><input type="checkbox" checked={aceptoUnir} onChange={e => setAceptoUnir(e.target.checked)} /><span>{TEXTO_CONSENTIMIENTO_PARTICIPACION}</span></label>
        <button type="submit" className="sb-primary justify-self-start" disabled={!aceptoUnir || codigo.trim().length !== 12 || enviando}>{unirseMutation.isPending ? <Loader2 className="animate-spin" /> : <Users />}Entrar a la reunión</button>
        {unirseMutation.error && <p className="text-sm text-destructive" role="alert">{unirseMutation.error.message || 'No se pudo aceptar el código.'}</p>}
      </form>
    </div>
    <div className="grid gap-3" aria-labelledby="meeting-list-title">
      <h3 id="meeting-list-title" className="sb-h3">Mis reuniones · {lista.data?.length || 0}</h3>
      {lista.isError && <p className="text-sm text-destructive" role="alert">No se pudo actualizar la lista de reuniones.</p>}
      {lista.isPending && <p className="sb-note" role="status">Cargando reuniones…</p>}
      {!lista.isPending && !lista.data?.length && <p className="sb-note">Todavía no tienes espacios privados compartidos.</p>}
      {lista.data?.map(reunion => <button key={reunion.id} type="button" className="sb-list-item flex flex-wrap items-center justify-between gap-3 text-left" onClick={() => setActivo(reunion.id)}>
        <span className="grid gap-1"><strong>{reunion.titulo}</strong><small>{fecha(reunion.inicio_programado || reunion.momento)} · {reunion.organizador ? 'Organizas' : 'Participas'}{reunion.acta_lista ? ' · Acta lista' : ''}</small></span>
        <span className="sb-chip"><CircleCheck className="h-4 w-4" />{estado(reunion.estado)}</span>
      </button>)}
    </div>
  </section>;
}
