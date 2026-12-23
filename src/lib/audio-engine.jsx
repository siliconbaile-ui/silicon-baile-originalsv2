import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/AuthContext';
import { useSilicon } from '@/lib/silicon-session';
import { posicionGuardada, guardarPosicion } from '@/lib/posicion-vod';
import { offline } from '@/lib/silicon-data';
import { estacionPublicaQuery } from '@/lib/radio-publica-query';
import { obtenerAudioRevision, registrarReproduccion } from '@/lib/radio-archivos.functions';
import { prepararLocucion } from '@/lib/locutor.functions';
import { conectarAnalizador, segundosReproducidos } from '@/lib/audio-graph';
import { ahoraChile, programaEn } from '@/lib/radio-constantes';

import { crearDj } from './dj-auto';
import { escucharBanco } from './banco-dj.functions';

const Engine = createContext(null);
const ERRORES = { 2: 'Se cortó la red al cargar el audio.', 3: 'El navegador no pudo decodificar el archivo.', 4: 'La fuente no está disponible o su formato no es compatible.' };
export const pistaDeArchivo = a => ({
  id: a.id, kind: 'archivo', titulo: a.titulo, autoria: a.autoria || '',
  duracion: a.duracion ?? a.duracion_seg ?? 0, version: a.version || null,
  revision: a.revision === true, src: a.rutaAudio || `/api/audio/${a.id}`,
});
const pistaDeSenal = s => ({ id: 'senal', kind: 'senal', titulo: s.nombre, autoria: 'Señal común', duracion: 0, src: s.url });
// The browser player can queue the block scheduled for now first, then the rest of the authorized catalog.
export function colaEstacion({ programas = [], catalogo = [] } = {}) {
  const actual = programaEn(programas, ahoraChile().minuto);
  const bloque = actual?.archivos || [];
  const propias = bloque.map(id => catalogo.find(a => a.id === id)).filter(Boolean);
  const resto = catalogo.filter(a => !bloque.includes(a.id));
  return [...propias, ...resto].map(pistaDeArchivo);
}

// One persistent transport. The private mixer takes exclusive focus from the radio.
export default function AudioEngine({ children }) {
  const { data, open } = useSilicon();
  const { user } = useAuth();
  const motorDj=useRef(null);
  const platosDjHost=useRef(null);
  const [dj,verDj]=useState(null);
  const focoVoz=useRef(null);
  const [vozBloquea,indicarFocoVoz]=useState(false);
  const [seleccionDj,elegirDj]=useState([]);
  function pararDj(){
    motorDj.current?.destruir();
    motorDj.current=null;
    verDj(null);
  }
  useEffect(()=>{
    pararDj();
    elegirDj([]);
    return ()=>{motorDj.current?.destruir();motorDj.current=null;};
  },[user?.id,user?.role]);
  const el = useRef(null);
  const graph = useRef(null);
  const intentos = useRef(0);
  const salto = useRef(0);
  const verificados = useRef(new Set());
  const presentando = useRef(null);
  const ultimoGuardado = useRef(-1);
  const turno = useRef(0);
  const fuenteTurno = useRef(-1);
  const [locucion, setLocucion] = useState(null);
  const estacionConsultada = useQuery(estacionPublicaQuery);
  const estacion = {
    catalogo: [], senal: { disponible: false }, programas: [], ...estacionConsultada.data,
    lista: !estacionConsultada.isPending, fallo: estacionConsultada.isError,
  };
  const refrescarEstacion = () => estacionConsultada.refetch({ cancelRefetch: false });
  const [cola, setCola] = useState({ items: [], index: -1 });
  const [status, setStatus] = useState('idle');
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState('');
  const current = cola.items[cola.index] ?? null;

  useEffect(() => {
    motorDj.current?.volumen(data.volume/100);
    if (graph.current) graph.current.gain.gain.value = data.volume / 100;
    else if (el.current) el.current.volume = data.volume / 100;
  }, [data.volume]);
  // Local playback continuity: warm the next scheduled track in this browser's cache to avoid a fresh network load.
  useEffect(() => {
    const proxima = cola.lineal ? cola.items[cola.index + 1] : null;
    if (status !== 'playing' || !proxima?.src) return;
    const previo = new Audio();
    previo.preload = 'auto';
    previo.src = proxima.src;
    previo.load();
    return () => { previo.removeAttribute('src'); previo.load(); };
  }, [status, cola.index, cola.lineal, cola.items]);

  const fallo = err => {
    if (motorDj.current || err?.name === 'AbortError') return;
    setStatus('error');
    setError(err?.name === 'NotAllowedError' ? 'El navegador bloqueó el inicio. Pulsa play otra vez.' : 'No se pudo iniciar la reproducción.');
  };
  const sonar = src => {
    fuenteTurno.current=turno.current;
    el.current.src=src;
    if(focoVoz.current){el.current.pause();setStatus('paused');return;}
    el.current.play().catch(fallo);
  };
  const iniciar = async (items, index, desde = 0, lineal = false, conVoz = true) => {
    if(focoVoz.current)return;
    const pista = items[index];
    if (!pista) return;
    pararDj();
    graph.current ??= conectarAnalizador(el.current, data.volume / 100);
    graph.current?.ctx.resume();
    intentos.current = 0;
    salto.current = desde;
    ultimoGuardado.current = -1;
    presentando.current = null;
    const yo = ++turno.current;
    setCola({ items, index, lineal }); setError(''); setTime(desde); setDuration(pista.duracion); setStatus('loading'); setLocucion(null);
    if (pista.revision) {
      el.current.pause();
      try {
        const fuente = await obtenerAudioRevision({ data: { id: pista.id } });
        if (turno.current === yo) sonar(fuente.url);
      } catch (err) { if (turno.current === yo) fallo(err); }
      return;
    }
    // ElevenLabs voice-over: introduces the track from the current program in the grid, then hands over to it.
    if (conVoz && pista.kind === 'archivo' && !desde && estacion.locutor && data.locutor === true) {
      // The voice-over must never hold the music back: if it takes too long, the track starts and the voice stays cached.
      const loc = await Promise.race([
        prepararLocucion({ data: { archivo_id: pista.id } }).catch(() => null),
        new Promise(resolver => setTimeout(() => resolver(null), 1500)),
      ]);
      if (yo !== turno.current) return;
      if (loc) { presentando.current = pista; setLocucion(loc.texto); return sonar(`/api/locucion/${loc.id}`); }
    }
    sonar(pista.src);
  };
  const entregar = () => { const p = presentando.current; presentando.current = null; setLocucion(null); setTime(0); setDuration(p.duracion); sonar(p.src); };
  const toggle = () => {
    if(focoVoz.current)return;
    if (!current) {
      if (estacion.senal.disponible) return iniciar([pistaDeSenal(estacion.senal)], 0);
      const items = colaEstacion(estacion);
      if (items.length) return iniciar(items, 0, 0, true);
      return open(offline);
    }
    if (status === 'error') return iniciar(cola.items, cola.index, current.kind === 'archivo' ? time : 0);
    if (el.current.paused) { graph.current?.ctx.resume(); el.current.play().catch(fallo); } else el.current.pause();
  };
  const step = dir => {
    if(focoVoz.current)return;
    const n = cola.items.length;
    if (!n) return;
    let i = cola.index + dir;
    if (i < 0 || i >= n) { if (!data.repeat && !cola.lineal) return; i = (i + n) % n; }
    iniciar(cola.items, i, 0, cola.lineal, false);
  };
  // Local linear playlist: each track end re-reads the grid so this player follows the published block.
  const siguiente = () => {
    const items = colaEstacion(estacion);
    if (!items.length) return setStatus('ended');
    const pos = items.findIndex(p => p.id === current?.id);
    const i = pos < 0 ? 0 : (pos + 1) % items.length;
    if (i === 0) void refrescarEstacion();
    // No voice-over between tracks: the grid hands over from the warmed cache so the station never goes silent.
    iniciar(items, i, 0, true, false);
  };
  const recordar = (audio, forzar = false) => {
    if (cola.lineal || presentando.current || !current?.version || current.revision
      || audio.currentSrc !== new URL(current.src, window.location.origin).href || audio.ended) return;
    const segundo = Math.floor(audio.currentTime);
    if (segundo > 0 && (forzar || Math.abs(segundo - ultimoGuardado.current) >= 3)) {
      ultimoGuardado.current = segundo;
      try { guardarPosicion(window.sessionStorage, current, segundo); } catch { /* Storage is optional. */ }
    }
  };
  const verificar = audio => {
    if (presentando.current || user?.role !== 'admin' || current?.kind !== 'archivo' || verificados.current.has(current.id)) return;
    const segundos = segundosReproducidos(audio.played);
    if (segundos < 15) return;
    verificados.current.add(current.id);
    registrarReproduccion({ data: { id: current.id, segundos, navegador: navigator.userAgent.slice(0, 200) } }).catch(() => verificados.current.delete(current.id));
  };
  function diferir(fn,t){
    const inicio=turno.current;
    setTimeout(()=>{if(el.current && inicio===turno.current && !motorDj.current && !focoVoz.current)fn();},t);
  }
  const handlers = {
    onLoadedMetadata: e => { const a = e.currentTarget; if (Number.isFinite(a.duration)) setDuration(a.duration); if (salto.current) { a.currentTime = Number.isFinite(a.duration) && salto.current >= a.duration ? 0 : salto.current; salto.current = 0; } },
    onTimeUpdate: e => { setTime(e.currentTarget.currentTime); recordar(e.currentTarget); verificar(e.currentTarget); },
    onPlaying: () => {
      if(focoVoz.current){el.current.pause();setStatus('paused');return;}
      setStatus('playing');setError('');intentos.current=0;
    },
    onWaiting: () => {if(!focoVoz.current)setStatus('buffering');},
    onPause: e => { recordar(e.currentTarget, true); if (!e.currentTarget.ended && !e.currentTarget.error) setStatus('paused'); },
    onEnded: () => {
      if(focoVoz.current)return;
      if (presentando.current) return entregar();
      if (!cola.lineal) { try { guardarPosicion(window.sessionStorage, current, 0); } catch { /* Storage is optional. */ } }
      // A live signal should not end: reconnect instead of leaving the listener in silence.
      if (current?.kind === 'senal') return diferir(() => iniciar(cola.items, 0, 0), 1500);
      if (cola.lineal) return siguiente();
      if (cola.index < cola.items.length - 1 || data.repeat) step(1); else setStatus('ended');
    },
    onError: e => {
      if(focoVoz.current){setStatus('paused');return;}
      if (presentando.current) return entregar();
      // A dropped connection mid-grid must not silence the station: retry once, then keep the emission going.
      if (cola.lineal && e.currentTarget.error?.code === 2 && intentos.current < 1) {
        intentos.current += 1;
        setStatus('buffering');
        diferir(() => { el.current.load(); el.current.play().catch(fallo); }, 1200);
        return;
      }
      if (cola.lineal && e.currentTarget.error?.code === 2) return siguiente();
      if (current?.kind === 'senal' && intentos.current < 3) {
        const n = ++intentos.current;
        setStatus('buffering');
        diferir(() => { el.current.load(); el.current.play().catch(fallo); }, 1500 * 2 ** n);
        return;
      }
      // If a configured external mount dies, the station keeps emitting from the cabin instead of falling silent.
      const respaldo = colaEstacion(estacion);
      if (current?.kind === 'senal' && respaldo.length) return iniciar(respaldo, 0, 0, true, false);
      setStatus('error');
      setError(ERRORES[e.currentTarget.error?.code] || 'No se pudo reproducir esta fuente.');
    },
  };
  function mezclar(lista=seleccionDj,indice=0,desde=0,relevo=null){
    if(focoVoz.current||!lista[indice])return;
    turno.current++;
    presentando.current=null;
    el.current.pause();
    el.current.removeAttribute('src');
    el.current.load();
    setStatus('idle');setCola({items:[],index:-1});setTime(0);setDuration(0);setError('');setLocucion(null);
    pararDj();
    elegirDj(lista);
    // Los elementos manuales se mueven al transporte persistente, fuera del
    // árbol de la consola. Sus MediaElementSourceNode siguen conectados.
    if(relevo)platosDjHost.current?.append(relevo.actual.audio,relevo.otro.audio);
    motorDj.current=crearDj(verDj,data.volume/100,undefined,id=>escucharBanco({data:{id}}),relevo);
    motorDj.current.iniciar(lista,indice,desde);
  }
  function aplicarColaDj(lista,decision){
    if(focoVoz.current||!motorDj.current)return false;
    if(!lista.length && (decision==='saltar' || dj?.estado==='ended')){
      pararDj();
      return true;
    }
    return motorDj.current.actualizarCola(lista,decision);
  }
  // Un permiso de foco identifica el transporte que se pausó. Una llamada
  // no puede arrancar otra cola, ni reactivar la de otra cuenta o sesión.
  function bloquearPorLlamada(){
    if(focoVoz.current)return null;
    const motor=motorDj.current;
    const permiso={motor,turno:turno.current,usuario:user?.id,
      reanudar:['playing','loading','buffering'].includes(motor?dj?.estado:status)};
    focoVoz.current=permiso;
    indicarFocoVoz(true);
    if(motor)motor.pausa();
    else{
      el.current?.pause();
      if(permiso.reanudar)setStatus('paused');
    }
    return permiso;
  }
  function desbloquearPorLlamada(permiso){
    if(!permiso||focoVoz.current!==permiso)return;
    focoVoz.current=null;
    indicarFocoVoz(false);
    if(!permiso.reanudar||permiso.usuario!==user?.id||permiso.turno!==turno.current||permiso.motor!==motorDj.current)return;
    if(permiso.motor)permiso.motor.toggle();
    else if(fuenteTurno.current===permiso.turno && el.current?.getAttribute('src') && el.current.paused){
      graph.current?.ctx.resume().catch(()=>{});
      el.current.play().catch(fallo);
    }
  }
  const value = {
    vozBloquea,bloquearPorLlamada,desbloquearPorLlamada,
    dj,seleccionDj,elegirDj,mezclar,pararDj,aplicarColaDj,volumen:data.volume/100,
    current, cola, status, time, duration, error, estacion, toggle, step, locucion, refrescarEstacion,
    pausar: () => { el.current?.pause(); },
    seek: s => { if (!focoVoz.current && current?.kind === 'archivo' && !presentando.current) { el.current.currentTime = s; setTime(s); } },
    reproducir: (items, i = 0) => {
      const pistas = items.map(pistaDeArchivo);
      let desde = 0;
      try { desde = posicionGuardada(window.sessionStorage, pistas[i]); } catch { /* First play starts at zero. */ }
      return iniciar(pistas, i, desde);
    },
    escucharSenal: (senal = estacion.senal) => {
      if (senal?.disponible) return iniciar([pistaDeSenal(senal)], 0);
      const items = colaEstacion(estacion);
      return items.length ? iniciar(items, 0, 0, true) : open(offline);
    },
    reintentar: () => iniciar(cola.items, cola.index, current?.kind === 'archivo' ? time : 0),
    analyser: () => graph.current?.analyser ?? null,
  };
  if(dj) Object.assign(value,{
    current:{...dj.lista[dj.indice],kind:'dj',autoria:'DJ Astroturista · Mezcla privada'},
    cola:{items:dj.lista,index:dj.indice},status:dj.estado,time:dj.tiempo,duration:dj.duracion,
    error:dj.estado==='error'?'No se pudo reproducir la mezcla. Prueba otra pista.':'',
    toggle:()=>{if(!focoVoz.current)motorDj.current?.toggle();},
    step:dir=>{if(!focoVoz.current)motorDj.current?.mover(dir);},
    pausar:()=>motorDj.current?.pausa(),seek:s=>{if(!focoVoz.current)motorDj.current?.buscar(s);},
    reintentar:()=>{if(!focoVoz.current)motorDj.current?.toggle();},analyser:()=>dj.analyser,
    repetirDj:()=>{if(!focoVoz.current)motorDj.current?.repetir();},
    irDj:i=>{if(!focoVoz.current)motorDj.current?.saltar(i);},
  });
  return <Engine.Provider value={value}>{children}<div ref={platosDjHost} hidden /><audio ref={el} crossOrigin="anonymous" preload="none" hidden {...(dj?{}:handlers)} /></Engine.Provider>;
}

export const useAudio = () => useContext(Engine);
