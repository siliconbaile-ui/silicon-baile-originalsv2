import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { cerrarAgente, iniciarAgente } from '@/lib/agente.functions';
import { aBase64, abrirMicrofono, crearAltavoz } from '@/lib/agent-audio';
import { ejecutarHerramientaLya } from '@/lib/lya-tools.functions';
import { LYA_TOOL } from '@/lib/lya-tools';

export function useElevenAgent() {
  const iniciar = useServerFn(iniciarAgente);
  const cerrar = useServerFn(cerrarAgente);
  const ejecutar = useServerFn(ejecutarHerramientaLya);
  const [estado, setEstado] = useState('idle');
  const [error, setError] = useState('');
  const [mensajes, setMensajes] = useState([]);
  const [muted, setMuted] = useState(false);
  const [hablando, setHablando] = useState(false);
  const [fuentes, setFuentes] = useState([]);
  const [herramienta, setHerramienta] = useState(null);
  const sesion = useRef(null);

  const terminar = (final = 'terminada') => {
    const s = sesion.current; if (!s) return;
    sesion.current = null;
    clearInterval(s.timer); s.altavoz?.callar(); s.mic?.cerrar(); s.ws?.close(); s.mic?.ctx.close();
    if (s.conversationId) cerrar({ data: { conversation_id: s.conversationId } }).catch(() => {});
    setHablando(false); setHerramienta(null); setEstado(final);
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
        resultado = await ejecutar({ data: { nombre, parametros } });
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
    const s = { usos: 0, ocupada: false }; sesion.current = s;
    try {
      const r = await iniciar({ data: consentimiento });
      if (sesion.current !== s) return;
      if (!r.disponible) { sesion.current = null; setError(r.motivo); return setEstado('error'); }
      s.herramientas = r.herramientas;
      s.mic = await abrirMicrofono(chunk => { if (s.ws?.readyState === 1 && s.listo) s.ws.send(JSON.stringify({ user_audio_chunk: aBase64(chunk) })); });
      if (sesion.current !== s) return s.mic.cerrar();
      s.altavoz = crearAltavoz(s.mic.ctx);
      s.timer = setInterval(() => setHablando(s.altavoz.hablando()), 200);
      s.ws = new WebSocket(r.signed_url);
      s.ws.onopen = () => s.ws.send(JSON.stringify({ type: 'conversation_initiation_client_data', dynamic_variables: r.variables }));
      s.ws.onmessage = e => {
        const m = JSON.parse(e.data);
        if (m.type === 'conversation_initiation_metadata') { s.conversationId = m.conversation_initiation_metadata_event?.conversation_id; s.listo = true; setEstado('en_llamada'); }
        else if (m.type === 'audio') s.altavoz.reproducir(m.audio_event.audio_base_64);
        else if (m.type === 'interruption') s.altavoz.callar();
        else if (m.type === 'ping') s.ws.send(JSON.stringify({ type: 'pong', event_id: m.ping_event.event_id }));
        else if (m.type === 'agent_response') setMensajes(v => [...v, { quien: 'agente', texto: m.agent_response_event.agent_response }]);
        else if (m.type === 'user_transcript') setMensajes(v => [...v, { quien: 'tu', texto: m.user_transcription_event.user_transcript }]);
        else if (m.type === 'client_tool_call') responderHerramienta(s, m.client_tool_call);
      };
      s.ws.onerror = () => { setError('No se pudo conectar con el agente. Intenta de nuevo.'); terminar('error'); };
      s.ws.onclose = () => terminar('terminada');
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

  useEffect(() => {
    const salir = () => terminar();
    window.addEventListener('pagehide', salir);
    return () => { window.removeEventListener('pagehide', salir); terminar(); };
  }, []);

  return { estado, error, mensajes, muted, hablando, fuentes, herramienta, empezar, colgar: () => terminar(), alternarMicro };
}
