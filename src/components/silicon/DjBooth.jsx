import { useEffect, useRef, useState } from 'react';
import ColaDj from './ColaDj';
import { bancoDj, escucharBanco } from '@/lib/banco-dj.functions';
import { colaDeRelevo, unirPistas } from '@/lib/dj-auto';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { AudioLines, Disc3, Loader2, Pause, Play, Radio, RotateCcw, Square } from 'lucide-react';
import { useRouter } from '@tanstack/react-router';
import { useAuth } from '@/lib/AuthContext';
import { useAudio } from '@/lib/audio-engine';
import { agregarSetDjAParrilla } from '@/lib/radio-dj.functions';

const tiempo = segundos => {
  const n = Number.isFinite(segundos) ? Math.max(0, Math.floor(segundos)) : 0;
  return `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
};

function Deck({ lado, pista, pistas, estado, tiempoActual, duracion, onElegir, onArchivo, onPlay, onPausa, onDetener, onSeek }) {
  const tocando = estado === 'reproduciendo';
  const id = `dj-pista-${lado}`;
  const seekId = `dj-seek-${lado}`;
  return <article className="sb-surface sb-dj-deck grid gap-4 p-4" data-deck={lado} aria-label={`Tornamesa ${lado}`}>
    <div className="flex items-center justify-between gap-3">
      <h3 className="sb-h3">Tornamesa {lado}</h3>
      <span className="sb-chip" role="status">{estado === 'error' ? 'Audio no disponible' : tocando ? 'Reproduciendo local' : estado === 'pausado' ? 'En pausa' : 'Lista'}</span>
    </div>
    <div className="sb-dj-deck-body flex flex-col items-center gap-4 sm:flex-row">
      <div className={`sb-dj-vinilo relative grid aspect-square w-36 shrink-0 place-items-center rounded-full border border-white/10 shadow-xl ${tocando ? 'animate-spin' : ''}`} style={{ background: 'repeating-radial-gradient(circle, #171717 0 4px, #262626 5px 6px)', animationDuration: '3s' }} aria-hidden="true">
        <div className="grid h-14 w-14 place-items-center rounded-full border border-orange-200/30 bg-orange-500 text-[10px] font-bold tracking-[0.18em] text-zinc-950">SB</div>
        <Disc3 className="absolute right-2 top-2 h-4 w-4 text-white/50" />
      </div>
      <div className="grid min-w-0 flex-1 gap-3">
        <div className="grid gap-1">
          <label className="sb-eyebrow" htmlFor={id}>Seleccionar pista</label>
          <select id={id} className="sb-input w-full" value={pista?.local ? '' : pista?.id || ''} onChange={e => onElegir(e.target.value)} disabled={!pistas.length}>
            {(!pistas.length || !pista || pista.local) && <option value="" disabled>{pistas.length ? 'Selecciona del catálogo' : 'Catálogo vacío'}</option>}
            {pistas.map(item => <option key={item.id} value={item.id}>{item.titulo}{item.autoria ? ` · ${item.autoria}` : ''}</option>)}
          </select>
          {onArchivo && <label className="sb-dj-archivo">Abrir audio en {lado}
            <input type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac,.aac" onChange={e => {
              const archivo = e.target.files?.[0];
              e.target.value = '';
              if (archivo) onArchivo(archivo);
            }} />
          </label>}
          <p className="sb-note truncate" title={pista?.titulo}>{pista?.titulo || 'Elige una pista para escuchar'}</p>
        </div>
        <div className="grid gap-1">
          <label className="sr-only" htmlFor={seekId}>Posición de reproducción de la tornamesa {lado}</label>
          <input id={seekId} type="range" min="0" max={Math.max(duracion, 0)} step="0.1" value={Math.min(tiempoActual, duracion || 0)} onChange={e => onSeek(Number(e.target.value))} disabled={!duracion} className="w-full accent-orange-500" />
          <div className="flex justify-between text-xs text-muted-foreground"><time>{tiempo(tiempoActual)}</time><time>{tiempo(duracion)}</time></div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="sb-primary" onClick={tocando ? onPausa : onPlay} disabled={!pista} aria-label={`${tocando ? 'Pausar' : 'Reproducir'} tornamesa ${lado}`}>
            {tocando ? <Pause /> : <Play />}{tocando ? 'Pausar' : 'Reproducir'}
          </button>
          <button type="button" className="sb-btn" onClick={onDetener} disabled={!pista} aria-label={`Detener tornamesa ${lado}`}><Square />Detener</button>
        </div>
      </div>
    </div>
  </article>;
}

export default function DjBooth({ catalogo = [], programaActual = null, local = false, bailar, alMezclarAMano }) {
  const { user } = useAuth();
  const { refrescarEstacion, pausar: pausarRadio, mezclar, dj, seleccionDj, volumen } = useAudio();
  const [modo,cambiar]=useState(local?'auto':'manual');
  const [editarSeleccion,mostrarSeleccion]=useState(false);
  const banco=useQuery({queryKey:['dj-privado',user?.id],queryFn:()=>bancoDj(),enabled:user?.role==='admin' && (local||modo==='auto'),retry:false,gcTime:0});
  const opciones=local?unirPistas(catalogo,banco.data||[]):catalogo;
  function entregar(lista,indice=0,desde=0,salir=false){
    pausar('a');pausar('b');
    mezclar(lista,indice,desde);
    if(salir)bailar?.();
  }
  const router = useRouter();
  const agregarSet = useServerFn(agregarSetDjAParrilla);
  const audioA = useRef(null);
  const audioB = useRef(null);
  const mezclaRef = useRef(null);
  const audioContext = useRef(null);
  const archivos = useRef({});
  const [seleccion, setSeleccion] = useState({ a: '', b: '' });
  const [mezcla, setMezcla] = useState(0);
  const [deckActivo, setDeckActivo] = useState('A');
  const [decks, setDecks] = useState({
    a: { estado: 'lista', actual: 0, duracion: 0 },
    b: { estado: 'lista', actual: 0, duracion: 0 },
  });
  useEffect(()=>{
    if(modo!=='manual' || !alMezclarAMano)return;
    alMezclarAMano({
      fader:(mezcla+1)/2,
      plato:deckActivo.toLowerCase(),
      a:decks.a.estado==='reproduciendo',
      b:decks.b.estado==='reproduciendo',
    });
  },[modo,mezcla,deckActivo,alMezclarAMano,decks.a.estado,decks.b.estado]);
  useEffect(()=>()=>{
    if(modo==='manual')alMezclarAMano?.(null);
  },[modo,alMezclarAMano]);
  const publicacion = useMutation({
    mutationFn: () => agregarSet({ data: { programa_id: programaActual.id, archivos: [pistaA.id, pistaB.id] } }),
    onSuccess: async () => {
      await refrescarEstacion();
      await router.invalidate();
    },
  });
  useEffect(() => {
    if (!catalogo.length) return;
    setSeleccion(actual => {
      const existe = id => Object.values(archivos.current).some(archivo => archivo.id === id) || banco.data?.some(p=>p.id===id) || catalogo.some(pista => pista.id === id);
      const siguiente = {
        a: existe(actual.a) ? actual.a : catalogo[0]?.id || '',
        b: existe(actual.b) ? actual.b : catalogo[1]?.id || catalogo[0]?.id || '',
      };
      return siguiente.a === actual.a && siguiente.b === actual.b ? actual : siguiente;
    });
  }, [catalogo,banco.data]);

  useEffect(() => {
    const elementos = [audioA.current, audioB.current];
    return () => {
      elementos.forEach(audio => { audio?.pause(); audio?.removeAttribute('src'); audio?.load(); });
      for (const archivo of Object.values(archivos.current)) URL.revokeObjectURL(archivo.src);
      archivos.current = {};
      audioContext.current?.close().catch(() => {});
      audioContext.current = null;
      mezclaRef.current = null;
    };
  }, []);

  const pistaA = seleccion.a === 'archivo:a' ? archivos.current.a : opciones.find(pista => pista.id === seleccion.a);
  const pistaB = seleccion.b === 'archivo:b' ? archivos.current.b : opciones.find(pista => pista.id === seleccion.b);

  useEffect(() => {
    if(modo!=='manual')return;
    let cancelado=false;
    for (const lado of ['a', 'b']) {
      const audio = (lado === 'a' ? audioA : audioB).current;
      const pista = lado === 'a' ? pistaA : pistaB;
      if (!audio) continue;
      if(pista?.privada){
        audio.pause();audio.removeAttribute('src');audio.load();
        actualizar(lado,{estado:'cargando',actual:0,duracion:0});
        escucharBanco({data:{id:pista.id}}).then(url=>{
          if(!cancelado){audio.src=url;actualizar(lado,{estado:'lista'});}
        }).catch(()=>{if(!cancelado)actualizar(lado,{estado:'error'});});
        continue;
      }
      const src = pista?.local ? pista.src : pista ? `/api/audio/${encodeURIComponent(pista.id)}` : null;
      if (audio.getAttribute('src') === src) continue;
      audio.pause();
      if (src) audio.src = src;
      else audio.removeAttribute('src');
      audio.load();
      setDecks(actual => ({ ...actual, [lado]: { estado: 'lista', actual: 0, duracion: 0 } }));
    }
    return ()=>{cancelado=true;};
  }, [pistaA, pistaB,modo]);

  useEffect(() => {
    const posicion = (mezcla + 1) / 2;
    if (mezclaRef.current) {
      mezclaRef.current.gananciaA.gain.value = Math.cos(posicion * Math.PI / 2) * volumen;
      mezclaRef.current.gananciaB.gain.value = Math.sin(posicion * Math.PI / 2) * volumen;
    } else {
      if (audioA.current) audioA.current.volume = Math.cos(posicion * Math.PI / 2) * volumen;
      if (audioB.current) audioB.current.volume = Math.sin(posicion * Math.PI / 2) * volumen;
    }
  }, [mezcla, volumen]);

  function asegurarContexto() {
    if (audioContext.current || !audioA.current || !audioB.current) return audioContext.current;
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return null;
    try {
      const ctx = new Context();
      const nodoA = ctx.createMediaElementSource(audioA.current);
      const nodoB = ctx.createMediaElementSource(audioB.current);
      const gananciaA = ctx.createGain();
      const gananciaB = ctx.createGain();
      nodoA.connect(gananciaA).connect(ctx.destination);
      nodoB.connect(gananciaB).connect(ctx.destination);
      const posicion = (mezcla + 1) / 2;
      gananciaA.gain.value = Math.cos(posicion * Math.PI / 2) * volumen;
      gananciaB.gain.value = Math.sin(posicion * Math.PI / 2) * volumen;
      audioA.current.volume = 1;
      audioB.current.volume = 1;
      audioContext.current = ctx;
      mezclaRef.current = { gananciaA, gananciaB };
      return ctx;
    } catch {
      return null;
    }
  }

  async function reproducir(lado) {
    const audio = (lado === 'a' ? audioA : audioB).current;
    if (!audio?.src) return;
    try {
      await asegurarContexto()?.resume();
      pausarRadio();
      await audio.play();
    } catch {
      setDecks(actual => ({ ...actual, [lado]: { ...actual[lado], estado: 'error' } }));
    }
  }

  function pausar(lado) { (lado === 'a' ? audioA : audioB).current?.pause(); }
  function detener(lado) {
    const audio = (lado === 'a' ? audioA : audioB).current;
    if (!audio) return;
    audio.pause();
    audio.currentTime = 0;
    setDecks(actual => ({ ...actual, [lado]: { ...actual[lado], estado: 'lista', actual: 0 } }));
  }
  function elegir(lado, id) {
    setSeleccion(actual => ({ ...actual, [lado]: id }));
  }
  function elegirArchivo(lado, archivo) {
    const anterior = archivos.current[lado];
    const id = 'archivo:' + lado;
    archivos.current[lado] = { id, titulo: archivo.name, file: archivo, local: true, src: URL.createObjectURL(archivo) };
    if (anterior) URL.revokeObjectURL(anterior.src);
    elegir(lado, id);
  }
  function actualizar(lado, cambios) {
    setDecks(actual => ({ ...actual, [lado]: { ...actual[lado], ...cambios } }));
  }
  function terminarPista(lado) {
    const audio = (lado === 'a' ? audioA : audioB).current;
    if (audio) audio.currentTime = 0;
    actualizar(lado, { estado: 'lista', actual: 0 });
  }

  const porcentajeA = Math.round((1 - mezcla) * 50);
  const porcentajeB = 100 - porcentajeA;
  const admin = user?.role === 'admin';
  const puedePublicar = admin && programaActual?.id && pistaA?.id && pistaB?.id && pistaA.id !== pistaB.id;
  return <section id="cabina-dj" className={local ? 'sb-dj-local grid gap-3' : 'sb-surface grid scroll-mt-24 gap-5 p-4 md:p-6'} aria-labelledby="cabina-dj-titulo">
    <div className="sb-set-modos">
      <button aria-pressed={modo==='auto'} onClick={()=>{pausar('a');pausar('b');cambiar('auto');}}>DJ automático</button>
      <button aria-pressed={modo==='manual'} onClick={()=>cambiar('manual')}>Mezclar a mano</button>
    </div>
    {modo==='auto'?<ColaDj catalogo={catalogo} banco={banco} entregar={entregar} bailar={bailar}/>:<>
    <header className="grid gap-2 sm:grid-cols-[1fr_auto] sm:items-start">
      <div className="grid gap-2">
        <p className="sb-eyebrow flex items-center gap-2"><AudioLines className="h-4 w-4" />DJ Astroturista · Cabina A/B</p>
        <h2 id="cabina-dj-titulo" className="sb-h2">Prepara la mezcla</h2>
        <p className="sb-note max-w-3xl">{local ? 'Elige o abre un audio en A y otro en B. Reproduce las pistas y desliza el crossfader para pasar de una a otra.' : 'Preescucha y mezcla tus originales en este dispositivo.'}</p>
      </div>
      <span className="sb-chip justify-self-start">Vista previa local</span>
    </header>
    {!catalogo.length && !local
      ? <p className="rounded-lg border border-dashed border-border p-5 text-sm text-muted-foreground">Cuando haya originales autorizados en la biblioteca, aparecerán aquí para preparar la mezcla.</p>
      : <>
        <div className="sb-dj-deck-switch" role="group" aria-label="Tornamesa visible">
          {['A', 'B'].map(lado => <button key={lado} className="sb-small-btn" type="button"
            aria-pressed={deckActivo === lado} onClick={() => setDeckActivo(lado)}>Deck {lado}</button>)}
        </div>
        <div className="sb-dj-decks grid gap-4" data-activo={deckActivo}>
          <Deck lado="A" pista={pistaA} pistas={opciones} estado={decks.a.estado} tiempoActual={decks.a.actual} duracion={decks.a.duracion}
            onArchivo={local ? archivo => elegirArchivo('a', archivo) : undefined}
            onElegir={id => elegir('a', id)} onPlay={() => reproducir('a')} onPausa={() => pausar('a')} onDetener={() => detener('a')}
            onSeek={valor => { if (audioA.current) audioA.current.currentTime = valor; }} />
          <Deck lado="B" pista={pistaB} pistas={opciones} estado={decks.b.estado} tiempoActual={decks.b.actual} duracion={decks.b.duracion}
            onArchivo={local ? archivo => elegirArchivo('b', archivo) : undefined}
            onElegir={id => elegir('b', id)} onPlay={() => reproducir('b')} onPausa={() => pausar('b')} onDetener={() => detener('b')}
            onSeek={valor => { if (audioB.current) audioB.current.currentTime = valor; }} />
        </div>
        <div className="sb-dj-mix grid gap-3 rounded-xl border border-border bg-well p-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><div><label htmlFor="dj-crossfader" className="sb-h3 flex items-center gap-2"><RotateCcw className="h-4 w-4 text-primary" />Crossfader</label><p className="sb-note">Equilibra el volumen entre ambas pistas.</p></div><span className="sb-chip">A {porcentajeA}% · B {porcentajeB}%</span></div>
          <div className="grid gap-1"><input id="dj-crossfader" type="range" min="-1" max="1" step="0.01" value={mezcla} onChange={e => setMezcla(Number(e.target.value))} aria-valuetext={`Deck A ${porcentajeA} por ciento, Deck B ${porcentajeB} por ciento`} className="w-full accent-orange-500" /><div className="flex justify-between text-xs text-muted-foreground"><span>Deck A</span><span>Centro</span><span>Deck B</span></div></div>
        </div>
        {admin && !local && <div className="grid gap-2 rounded-xl border border-border p-4">
          <p className="sb-note">{programaActual ? `Bloque programado: ${programaActual.nombre}. El set se agregará al final de su secuencia para oyentes que inicien o reconecten la señal.` : 'No hay un bloque programado a esta hora. La parrilla no se puede modificar desde la cabina en este momento.'}</p>
          <button type="button" className="sb-primary justify-self-start" disabled={!puedePublicar || publicacion.isPending} onClick={() => {
            if (window.confirm(`¿Agregar Deck A y luego Deck B al final de la parrilla pública de «${programaActual.nombre}»?`)) publicacion.mutate();
          }}>{publicacion.isPending ? <Loader2 className="animate-spin" /> : <Radio />}Enviar secuencia A → B al playout propio</button>
          {publicacion.isSuccess && <p className="sb-chip justify-self-start" role="status">Secuencia agregada a «{publicacion.data.programa}». La emisión por oyente se actualizará al iniciar o reconectar.</p>}
          {publicacion.error && <p className="text-sm text-destructive" role="alert">{publicacion.error.message || 'No se pudo agregar el set a la parrilla.'}</p>}
        </div>}
      </>}
    {local && (pistaA||pistaB) && <button className="sbo-primary" onClick={()=>{
      const primeroB=pistaB && (!pistaA || (audioA.current.paused && !audioB.current.paused) || (!audioB.current.paused && mezcla>0));
      const pista=primeroB?pistaB:pistaA;
      const otra=primeroB?pistaA:pistaB;
      const cola=colaDeRelevo(pista,seleccionDj,otra);
      if(!cola.length)return;
      cambiar('auto');
      mostrarSeleccion(false);
      entregar(cola,0,(primeroB?audioB:audioA).current.currentTime,true);
    }}>Dejar los platos al DJ y bailar</button>}
    {local && <button type="button" className="sb-btn" aria-expanded={editarSeleccion} onClick={()=>mostrarSeleccion(!editarSeleccion)}>{editarSeleccion?'Ocultar selección':'Editar selección'}</button>}
    {local && editarSeleccion && <ColaDj catalogo={catalogo} banco={banco} soloSeleccion/>}
    {dj && <small>La preescucha manual pausa la sesión automática.</small>}
    </>}
    <audio crossOrigin="anonymous" ref={audioA} preload="none" hidden onLoadedMetadata={e => actualizar('a', { duracion: Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0 })} onTimeUpdate={e => actualizar('a', { actual: e.currentTarget.currentTime })} onPlay={() => actualizar('a', { estado: 'reproduciendo' })} onPause={e => actualizar('a', { estado: e.currentTarget.currentTime === 0 ? 'lista' : 'pausado' })} onEnded={() => terminarPista('a')} onError={() => actualizar('a', { estado: 'error' })} />
    <audio crossOrigin="anonymous" ref={audioB} preload="none" hidden onLoadedMetadata={e => actualizar('b', { duracion: Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0 })} onTimeUpdate={e => actualizar('b', { actual: e.currentTarget.currentTime })} onPlay={() => actualizar('b', { estado: 'reproduciendo' })} onPause={e => actualizar('b', { estado: e.currentTarget.currentTime === 0 ? 'lista' : 'pausado' })} onEnded={() => terminarPista('b')} onError={() => actualizar('b', { estado: 'error' })} />
  </section>;
}
