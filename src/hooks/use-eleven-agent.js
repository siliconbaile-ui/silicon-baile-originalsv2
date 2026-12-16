import { useLayoutEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { cargarAdjuntoPrivadoLya, cerrarAgente, iniciarAgente, sesionSalon } from '@/lib/agente.functions';
import { abrirMicrofono, aislarAudio, avisarActividadVoz, crearAltavoz, enviarMuestraVoz, reproducirVoz, volverAlMicrofono } from '@/lib/agent-audio';
import { ejecutarHerramientaLya } from '@/lib/lya-tools.functions';
import { useAuth } from '@/lib/AuthContext';
import { responderHerramientaLya } from '@/lib/lya-turno-herramienta';
import { MAX_LYA_ARCHIVOS_LLAMADA, MAX_LYA_ARCHIVOS_TURNO, turnoLya } from '@/lib/lya-chat';
import { contextualizarDuo, vozDeEvento } from '@/lib/salon-voz';

export function useElevenAgent() {
  const { user } = useAuth();
  const iniciar = useServerFn(iniciarAgente);
  const duo = useServerFn(sesionSalon);
  const [voz, elegirVoz]=useState('lya');
  const nivel=useRef(()=>sesion.current?.altavoz?.nivel?.()||0);
  const cerrar = useServerFn(cerrarAgente);
  const ejecutar = useServerFn(ejecutarHerramientaLya);
  const cargar = useServerFn(cargarAdjuntoPrivadoLya);
  const [estado, setEstado] = useState('idle');
  const [inicio, setInicio] = useState(null);
  const [error, setError] = useState('');
  const [mensajes, setMensajes] = useState([]);
  const [muted, setMuted] = useState(false);
  const [escucha, setEscucha] = useState(null);
  const [hablando, setHablando] = useState(false);
  const [eventoAudible, setEventoAudible] = useState(null);
  const [fuentes, setFuentes] = useState([]);
  const [lecturaPodcast, setLecturaPodcast] = useState(null);
  const [herramienta, setHerramienta] = useState(null);
  const [archivosDisponibles, setArchivosDisponibles] = useState(false);
  const sesion = useRef(null);

  const terminar = (final = 'terminada') => {
    const s = sesion.current; if (!s) return;
    sesion.current = null;
    setEventoAudible(null);
    s.abort.abort();
    clearTimeout(s.maximo); clearInterval(s.timer); s.altavoz?.callar(); s.mic?.cerrar(); s.ws?.close(); s.mic?.ctx.close();
    if (s.conversationId) cerrar({ data: { conversation_id: s.conversationId } }).catch(() => {});
    setEscucha(null); setMuted(false); setInicio(null); setArchivosDisponibles(false); setHablando(false); setHerramienta(null); setEstado(final);
  };

  const responderHerramienta = (s, evento) => responderHerramientaLya(s, evento, {
    vigente: () => sesion.current === s && s.listo,
    ejecutar, actividad: setHerramienta, mostrarFuentes: (lista, lectura) => { setFuentes(lista); setLecturaPodcast(lectura); },
  });

  const empezar = async consentimiento => {
    if (sesion.current || !user?.id) return;
    setEstado('conectando'); setError(''); setMensajes([]); setMuted(false); setFuentes([]); setLecturaPodcast(null);
    const s = { usos: 0, ocupada: false, abort: new AbortController(), archivos: new WeakMap(), cargas: 0 };
    sesion.current = s;
    try {
      const doble=consentimiento.accion==='llamar';
      s.voz=doble?'duo':'lya';
      elegirVoz(s.voz);
      const r = await (doble?duo:iniciar)({ data: consentimiento });
      if (sesion.current !== s) return;
      if (!r.disponible) { sesion.current = null; setError(r.motivo || 'La sesión de voz no está verificada. Vuelve a comprobar la configuración.'); return setEstado('error'); }
      if(doble && r.voz!=='duo') throw new Error('No se verificó la sesión del dúo.');
      if(doble)s.maximo=setTimeout(()=>{if(sesion.current===s)terminar();},120000);
      s.herramientas = r.herramientas && consentimiento.probar_herramientas;
      s.lecturaDiferida = r.lecturaDiferida;
      s.adjuntos = r.adjuntos;
      s.mic = await abrirMicrofono(chunk => enviarMuestraVoz(s, chunk));
      if (sesion.current !== s) { s.mic.cerrar(); void s.mic.ctx.close(); return; }
      s.altavoz = crearAltavoz(s.mic.ctx);
      s.timer = setInterval(() => {
        setHablando(s.altavoz.hablando());
        if (doble) setEventoAudible(s.altavoz.evento());
      }, 100);
      s.ws = new WebSocket(r.signed_url);
      s.ws.onopen = () => s.ws.send(JSON.stringify({ type: 'conversation_initiation_client_data', dynamic_variables: r.variables }));
      s.ws.onmessage = e => {
        if (sesion.current !== s || typeof e.data !== 'string') return;
        let m;
        try { m = JSON.parse(e.data); } catch { return; }
        if (!m || typeof m.type !== 'string') return;
        if (m.type === 'conversation_initiation_metadata') {
          if (s.listo) return;
          s.conversationId = m.conversation_initiation_metadata_event?.conversation_id;
          s.listo = true;
          try { contextualizarDuo(s); }
          catch {
            setError('No se pudo confirmar el reparto de Lya y Alfi. Vuelve a llamar.');
            terminar('error');
            return;
          }
          setInicio(Date.now());
          setArchivosDisponibles(Boolean(s.adjuntos && s.adjuntos.id === s.conversationId));
          setEstado('en_llamada');
        }
        else if (m.type === 'audio') reproducirVoz(s, m.audio_event.audio_base_64, m.audio_event.event_id);
        else if (m.type === 'interruption') { s.altavoz.callar(); setHablando(false); setEventoAudible(null); }
        else if (m.type === 'ping') s.ws.send(JSON.stringify({ type: 'pong', event_id: m.ping_event.event_id }));
        else if (m.type === 'agent_response') {
          const respuesta = m.agent_response_event;
          if (typeof respuesta?.agent_response !== 'string') return;
          setMensajes(v => {
            if (respuesta.event_id != null && v.some(x=>x.quien==='agente' && x.evento===respuesta.event_id)) return v;
            return [...v, { quien:'agente', texto:respuesta.agent_response, evento:respuesta.event_id }];
          });
        }
        else if (m.type === 'user_transcript') {
          const texto = m.user_transcription_event.user_transcript;
          if (s.pendienteEco?.texto === texto && Date.now() - s.pendienteEco.cuando < 5000) { s.pendienteEco = null; return; }
          s.pendienteEco = null;
          setMensajes(v => [...v, { quien: 'tu', texto }]);
        }
        else if (m.type === 'client_tool_call' && !doble) responderHerramienta(s, m.client_tool_call);
      };
      s.ws.onerror = () => {
        if (sesion.current !== s) return;
        const nombre=doble?'Lya y Alfi':'Lya';
        setError((s.listo ? 'Se interrumpió la conexión con ' : 'No se pudo conectar con ')+nombre+'.');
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
    const s = sesion.current;
    const track = s?.mic?.stream.getAudioTracks()[0];
    if (s?.escucha || !track || track.readyState === 'ended') return;
    track.enabled = !track.enabled; setMuted(!track.enabled);
  };

  const aislarEscucha = () => {
    const id = aislarAudio(sesion.current);
    if (!id) return false;
    setEscucha(id); setMuted(true); setHablando(false);
    return true;
  };

  const volverAVoz = () => {
    const s = sesion.current;
    if (!volverAlMicrofono(s, escucha)) return false;
    setEscucha(null);
    setMuted(!s.mic.stream.getAudioTracks()[0]?.enabled);
    return true;
  };

  const enviar = async (texto, archivos) => {
    const s = sesion.current;
    const disponible = () => sesion.current === s && s?.listo && s.ws.readyState === WebSocket.OPEN;
    if (!disponible()) throw new Error('Entra en la llamada para enviar.');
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

  const avisarActividad = () => avisarActividadVoz(sesion.current);

  const valorar = (evento, voto) => {
    const s = sesion.current;
    if (!s?.listo || s.ws.readyState !== WebSocket.OPEN || !Number.isInteger(evento)) return false;
    s.ws.send(JSON.stringify({ type: 'feedback', event_id: evento, score: voto }));
    return true;
  };

  useLayoutEffect(() => {
    // No mostrar al siguiente usuario la transcripción ni las fuentes de la cuenta anterior.
    setMensajes([]); setFuentes([]); setLecturaPodcast(null); setError(''); setEstado('idle'); setMuted(false);
    const salir = () => terminar();
    window.addEventListener('pagehide', salir);
    return () => { window.removeEventListener('pagehide', salir); terminar(); };
  }, [user?.id]);

  return { estado, inicio, error, mensajes, muted, hablando, fuentes, lecturaPodcast, herramienta, archivosDisponibles,
    empezar, voz, vozAudible:vozDeEvento(voz,mensajes,eventoAudible), nivel:nivel.current, colgar: () => terminar(), alternarMicro, enviar, avisarActividad, valorar,
    escuchaPrivada: Boolean(escucha), aislarEscucha, volverAVoz };
}
