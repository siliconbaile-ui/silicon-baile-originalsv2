import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { cargarAdjuntoPrivadoLya, cerrarAgente, iniciarAgente } from '@/lib/agente.functions';
import { aBase64, abrirMicrofono, crearAltavoz } from '@/lib/agent-audio';
import { ejecutarHerramientaLya } from '@/lib/lya-tools.functions';
import { LYA_TOOL } from '@/lib/lya-tools';
import { MAX_LYA_ARCHIVOS_LLAMADA, MAX_LYA_ARCHIVOS_TURNO, turnoLya } from '@/lib/lya-chat';

export function useElevenAgent() {
  const iniciar = useServerFn(iniciarAgente);
  const cerrar = useServerFn(cerrarAgente);
  const ejecutar = useServerFn(ejecutarHerramientaLya);
  const cargar = useServerFn(cargarAdjuntoPrivadoLya);
  const [estado, setEstado] = useState('idle');
  const [error, setError] = useState('');
  const [mensajes, setMensajes] = useState([]);
  const [muted, setMuted] = useState(false);
  const [hablando, setHablando] = useState(false);
  const [fuentes, setFuentes] = useState([]);
  const [herramienta, setHerramienta] = useState(null);
  const [archivosDisponibles, setArchivosDisponibles] = useState(false);
  const sesion = useRef(null);

  const terminar = (final = 'terminada') => {
    const s = sesion.current; if (!s) return;
    sesion.current = null;
    s.abort.abort();
    clearInterval(s.timer); s.altavoz?.callar(); s.mic?.cerrar(); s.ws?.close(); s.mic?.ctx.close();
    if (s.conversationId) cerrar({ data: { conversation_id: s.conversationId } }).catch(() => {});
    setArchivosDisponibles(false); setHablando(false); setHerramienta(null); setEstado(final);
  };

  const responderHerramienta = async (s, evento) => {
    const { tool_name: nombre, tool_call_id: id, parameters: parametros } = evento || {};
    if (typeof id !== 'string' || sesion.current !== s) return;
    let resultado = { ok: false, mensaje: 'Herramienta no disponible en esta llamada.' };
    if (s.herramientas && Object.values(LYA_TOOL).includes(nombre) && s.usos < 15 && !s.ocupada) {
      s.usos += 1;
      s.ocupada = true;
      setHerramienta(nombre);
      try {
        resultado = await ejecutar({ data: { nombre, parametros }, signal: AbortSignal.any([s.abort.signal, AbortSignal.timeout(13_000)]) });
        if (sesion.current === s && resultado.ok && nombre === LYA_TOOL.web) setFuentes(resultado.fuentes);
      } catch {
        resultado = { ok: false, mensaje: 'La consulta falló. Verifica los parámetros e inténtalo de nuevo.' };
      } finally {
        s.ocupada = false;
        if (sesion.current === s) setHerramienta(null);
      }
    }
    if (sesion.current === s && s.ws.readyState === WebSocket.OPEN) {
      s.ws.send(JSON.stringify({ type: 'client_tool_result', tool_call_id: id, result: JSON.stringify(resultado), is_error: !resultado.ok }));
    }
  };

  const empezar = async consentimiento => {
    if (sesion.current) return;
    setEstado('conectando'); setError(''); setMensajes([]); setMuted(false); setFuentes([]);
    const s = { usos: 0, ocupada: false, abort: new AbortController(), archivos: new WeakMap(), cargas: 0 };
    sesion.current = s;
    try {
      const r = await iniciar({ data: consentimiento });
      if (sesion.current !== s) return;
      if (!r.disponible) { sesion.current = null; setError(r.motivo); return setEstado('error'); }
      s.herramientas = r.herramientas;
      s.adjuntos = r.adjuntos;
      s.mic = await abrirMicrofono(chunk => { if (s.ws?.readyState === 1 && s.listo) s.ws.send(JSON.stringify({ user_audio_chunk: aBase64(chunk) })); });
      if (sesion.current !== s) { s.mic.cerrar(); void s.mic.ctx.close(); return; }
      s.altavoz = crearAltavoz(s.mic.ctx);
      s.timer = setInterval(() => setHablando(s.altavoz.hablando()), 200);
      s.ws = new WebSocket(r.signed_url);
      s.ws.onopen = () => s.ws.send(JSON.stringify({ type: 'conversation_initiation_client_data', dynamic_variables: r.variables }));
      s.ws.onmessage = e => {
        if (sesion.current !== s || typeof e.data !== 'string') return;
        let m;
        try { m = JSON.parse(e.data); } catch { return; }
        if (!m || typeof m.type !== 'string') return;
        if (m.type === 'conversation_initiation_metadata') {
          s.conversationId = m.conversation_initiation_metadata_event?.conversation_id;
          s.listo = true;
          setArchivosDisponibles(Boolean(s.adjuntos && s.adjuntos.id === s.conversationId));
          setEstado('en_llamada');
        }
        else if (m.type === 'audio') s.altavoz.reproducir(m.audio_event.audio_base_64);
        else if (m.type === 'interruption') s.altavoz.callar();
        else if (m.type === 'ping') s.ws.send(JSON.stringify({ type: 'pong', event_id: m.ping_event.event_id }));
        else if (m.type === 'agent_response') setMensajes(v => [...v, { quien: 'agente', texto: m.agent_response_event.agent_response, evento: m.agent_response_event.event_id }]);
        else if (m.type === 'user_transcript') {
          const texto = m.user_transcription_event.user_transcript;
          if (s.pendienteEco?.texto === texto && Date.now() - s.pendienteEco.cuando < 5000) { s.pendienteEco = null; return; }
          s.pendienteEco = null;
          setMensajes(v => [...v, { quien: 'tu', texto }]);
        }
        else if (m.type === 'client_tool_call') responderHerramienta(s, m.client_tool_call);
      };
      s.ws.onerror = () => {
        if (sesion.current !== s) return;
        setError(s.listo ? 'Se interrumpió la conexión con Lya.' : 'No se pudo conectar con Lya.');
      };
      s.ws.onclose = evento => {
        if (sesion.current !== s) return;
        if (s.listo && evento.code === 1000 && evento.wasClean) return terminar();
        const mensaje = s.listo ? 'Se interrumpió la llamada' : 'La conexión no llegó a iniciarse';
        setError(mensaje + ' (código ' + evento.code + '). Puedes volver a llamar.');
        terminar('error');
      };
    } catch (e) {
      if (sesion.current !== s) return;
      setError(e?.name === 'NotAllowedError' ? 'Necesitas permitir el micrófono para hablar con el agente.' : 'No se pudo iniciar la llamada. Intenta de nuevo.');
      terminar('error'); if (sesion.current === s) sesion.current = null; setEstado('error');
    }
  };

  const alternarMicro = () => {
    const track = sesion.current?.mic?.stream.getAudioTracks()[0];
    if (!track) return;
    track.enabled = !track.enabled; setMuted(!track.enabled);
  };

  const enviar = async (texto, archivos) => {
    const s = sesion.current;
    const disponible = () => sesion.current === s && s?.listo && s.ws.readyState === WebSocket.OPEN;
    if (!disponible()) throw new Error('Entra en la llamada con Lya para enviar.');
    if (s.enviando) throw new Error('Ya hay un envío en curso.');
    if (archivos.length > MAX_LYA_ARCHIVOS_TURNO) throw new Error('Puedes adjuntar hasta tres archivos por mensaje.');
    turnoLya(texto, archivos.map(() => 'pendiente'));
    if (s.cargas + archivos.filter(archivo => !s.archivos.has(archivo)).length > MAX_LYA_ARCHIVOS_LLAMADA) {
      throw new Error('Esta llamada admite hasta seis archivos. Puedes seguir enviando texto.');
    }
    s.enviando = true;
    try {
      const ids = [];
      if (archivos.length) {
        if (!s.adjuntos || s.conversationId !== s.adjuntos.id) throw new Error('Los adjuntos no están habilitados para esta llamada.');
        const { prepararAdjuntoLya } = await import('@/lib/lya-adjuntos');
        for (const archivo of archivos) {
          s.abort.signal.throwIfAborted();
          if (!s.archivos.has(archivo)) {
            const listo = await prepararAdjuntoLya(archivo, s.abort.signal);
            const signal = AbortSignal.any([s.abort.signal, AbortSignal.timeout(30_000)]);
            const data = new FormData();
            data.append('permiso', s.adjuntos.permiso);
            data.append('archivo', listo);
            const resultado = await cargar({ data, signal });
            if (!resultado.ok) throw new Error(resultado.mensaje);
            s.archivos.set(archivo, resultado.id);
            s.cargas += 1;
          }
          ids.push(s.archivos.get(archivo));
        }
      }
      if (!disponible()) throw new Error('La llamada terminó antes de enviar.');
      const turno = turnoLya(texto, ids);
      s.ws.send(JSON.stringify(turno));
      const mensaje = ids.length ? turno.text.text : turno.text;
      s.pendienteEco = { texto: mensaje, cuando: Date.now() };
      setMensajes(v => [...v, { quien: 'tu', texto: mensaje, escrito: true, archivos: archivos.map(a => a.name) }]);
    } finally {
      s.enviando = false;
    }
  };

  const avisarActividad = () => {
    const s = sesion.current;
    const ahora = Date.now();
    if (!s?.listo || s.ws.readyState !== WebSocket.OPEN || ahora - (s.actividad ?? 0) < 5000) return;
    s.actividad = ahora;
    s.ws.send(JSON.stringify({ type: 'user_activity' }));
  };

  const valorar = (evento, voto) => {
    const s = sesion.current;
    if (!s?.listo || s.ws.readyState !== WebSocket.OPEN || !Number.isInteger(evento)) return false;
    s.ws.send(JSON.stringify({ type: 'feedback', event_id: evento, score: voto }));
    return true;
  };

  useEffect(() => {
    const salir = () => terminar();
    window.addEventListener('pagehide', salir);
    return () => { window.removeEventListener('pagehide', salir); terminar(); };
  }, []);

  return { estado, error, mensajes, muted, hablando, fuentes, herramienta, archivosDisponibles,
    empezar, colgar: () => terminar(), alternarMicro, enviar, avisarActividad, valorar };
}
