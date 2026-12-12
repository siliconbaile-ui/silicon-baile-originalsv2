import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { ArrowRight, Search } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import LyaResearchForm from '@/components/silicon/agent/LyaResearchForm';
import LyaResearchResult, { estadoInvestigacion } from '@/components/silicon/agent/LyaResearchResult';
import { estadoMemoriaParaLlamada } from '@/lib/memoria-lya.functions';
import {
  actualizarInvestigacionLya, guardarAprendizajeInvestigacionLya, iniciarInvestigacionLya, listarInvestigacionesLya,
} from '@/lib/lya-investigacion.functions';

const activa = estado => estado === 'iniciando' || estado === 'en_curso';
const fecha = new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium', timeZone: 'America/Santiago' });
const fechaValida = valor => valor && Number.isFinite(Date.parse(valor)) ? fecha.format(new Date(valor)) : '';

export default function LyaResearchDialog({ usuarioId, alPodcast }) {
  const [abierto, setAbierto] = useState(false);
  const [seleccion, setSeleccion] = useState(null);
  const titulo = useRef(null);
  const listar = useServerFn(listarInvestigacionesLya);
  const crear = useServerFn(iniciarInvestigacionLya);
  const consultar = useServerFn(actualizarInvestigacionLya);
  const conservar = useServerFn(guardarAprendizajeInvestigacionLya);
  const leerMemoria = useServerFn(estadoMemoriaParaLlamada);
  const cache = useQueryClient();
  const listaKey = ['lya-investigaciones', usuarioId];
  const lista = useQuery({ queryKey: listaKey, queryFn: ({ signal }) => listar({ signal }), enabled: abierto, retry: false });
  const investigaciones = lista.data?.investigaciones || [];
  const actual = investigaciones.find(item => item.id === seleccion);
  const actualizarLista = investigacion => cache.setQueryData(listaKey, previa => {
    const existe = previa?.investigaciones?.some(item => item.id === investigacion.id);
    const actualizadas = existe ? previa.investigaciones.map(item => item.id === investigacion.id ? investigacion : item)
      : [investigacion, ...(previa?.investigaciones || [])];
    return { ...previa, investigaciones: actualizadas.slice(0, 12) };
  });
  const iniciar = useMutation({
    mutationFn: data => crear({ data }),
    onSuccess: async ({ investigacion }) => {
      await cache.cancelQueries({ queryKey: listaKey });
      actualizarLista(investigacion);
      setSeleccion(investigacion.id);
    },
  });
  const guardar = useMutation({
    mutationFn: data => conservar({ data }),
    onSuccess: async ({ investigacion }) => {
      actualizarLista(investigacion);
      await Promise.all([
        cache.invalidateQueries({ queryKey: ['memoria-lya', usuarioId] }),
        cache.invalidateQueries({ queryKey: ['memoria-lya-call', usuarioId] }),
      ]);
    },
  });
  const seguimiento = useQuery({
    queryKey: ['lya-investigacion-estado', usuarioId, seleccion],
    queryFn: async ({ signal }) => {
      const { investigacion } = await consultar({ data: { id: seleccion }, signal });
      actualizarLista(investigacion);
      return investigacion.estado;
    },
    enabled: abierto && activa(actual?.estado),
    refetchInterval: query => activa(query.state.data ?? actual?.estado) ? 15_000 : false,
    refetchOnWindowFocus: false,
    retry: false,
  });
  const memoria = useQuery({
    queryKey: ['memoria-lya-call', usuarioId], queryFn: ({ signal }) => leerMemoria({ signal }),
    enabled: abierto && actual?.estado === 'completada' && !actual.guardada, retry: false,
  });
  function abrir(cambio) {
    setAbierto(cambio);
    if (cambio && actual && !activa(actual.estado)) setSeleccion(null);
  }
  useEffect(() => {
    if (abierto) titulo.current?.focus();
  }, [abierto, actual?.id]);

  return <Dialog open={abierto} onOpenChange={abrir}>
    <DialogTrigger asChild>
      <button type="button" className="sb-btn"><Search aria-hidden="true" />Investigar con Lya</button>
    </DialogTrigger>
    <DialogContent className="sb-dialog !grid-rows-[auto_minmax(0,1fr)] !overflow-hidden sm:max-w-xl">
      <DialogHeader className="pr-4">
        <DialogTitle ref={titulo} tabIndex={-1}>{actual ? 'Resultado de investigación' : 'Investigar con Lya'}</DialogTitle>
        <DialogDescription>Consulta fuentes públicas y revisa los pasajes disponibles en tu historial privado.</DialogDescription>
      </DialogHeader>
      <div className="grid min-h-0 gap-4 overflow-y-auto overscroll-contain pr-1">
        {actual && iniciar.data?.investigacion?.id === actual.id && iniciar.data.revisarLimpieza &&
          <p role="alert" className="sb-note">No se pudo confirmar la eliminación de la copia pública temporal en ElevenLabs. Avisa a administración.</p>}
        {alPodcast && actual?.estado === 'completada' && actual.fuentes?.some(f => f.extracto) &&
          <button type="button" className="sb-primary" onClick={() => { abrir(false); alPodcast({ investigacion: actual }); }}>Crear podcast con esta investigación</button>}
        {actual ? <LyaResearchResult investigacion={actual} {...{ seguimiento, memoria, guardar }}
          volver={() => setSeleccion(null)} cerrar={() => abrir(false)} /> : <>
          <LyaResearchForm iniciar={iniciar} />
          <section className="grid gap-2 border-t pt-3" aria-label="Historial de investigaciones">
            <h3 className="sb-room-kicker">Mis investigaciones</h3>
            <p className="sb-note">El historial es privado. Solo entra en la memoria de Lya lo que decidas guardar como aprendizaje.</p>
            {lista.isPending && <p role="status" className="sb-note">Cargando historial…</p>}
            {lista.isError && <div className="grid gap-2">
              <p role="alert" className="text-sm text-destructive">No pudimos cargar tu historial.</p>
              <button type="button" className="sb-small-btn justify-self-start" onClick={() => lista.refetch()}>Reintentar</button>
            </div>}
            {lista.isSuccess && investigaciones.length === 0 && <p className="sb-note">Todavía no tienes investigaciones.</p>}
            {investigaciones.length > 0 && <ul className="sb-choice-list">
              {investigaciones.map(item => <li key={item.id}>
                <button type="button" className="w-full" onClick={() => setSeleccion(item.id)}>
                  <span className="min-w-0"><span className="line-clamp-2 text-sm [overflow-wrap:anywhere]">{item.consulta}</span>
                    <small className="sb-note">{[estadoInvestigacion(item.estado), fechaValida(item.creada_en)].filter(Boolean).join(' · ')}</small>
                  </span><ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
                </button>
              </li>)}
            </ul>}
          </section>
        </>}
      </div>
    </DialogContent>
  </Dialog>;
}
