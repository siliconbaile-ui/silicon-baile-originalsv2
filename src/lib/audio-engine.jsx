import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { useSilicon } from '@/lib/silicon-session';
import { offline } from '@/lib/silicon-data';
import { getRadioPublica } from '@/lib/radio-publica.functions';
import { registrarReproduccion } from '@/lib/radio-archivos.functions';
import { prepararLocucion } from '@/lib/locutor.functions';
import { conectarAnalizador, segundosReproducidos } from '@/lib/audio-graph';
import { ahoraChile, programaEn } from '@/lib/radio-constantes';

const Engine = createContext(null);
const ERRORES = { 2: 'Se cortó la red al cargar el audio.', 3: 'El navegador no pudo decodificar el archivo.', 4: 'La fuente no está disponible o su formato no es compatible.' };
export const pistaDeArchivo = a => ({ id: a.id, kind: 'archivo', titulo: a.titulo, autoria: a.autoria || '', duracion: a.duracion ?? a.duracion_seg ?? 0, src: `/api/audio/${a.id}` });
const pistaDeSenal = s => ({ id: 'senal', kind: 'senal', titulo: s.nombre, autoria: 'Señal común', duracion: 0, src: s.url });
// Orbital Radio's own continuous emission: the block on air now first, then the rest of the authorized catalog,
// so the station keeps playing between programs instead of going silent.
export function colaEstacion({ programas = [], catalogo = [] } = {}) {
  const actual = programaEn(programas, ahoraChile().minuto);
  const bloque = actual?.archivos || [];
  const propias = bloque.map(id => catalogo.find(a => a.id === id)).filter(Boolean);
  const resto = catalogo.filter(a => !bloque.includes(a.id));
  return [...propias, ...resto].map(pistaDeArchivo);
}

// The app's only <audio> element: every route and every control drives this single instance.
export default function AudioEngine({ children }) {
  const { data, open } = useSilicon();
  const { user } = useAuth();
  const el = useRef(null);
  const graph = useRef(null);
  const intentos = useRef(0);
  const salto = useRef(0);
  const verificados = useRef(new Set());
  const presentando = useRef(null);
  const turno = useRef(0);
  const [locucion, setLocucion] = useState(null);
  const [estacion, setEstacion] = useState({ catalogo: [], senal: { disponible: false }, programas: [], lista: false, fallo: false });
  const [cola, setCola] = useState({ items: [], index: -1 });
  const [status, setStatus] = useState('idle');
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState('');
  const current = cola.items[cola.index] ?? null;

  useEffect(() => {
    getRadioPublica().then(r => setEstacion({ ...r, lista: true, fallo: false }), () => setEstacion(s => ({ ...s, lista: true, fallo: true })));
  }, []);
  useEffect(() => {
    if (graph.current) graph.current.gain.gain.value = data.volume / 100;
    else if (el.current) el.current.volume = data.volume / 100;
  }, [data.volume]);
  // Continuous emission without cuts: the next track of the grid is warmed in the browser cache while the current one
  // plays, so handing over at the end is immediate instead of a fresh network load.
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
    if (err?.name === 'AbortError') return;
    setStatus('error');
    setError(err?.name === 'NotAllowedError' ? 'El navegador bloqueó el inicio. Pulsa play otra vez.' : 'No se pudo iniciar la reproducción.');
  };
  const sonar = src => { el.current.src = src; el.current.play().catch(fallo); };
  const iniciar = async (items, index, desde = 0, lineal = false, conVoz = true) => {
    const pista = items[index];
    if (!pista) return;
    graph.current ??= conectarAnalizador(el.current, data.volume / 100);
    graph.current?.ctx.resume();
    intentos.current = 0;
    salto.current = desde;
    presentando.current = null;
    const yo = ++turno.current;
    setCola({ items, index, lineal }); setError(''); setTime(desde); setDuration(pista.duracion); setStatus('loading'); setLocucion(null);
    // ElevenLabs voice-over: introduces the track from the current program in the grid, then hands over to it.
    if (conVoz && pista.kind === 'archivo' && !desde && estacion.locutor && data.locutor !== false) {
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
    const n = cola.items.length;
    if (!n) return;
    let i = cola.index + dir;
    if (i < 0 || i >= n) { if (!data.repeat && !cola.lineal) return; i = (i + n) % n; }
    iniciar(cola.items, i, 0, cola.lineal, false);
  };
  // Linear emission: each track end re-reads the grid, so the station follows the published block and never stops.
  const siguiente = () => {
    const items = colaEstacion(estacion);
    if (!items.length) return setStatus('ended');
    const pos = items.findIndex(p => p.id === current?.id);
    const i = pos < 0 ? 0 : (pos + 1) % items.length;
    if (i === 0) getRadioPublica().then(r => setEstacion({ ...r, lista: true, fallo: false })).catch(() => {});
    // No voice-over between tracks: the grid hands over from the warmed cache so the station never goes silent.
    iniciar(items, i, 0, true, false);
  };
  const verificar = audio => {
    if (presentando.current || user?.role !== 'admin' || current?.kind !== 'archivo' || verificados.current.has(current.id)) return;
    const segundos = segundosReproducidos(audio.played);
    if (segundos < 15) return;
    verificados.current.add(current.id);
    registrarReproduccion({ data: { id: current.id, segundos, navegador: navigator.userAgent.slice(0, 200) } }).catch(() => verificados.current.delete(current.id));
  };
  const handlers = {
    onLoadedMetadata: e => { const a = e.currentTarget; if (Number.isFinite(a.duration)) setDuration(a.duration); if (salto.current) { a.currentTime = salto.current; salto.current = 0; } },
    onTimeUpdate: e => { setTime(e.currentTarget.currentTime); verificar(e.currentTarget); },
    onPlaying: () => { setStatus('playing'); setError(''); intentos.current = 0; },
    onWaiting: () => setStatus('buffering'),
    onPause: e => { if (!e.currentTarget.ended && !e.currentTarget.error) setStatus('paused'); },
    onEnded: () => {
      if (presentando.current) return entregar();
      // A live signal should not end: reconnect instead of leaving the listener in silence.
      if (current?.kind === 'senal') return setTimeout(() => iniciar(cola.items, 0, 0), 1500);
      if (cola.lineal) return siguiente();
      if (cola.index < cola.items.length - 1 || data.repeat) step(1); else setStatus('ended');
    },
    onError: e => {
      if (presentando.current) return entregar();
      // A dropped connection mid-grid must not silence the station: retry once, then keep the emission going.
      if (cola.lineal && e.currentTarget.error?.code === 2 && intentos.current < 1) {
        intentos.current += 1;
        setStatus('buffering');
        setTimeout(() => { el.current.load(); el.current.play().catch(fallo); }, 1200);
        return;
      }
      if (cola.lineal && e.currentTarget.error?.code === 2) return siguiente();
      if (current?.kind === 'senal' && intentos.current < 3) {
        const n = ++intentos.current;
        setStatus('buffering');
        setTimeout(() => { el.current.load(); el.current.play().catch(fallo); }, 1500 * 2 ** n);
        return;
      }
      // If a configured external mount dies, the station keeps emitting from the cabin instead of falling silent.
      const respaldo = colaEstacion(estacion);
      if (current?.kind === 'senal' && respaldo.length) return iniciar(respaldo, 0, 0, true, false);
      setStatus('error');
      setError(ERRORES[e.currentTarget.error?.code] || 'No se pudo reproducir esta fuente.');
    },
  };
  const value = {
    current, cola, status, time, duration, error, estacion, toggle, step, locucion,
    seek: s => { if (current?.kind === 'archivo' && !presentando.current) { el.current.currentTime = s; setTime(s); } },
    reproducir: (items, i = 0) => iniciar(items.map(pistaDeArchivo), i),
    escucharSenal: (senal = estacion.senal) => {
      if (senal?.disponible) return iniciar([pistaDeSenal(senal)], 0);
      const items = colaEstacion(estacion);
      return items.length ? iniciar(items, 0, 0, true) : open(offline);
    },
    reintentar: () => iniciar(cola.items, cola.index, current?.kind === 'archivo' ? time : 0),
    analyser: () => graph.current?.analyser ?? null,
  };
  return <Engine.Provider value={value}>{children}<audio ref={el} crossOrigin="anonymous" preload="none" hidden {...handlers} /></Engine.Provider>;
}

export const useAudio = () => useContext(Engine);