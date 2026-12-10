import { useEffect, useRef, useState } from 'react';
import { sondearOrbital } from '@/lib/orbital-cliente';

const STEP = 30_000;
const PLAZO = 72 * 60 * 60 * 1000;
const KEY = 'siliconbaile:orbital:registro-p2-v1';

export default function RegistroOrbital() {
  const [red, setRed] = useState('wifi');
  const [inicio, setInicio] = useState('');
  const [registro, setRegistro] = useState(null);
  const [aviso, setAviso] = useState('');
  const ref = useRef(null);

  useEffect(() => {
    setInicio(new Date(Math.ceil((Date.now() + 120_000) / 900_000) * 900_000).toISOString().slice(0, 16));
    try {
      const previo = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (previo?.version === 2) {
        ref.current = previo; setRed(previo.red); setRegistro(previo);
        setInicio(new Date(previo.windowStart).toISOString().slice(0, 16));
      }
    } catch { setAviso('El navegador no pudo recuperar el registro.'); }
  }, []);

  function guardar(next) {
    ref.current = next;
    setRegistro(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); }
    catch { setAviso('El navegador no pudo guardar la captura. Descarga la evidencia disponible.'); }
  }

  const activo = Boolean(registro && !registro.ended);
  useEffect(() => {
    if (!activo) return;
    const controller = new AbortController();
    let ocupado = false;
    async function tomar() {
      const prev = ref.current;
      if (!prev || prev.ended || ocupado || controller.signal.aborted) return;
      if (Date.now() >= prev.windowEnd) { guardar({ ...prev, ended: Date.now(), finished: true }); return; }
      ocupado = true;
      const inicio = Date.now();
      let dato;
      try {
        const muestra = await sondearOrbital(controller.signal);
        const hash = prev.manifestHash ?? muestra.manifestHash;
        dato = { ...muestra, at: inicio, healthy: muestra.healthy && hash === muestra.manifestHash };
      } catch (e) { dato = { at: inicio, healthy: false, code: e.code ?? 'SONDA_SIN_RESPUESTA' }; }
      if (!controller.signal.aborted && !ref.current?.ended) {
        guardar({ ...prev, manifestHash: prev.manifestHash ?? dato.manifestHash ?? null,
          samples: [...prev.samples, dato] });
      }
      ocupado = false;
    }
    async function siguiente() {
      await tomar();
      if (!controller.signal.aborted && !ref.current?.ended) {
        timer = setTimeout(siguiente, STEP - Date.now() % STEP);
      }
    }
    let timer;
    siguiente();
    return () => { clearTimeout(timer); controller.abort(); };
  }, [activo]);

  function empezar() {
    setAviso('');
    const windowStart = Date.parse(inicio + ':00Z');
    if (!Number.isFinite(windowStart) || windowStart < Date.now()) {
      setAviso('Elige un inicio UTC futuro y usa la misma hora en ambos equipos.');
      return;
    }
    guardar({ version: 2, id: crypto.randomUUID(), red, started: Date.now(), windowStart,
      windowEnd: windowStart + PLAZO, ended: null, manifestHash: null, samples: [] });
  }

  function exportar() {
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([JSON.stringify(registro, null, 2)], { type: 'application/json' }));
    link.download = 'orbital-72h-' + registro.red + '-' + registro.id + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }

  const conformes = registro?.samples.filter(s => s.healthy).length ?? 0;
  return <details className="sb-note">
    <summary className="cursor-pointer">Registro de 72 horas</summary>
    <div className="mt-2 grid gap-2">
      <p>Deja esta ventana activa durante la medición. Cada equipo guarda su propia evidencia.</p>
      <label className="flex flex-wrap items-center gap-2">Red de este equipo
        <select className="sb-input" value={red} onChange={e => setRed(e.target.value)} disabled={activo}>
          <option value="wifi">Wi-Fi</option><option value="movil">Datos móviles</option><option value="otra">Otra red</option>
        </select>
      </label>
      <label className="flex flex-wrap items-center gap-2">Inicio compartido (UTC)
        <input type="datetime-local" className="sb-input" value={inicio} onChange={e => setInicio(e.target.value)} disabled={activo} />
      </label>
      <div className="flex flex-wrap gap-2">
        {activo ? <button type="button" className="sb-btn" onClick={() => guardar({ ...ref.current, ended: Date.now() })}>Detener registro</button>
          : <button type="button" className="sb-btn" onClick={empezar}>Iniciar registro 72 h</button>}
        {registro && <button type="button" className="sb-btn" onClick={exportar}>Exportar evidencia</button>}
      </div>
      {registro && <p role="status">{activo ? 'Registro activo en este equipo' : 'Registro cerrado'} · {conformes} de {registro.samples.length} muestras conformes.</p>}
      {aviso && <p role="alert">{aviso}</p>}
    </div>
  </details>;
}
