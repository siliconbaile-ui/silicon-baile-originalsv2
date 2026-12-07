import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from '@/lib/AuthContext';
import { useSilicon } from '@/lib/silicon-session';
import { offline } from '@/lib/silicon-data';
import { getRadioPublica } from '@/lib/radio-publica.functions';
import { registrarReproduccion } from '@/lib/radio-archivos.functions';
import { prepararLocucion } from '@/lib/locutor.functions';
import { conectarAnalizador, segundosReproducidos } from '@/lib/audio-graph';

const Engine = createContext(null);
const ERRORES = { 2: 'Se cortó la red al cargar el audio.', 3: 'El navegador no pudo decodificar el archivo.', 4: 'La fuente no está disponible o su formato no es compatible.' };
export const pistaDeArchivo = a => ({ id: a.id, kind: 'archivo', titulo: a.titulo, autoria: a.autoria || '', duracion: a.duracion ?? a.duracion_seg ?? 0, src: `/api/audio/${a.id}` });
const pistaDeSenal = s => ({ id: 'senal', kind: 'senal', titulo: s.nombre, autoria: 'Señal común', duracion: 0, src: s.url });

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

  const fallo = err => {
    if (err?.name === 'AbortError') return;
    setStatus('error');
    setError(err?.name === 'NotAllowedError' ? 'El navegador bloqueó el inicio. Pulsa play otra vez.' : 'No se pudo iniciar la reproducción.');
  };
  const sonar = src => { el.current.src = src; el.current.play().catch(fallo); };
  const iniciar = async (items, index, desde = 0) => {
    const pista = items[index];
    if (!pista) return;
    graph.current ??= conectarAnalizador(el.current, data.volume / 100);
    graph.current?.ctx.resume();
    intentos.current = 0;
    salto.current = desde;
    presentando.current = null;
    const yo = ++turno.current;
    setCola({ items, index }); setError(''); setTime(desde); setDuration(pista.duracion); setStatus('loading'); setLocucion(null);
    // ElevenLabs voice-over: introduces the track from the current program in the grid, then hands over to it.
    if (pista.kind === 'archivo' && !desde && estacion.locutor && data.locutor !== false) {
      const loc = await prepararLocucion({ data: { archivo_id: pista.id } }).catch(() => null);
      if (yo !== turno.current) return;
      if (loc) { presentando.current = pista; setLocucion(loc.texto); return sonar(`/api/locucion/${loc.id}`); }
    }
    sonar(pista.src);
  };
  const entregar = () => { const p = presentando.current; presentando.current = null; setLocucion(null); setTime(0); setDuration(p.duracion); sonar(p.src); };
  const toggle = () => {
    if (!current) {
      if (estacion.senal.disponible) return iniciar([pistaDeSenal(estacion.senal)], 0);
      if (estacion.catalogo.length) return iniciar(estacion.catalogo.map(pistaDeArchivo), 0);
      return open(offline);
    }
    if (status === 'error') return iniciar(cola.items, cola.index, current.kind === 'archivo' ? time : 0);
    if (el.current.paused) { graph.current?.ctx.resume(); el.current.play().catch(fallo); } else el.current.pause();
  };
  const step = dir => {
    const n = cola.items.length;
    if (!n) return;
    let i = cola.index + dir;
    if (i < 0 || i >= n) { if (!data.repeat) return; i = (i + n) % n; }
    iniciar(cola.items, i);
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
    onEnded: () => { if (presentando.current) return entregar(); if (cola.index < cola.items.length - 1 || data.repeat) step(1); else setStatus('ended'); },
    onError: e => {
      if (presentando.current) return entregar();
      if (current?.kind === 'senal' && intentos.current < 3) {
        const n = ++intentos.current;
        setStatus('buffering');
        setTimeout(() => { el.current.load(); el.current.play().catch(fallo); }, 1500 * 2 ** n);
        return;
      }
      setStatus('error');
      setError(ERRORES[e.currentTarget.error?.code] || 'No se pudo reproducir esta fuente.');
    },
  };
  const value = {
    current, cola, status, time, duration, error, estacion, toggle, step, locucion,
    seek: s => { if (current?.kind === 'archivo' && !presentando.current) { el.current.currentTime = s; setTime(s); } },
    reproducir: (items, i = 0) => iniciar(items.map(pistaDeArchivo), i),
    escucharSenal: (senal = estacion.senal) => (senal?.disponible ? iniciar([pistaDeSenal(senal)], 0) : open(offline)),
    reintentar: () => iniciar(cola.items, cola.index, current?.kind === 'archivo' ? time : 0),
    analyser: () => graph.current?.analyser ?? null,
  };
  return <Engine.Provider value={value}>{children}<audio ref={el} crossOrigin="anonymous" preload="none" hidden {...handlers} /></Engine.Provider>;
}

export const useAudio = () => useContext(Engine);