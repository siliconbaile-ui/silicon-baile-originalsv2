import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { BookHeart, Loader2, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import {
  borrarRecuerdoLya, consentirMemoriaLya, estadoMemoriaLya,
  guardarMemoriaLya, revocarMemoriaLya, reintentarBorradoMemoriaLya,
} from '@/lib/memoria-lya.functions';
import { TEXTO_CONSENTIMIENTO_MEMORIA, VERSION_CONSENTIMIENTO_MEMORIA } from '@/lib/memoria-lya-consentimiento';

const nombreCategoria = { preferencia: 'Preferencia', relacion: 'Relación', acuerdo: 'Acuerdo', objetivo: 'Objetivo' };
const fecha = value => value ? new Date(value).toLocaleDateString('es-CL', { timeZone: 'America/Santiago', dateStyle: 'medium' }) : '';

export default function AgentMemoryPanel() {
  const { user } = useAuth();
  const [consentimiento, setConsentimiento] = useState(false);
  const [categoria, setCategoria] = useState('preferencia');
  const [texto, setTexto] = useState('');
  const [borradoPendienteLocal, setBorradoPendienteLocal] = useState(false);
  const queryClient = useQueryClient();
  const leer = useServerFn(estadoMemoriaLya);
  const consentir = useServerFn(consentirMemoriaLya);
  const revocar = useServerFn(revocarMemoriaLya);
  const guardar = useServerFn(guardarMemoriaLya);
  const borrar = useServerFn(borrarRecuerdoLya);
  const reintentar = useServerFn(reintentarBorradoMemoriaLya);
  const queryKey = ['memoria-lya', user?.id];
  const query = useQuery({ queryKey, queryFn: () => leer(), enabled: !!user });
  const mutation = useMutation({
    mutationFn: ({ tipo, id }) => {
      if (tipo === 'activar') return consentir({ data: { aceptado: true, version: VERSION_CONSENTIMIENTO_MEMORIA } });
      if (tipo === 'revocar') return revocar();
      if (tipo === 'guardar') return guardar({ data: { categoria, texto } });
      if (tipo === 'borrar') return borrar({ data: { id } });
      return reintentar();
    },
    onSuccess: async (result, variables) => {
      if (variables.tipo === 'guardar') setTexto('');
      if (variables.tipo === 'activar') setConsentimiento(false);
      if (variables.tipo === 'revocar' || variables.tipo === 'reintentar') setBorradoPendienteLocal(!result.borrada);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['memoria-lya', user?.id] }),
        queryClient.invalidateQueries({ queryKey: ['memoria-lya-call', user?.id] }),
      ]);
    },
  });

  if (!user) return <p className="sb-note">Inicia sesión para administrar tu memoria personal de Lya.</p>;
  if (query.isPending) return <p className="sb-note" role="status">Revisando tu configuración privada de memoria…</p>;
  if (query.isError) return <p className="text-sm text-destructive" role="alert">No pudimos consultar tu memoria personal.</p>;
  const data = query.data;
  return <section className="sb-room-box grid gap-3" aria-labelledby="memoria-lya-title">
    <header className="grid gap-2"><h3 id="memoria-lya-title" className="sb-h3"><BookHeart className="mr-2 inline h-4 w-4" />Memoria personal de Lya · Neo4j</h3><p className="sb-note">Tú escribes cada recuerdo. No se extraen datos de llamadas, transcripciones ni actas. Los recuerdos privados solo se comparten con Lya si activas la opción para una llamada concreta.</p></header>
    {!data.configurada && <p className="text-sm text-destructive" role="status">La conexión con Neo4j no está disponible. No guardaremos recuerdos hasta que se configure.</p>}
    {data.limpiezaPendiente && <div className="grid gap-2"><p className="sb-note" role="status">El permiso ya está revocado. La conexión no confirmó todavía el borrado completo del grafo.</p><button type="button" className="sb-small-btn justify-self-start" disabled={mutation.isPending} onClick={() => mutation.mutate({ tipo: 'reintentar' })}>{mutation.isPending && mutation.variables?.tipo === 'reintentar' ? <Loader2 className="animate-spin" /> : <Trash2 />}Reintentar borrado de Neo4j</button></div>}
    {borradoPendienteLocal && !data.limpiezaPendiente && <p className="sb-note" role="status">La solicitud de borrado quedó pendiente. Vuelve a intentarlo cuando la conexión con Neo4j esté disponible.</p>}
    {data.permitida && data.grafoDisponible === false && <p className="sb-note" role="status">Neo4j no respondió. La memoria no se enviará a Lya hasta que vuelva a estar disponible.</p>}
    {!data.permitida && data.configurada && !data.limpiezaPendiente && <>
      <label className="flex items-start gap-2 text-xs leading-relaxed"><input type="checkbox" checked={consentimiento} onChange={e => setConsentimiento(e.target.checked)} /><span>{TEXTO_CONSENTIMIENTO_MEMORIA}</span></label>
      <button type="button" className="sb-primary justify-self-start" disabled={!consentimiento || mutation.isPending} onClick={() => mutation.mutate({ tipo: 'activar' })}>{mutation.isPending && mutation.variables?.tipo === 'activar' ? <Loader2 className="animate-spin" /> : <ShieldCheck />}Activar memoria personal</button>
    </>}
    {data.permitida && <p className="sb-chip justify-self-start" role="status"><ShieldCheck className="h-4 w-4" />Memoria activada · {data.grafoDisponible ? `${data.recuerdos.length} de hasta 40 recuerdos` : 'sin lectura mientras Neo4j no responde'}</p>}
    {data.permitida && data.grafoDisponible && <>
      <form className="grid gap-2" onSubmit={e => { e.preventDefault(); if (texto.trim() && !mutation.isPending) mutation.mutate({ tipo: 'guardar' }); }}>
        <label className="sb-field" htmlFor="memoria-categoria">Tipo de recuerdo<select id="memoria-categoria" className="sb-input" value={categoria} onChange={e => setCategoria(e.target.value)}><option value="preferencia">Preferencia</option><option value="relacion">Relación</option><option value="acuerdo">Acuerdo</option><option value="objetivo">Objetivo</option></select></label>
        <label className="sb-field" htmlFor="memoria-texto">Escribe un recuerdo para Lya · máximo 500 caracteres<textarea id="memoria-texto" className="sb-input min-h-20" maxLength={500} value={texto} onChange={e => setTexto(e.target.value)} /></label>
        <button type="submit" className="sb-primary justify-self-start" disabled={texto.trim().length < 8 || mutation.isPending || data.recuerdos.length >= 40}>{mutation.isPending && mutation.variables?.tipo === 'guardar' ? <Loader2 className="animate-spin" /> : <Plus />}Guardar recuerdo en Neo4j</button>
      </form>
      <ul className="sb-list" aria-label="Recuerdos privados"><li className="sr-only">Tus recuerdos personales, visibles solo para ti</li>{data.recuerdos.map(recuerdo => <li key={recuerdo.id} className="flex flex-wrap items-start justify-between gap-2"><span className="grid gap-1"><strong className="text-xs">{nombreCategoria[recuerdo.categoria] || 'Recuerdo'}{recuerdo.momento ? ` · ${fecha(recuerdo.momento)}` : ''}</strong><span>{recuerdo.texto}</span></span><button type="button" className="sb-small-btn" aria-label={`Borrar recuerdo: ${recuerdo.texto.slice(0, 40)}`} disabled={mutation.isPending} onClick={() => window.confirm('¿Borrar este recuerdo de Neo4j?') && mutation.mutate({ tipo: 'borrar', id: recuerdo.id })}>{mutation.isPending && mutation.variables?.tipo === 'borrar' && mutation.variables?.id === recuerdo.id ? <Loader2 className="animate-spin" /> : <Trash2 />}Borrar</button></li>)}</ul>
    </>}
    {data.permitida && <button type="button" className="sb-small-btn justify-self-start" disabled={mutation.isPending} onClick={() => window.confirm('¿Revocar el permiso y borrar todos tus recuerdos personales de Neo4j? Esta acción no se puede deshacer.') && mutation.mutate({ tipo: 'revocar' })}>{mutation.isPending && mutation.variables?.tipo === 'revocar' ? <Loader2 className="animate-spin" /> : <Trash2 />}Revocar y borrar todos los recuerdos</button>}
    {mutation.error && <p className="text-sm text-destructive" role="alert">{mutation.error.message || 'No se pudo guardar el cambio de memoria.'}</p>}
  </section>;
}
