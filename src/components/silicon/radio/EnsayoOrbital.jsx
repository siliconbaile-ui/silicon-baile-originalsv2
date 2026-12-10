import { useEffect, useRef, useState } from 'react';
import { Headphones, Radio, Square } from 'lucide-react';
import { useAudio } from '@/lib/audio-engine';
import { useAgentCall } from '@/lib/agent-call';
import { estadoOrbitalEnsayo, leerSegmentoOrbital, sondearOrbital } from '@/lib/orbital-cliente';
import RegistroOrbital from '@/components/silicon/radio/RegistroOrbital';
import { SEGMENTO_MS } from '@/lib/orbital-senal-ensayo';


export default function EnsayoOrbital() {
  const { status, toggle } = useAudio();
  const { activa: llamada } = useAgentCall();
  const player = useRef(null);
  const medida = useRef(null);
  const [escucha, setEscucha] = useState(null);
  const [sonda, setSonda] = useState(null);
  const [fallo, setFallo] = useState('');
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
    const actual = { ctx, abort: new AbortController(), timer: null, next: null, session: null, nodos: new Set() };
    player.current = actual;
    const signal = actual.abort.signal;
    let offset = 0;
    let fallos = 0;

    async function cargar() {
      if (signal.aborted) return;
      try {
        const inicio = Date.now();
        const m = await estadoOrbitalEnsayo(signal, fallo);
        if (m.sessionId !== actual.session) {
          for (const nodo of actual.nodos) nodo.stop();
          actual.nodos.clear();
          actual.session = m.sessionId;
          actual.next = null;
        }
        offset = m.serverTime - (inicio + Date.now()) / 2;
        const now = Date.now() + offset;
        const vigente = Math.floor((now + 250) / SEGMENTO_MS);
        const seq = Math.max(vigente, actual.next ?? vigente);
        if (seq <= m.sequence + 1) {
          const res = await leerSegmentoOrbital(seq, m.sessionId, signal, fallo);
          if (res.headers.get('x-orbital-session') !== m.sessionId || res.headers.get('x-orbital-sequence') !== String(seq)) throw new Error('El segmento no corresponde a la sesión.');
          const buffer = await ctx.decodeAudioData(await res.arrayBuffer());
          if (signal.aborted) return;
          const espera = (seq * SEGMENTO_MS - Date.now() - offset) / 1000;
          if (-espera < buffer.duration) {
            const nodo = ctx.createBufferSource();
            nodo.buffer = buffer;
            nodo.connect(ctx.destination);
            actual.nodos.add(nodo);
            nodo.onended = () => actual.nodos.delete(nodo);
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
      const resultado = await sondearOrbital(signal, fallo);
      if (!signal.aborted) setSonda(resultado);
    } catch (e) { if (!signal.aborted) setSonda({ healthy: false, code: e.code }); }
    finally { medida.current = null; }
  }

  return <section id="orbital-ensayo-panel-content" className="sb-surface mt-6 grid gap-3 p-5" aria-labelledby="ensayo-orbital">
    <h2 className="sb-h2" id="ensayo-orbital">Señal común de ensayo</h2>
    <p className="sb-note">El manifiesto de ensayo selecciona el medio por ventana UTC y verifica su autorización. El reloj de Orbital sincroniza los tramos.</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" className="sb-primary" disabled={llamada}
        onClick={() => escucha ? (parar(), setEscucha(null)) : iniciar()}>
        {escucha ? <><Square />Detener ensayo</> : <><Headphones />Escuchar señal de ensayo</>}
      </button>
      <button type="button" className="sb-btn" disabled={sonda?.pending} onClick={verificar}><Radio />Verificar señal</button>
    </div>
    <label className="sb-note flex flex-wrap items-center gap-2">Ejercicio local de contingencia
      <select className="sb-input" value={fallo} onChange={e => { parar(); setEscucha(null); setSonda(null); setFallo(e.target.value); }} disabled={sonda?.pending}>
        <option value="">Origen editorial</option><option value="primary">Simular caída del principal</option><option value="all">Simular caída de ambos medios</option>
      </select>
    </label>
    {llamada && <p className="sb-note">La llamada privada tiene el audio de este dispositivo.</p>}
    {escucha && <p className="sb-note">{escucha.title}{escucha.source === 'contingencia' && ' · Reserva autorizada'}{escucha.sequence !== undefined && ' · Segmento ' + escucha.sequence}</p>}
    {sonda && <p role="status" className="sb-note">{sonda.pending ? 'Midiendo dos tramos consecutivos…' : sonda.expired
      ? 'La medición venció. Puedes verificar de nuevo.' : sonda.healthy
        ? (sonda.source === 'contingencia' ? 'Sonda conforme · reserva autorizada en reproducción.' : 'Sonda conforme · audio editorial y reloj en avance.')
        : sonda.code === 'SIN_MEDIO_AUTORIZADO' ? 'Ensayo suspendido · principal y reserva sin disponibilidad.'
          : 'Sonda sin conformidad · no se pudo comprobar audio vigente.'}</p>}
    {error && <p role="alert" className="sb-note">{error}</p>}
    <RegistroOrbital />
  </section>;
}
