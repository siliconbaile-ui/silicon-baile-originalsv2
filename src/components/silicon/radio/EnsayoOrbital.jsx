import { useEffect, useRef, useState } from 'react';
import { Headphones, Radio, Square } from 'lucide-react';
import { useAudio } from '@/lib/audio-engine';
import { useAgentCall } from '@/lib/agent-call';
import { observarAudio } from '@/lib/orbital-sonda';
import { SEGMENTO_MS } from '@/lib/orbital-senal-ensayo';

const endpoint = '/api/radio/ensayo';
const LEER = { cache: 'no-store' };
async function pedir(url, signal) {
  const res = await fetch(url, { ...LEER, signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]) });
  if (!res.ok) throw new Error('El origen de ensayo no respondió.');
  return res;
}
const estado = async signal => (await pedir(endpoint, signal)).json();
const segmento = (sequence, signal) => pedir(endpoint + '?segmento=' + sequence, signal);

export default function EnsayoOrbital() {
  const { status, toggle } = useAudio();
  const { activa: llamada } = useAgentCall();
  const player = useRef(null);
  const medida = useRef(null);
  const [escucha, setEscucha] = useState(null);
  const [sonda, setSonda] = useState(null);
  const [error, setError] = useState('');

  function parar() {
    const actual = player.current;
    player.current = null;
    if (!actual) return;
    clearTimeout(actual.timer);
    actual.abort.abort();
    actual.ctx.close().catch(() => {});
  }
  useEffect(() => () => { parar(); medida.current?.abort(); }, []);
  useEffect(() => {
    if (!sonda?.healthy) return;
    const caduca = setTimeout(() => setSonda({ expired: true }), 12_000);
    return () => clearTimeout(caduca);
  }, [sonda]);
  useEffect(() => {
    if (llamada || ['playing', 'loading', 'buffering'].includes(status)) {
      parar();
      setEscucha(null);
    }
  }, [llamada, status]);

  async function iniciar() {
    if (player.current || llamada || ['loading', 'buffering'].includes(status)) return;
    if (status === 'playing') toggle();
    setError('');
    setEscucha({ title: 'Sincronizando…' });
    const ctx = new AudioContext();
    const actual = { ctx, abort: new AbortController(), timer: null, next: null };
    player.current = actual;
    const signal = actual.abort.signal;
    let offset = 0;
    let fallos = 0;

    async function cargar() {
      if (signal.aborted) return;
      try {
        const inicio = Date.now();
        const m = await estado(signal);
        offset = m.serverTime - (inicio + Date.now()) / 2;
        const now = Date.now() + offset;
        const vigente = Math.floor((now + 250) / SEGMENTO_MS);
        const seq = Math.max(vigente, actual.next ?? vigente);
        if (seq <= m.sequence + 1) {
          const res = await segmento(seq, signal);
          if (res.headers.get('x-orbital-session') !== m.sessionId || res.headers.get('x-orbital-sequence') !== String(seq)) throw new Error('El segmento no corresponde a la sesión.');
          const buffer = await ctx.decodeAudioData(await res.arrayBuffer());
          if (signal.aborted) return;
          const espera = (seq * SEGMENTO_MS - Date.now() - offset) / 1000;
          if (-espera < buffer.duration) {
            const nodo = ctx.createBufferSource();
            nodo.buffer = buffer;
            nodo.connect(ctx.destination);
            nodo.start(ctx.currentTime + Math.max(0, espera), Math.max(0, -espera));
          }
          actual.next = seq + 1;
          setEscucha(m);
        }
        fallos = 0;
        actual.timer = setTimeout(cargar, 1100);
      } catch {
        if (signal.aborted) return;
        if (++fallos <= 2) actual.timer = setTimeout(cargar, 650 * fallos);
        else { parar(); setEscucha(null); setError('Se perdió la señal de ensayo. Puedes volver a conectar.'); }
      }
    }

    try { await ctx.resume(); await cargar(); }
    catch { parar(); setEscucha(null); setError('El navegador no pudo iniciar el audio.'); }
  }

  async function verificar() {
    if (medida.current) return;
    const controlador = new AbortController();
    medida.current = controlador;
    const signal = controlador.signal;
    setSonda({ pending: true });
    try {
      const a = await estado(signal);
      const resA = await segmento(a.sequence, signal);
      await new Promise(resolve => setTimeout(resolve, SEGMENTO_MS + 250));
      const b = await estado(signal);
      const recibido = performance.now();
      const resB = await segmento(b.sequence, signal);
      const resultado = await observarAudio(a, resA, b, resB, b.serverTime + Math.round(performance.now() - recibido));
      if (!signal.aborted) setSonda(resultado);
    } catch { if (!signal.aborted) setSonda({ healthy: false }); }
    finally { medida.current = null; }
  }

  return <section className="sb-surface mt-6 grid gap-3 p-5" aria-labelledby="ensayo-orbital">
    <h2 className="sb-h2" id="ensayo-orbital">Señal común de ensayo</h2>
    <p className="sb-note">Audio sintético sincronizado por el reloj de Orbital. Disponible en Datos de prueba de esta rama.</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className="sb-primary" disabled={llamada}
        onClick={() => escucha ? (parar(), setEscucha(null)) : iniciar()}>
        {escucha ? <><Square />Detener ensayo</> : <><Headphones />Escuchar señal de ensayo</>}
      </button>
      <button type="button" className="sb-btn" disabled={sonda?.pending} onClick={verificar}><Radio />Verificar señal</button>
    </div>
    {llamada && <p className="sb-note">La llamada privada tiene el audio de este dispositivo.</p>}
    {escucha && <p className="sb-note">{escucha.title}{escucha.sequence !== undefined && ' · Segmento ' + escucha.sequence}</p>}
    {sonda && <p role="status" className="sb-note">{sonda.pending ? 'Midiendo dos tramos consecutivos…' : sonda.expired
      ? 'La medición venció. Puedes verificar de nuevo.' : sonda.healthy
        ? 'Sonda conforme · audio decodificable, señal audible y reloj en avance.'
        : 'Sonda sin conformidad · no se pudo comprobar audio vigente.'}</p>}
    {error && <p role="alert" className="sb-note">{error}</p>}
  </section>;
}
