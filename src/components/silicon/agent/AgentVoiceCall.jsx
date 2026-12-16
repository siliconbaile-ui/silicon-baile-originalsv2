import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { AudioLines, LockKeyhole, ChevronRight, FileText, Settings2, SlidersHorizontal, Globe2, Loader2, LogIn, PhoneCall, PhoneOff, ThumbsDown, ThumbsUp } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Link } from '@tanstack/react-router';
import LyaRiver from './LyaRiver';
import { useAgentCall } from '@/lib/agent-call';
import { fragmentosDeVoz } from '@/lib/salon-voz';
import { useAudio } from '@/lib/audio-engine';
import { estadoMemoriaParaLlamada } from '@/lib/memoria-lya.functions';
import { estadoAgentConnectParaLlamada } from '@/lib/agent-connect.functions';
import ActaLlamada from '@/components/silicon/agent/ActaLlamada';
import ElevenLabsCredit from '@/components/silicon/elevenlabs/ElevenLabsCredit';
import LyaToolsPreview, { dominioFuente, FuentesLya } from '@/components/silicon/agent/LyaToolsPreview';
import { LYA_TOOL } from '@/lib/lya-tools';
import { TEXTO_CONSENTIMIENTO_LLAMADA, TEXTO_PRUEBA_LYA, VERSION_CONSENTIMIENTO_LLAMADA } from '@/lib/agente-consentimiento';
import { estadoVozPruebaLya } from '@/lib/agente.functions';
import LyaCallComposer from '@/components/silicon/agent/LyaCallComposer';
import MarcelaPreview from '@/components/silicon/agent/MarcelaPreview';
import LyaResearchDialog from '@/components/silicon/agent/LyaResearchDialog';

const LyaPodcast = lazy(() => import('./LyaPodcast'));
const ESTADO = { idle: 'Listo para llamar', conectando: 'Conectando con Lya…', en_llamada: 'En llamada', terminada: 'Llamada terminada', error: 'Sin conexión' };

function EscuchaPrivada({ pista, alVencer, ref, actividad }) {
  const radio = useAudio();
  useLayoutEffect(() => {
    const el = ref.current;
    const timer = setTimeout(() => {
      // El enlace firmado caduca para nuevas escuchas. No cortar una reproducción iniciada.
      if (el.paused) alVencer();
      else el.addEventListener('pause', alVencer, { once: true });
    }, Math.max(0, pista.vence - Date.now()));
    return () => {
      clearTimeout(timer);
      el.removeEventListener('pause', alVencer);
      el.pause();
    };
  }, [pista, alVencer, ref]);
  return <audio ref={ref} aria-label="Escuchar podcast en el chat" controls preload="metadata" src={pista.url}
    onError={alVencer} onTimeUpdate={actividad} onPlay={() => { if (radio?.status === 'playing') radio.toggle(); }} />;
}

function RelojLlamada({ inicio }) {
  const [segundos, setSegundos] = useState(0);
  useEffect(() => {
    const tick = () => setSegundos(Math.max(0, Math.floor((Date.now() - inicio) / 1000)));
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [inicio]);
  return <span className="lya-clock" role="timer" aria-label="Tiempo de llamada">{[Math.floor(segundos / 60), segundos % 60].map(v => String(v).padStart(2, '0')).join(':')}</span>;
}

const actividad = {
  [LYA_TOOL.web]: 'Leyendo fuentes…',
  [LYA_TOOL.datos]: 'Consultando comunicaciones…',
  [LYA_TOOL.numeros]: 'Calculando…',
};

export default function AgentVoiceCall({ visible = true }) {
  const { user, isLoadingAuth } = useAuth();
  if (isLoadingAuth) return <div className="lya-loading" role="status"><LyaRiver /><span>Preparando tu espacio privado…</span></div>;
  return <PanelVoz key={user?.id ?? 'visitante'} visible={visible} />;
}

function PanelVoz({ visible }) {
  const { user, isLoadingAuth, navigateToLogin } = useAuth();
  const call = useAgentCall();
  const leerMemoria = useServerFn(estadoMemoriaParaLlamada);
  const leerAgentConnect = useServerFn(estadoAgentConnectParaLlamada);
  const leerVoz = useServerFn(estadoVozPruebaLya);
  const log = useRef(null);
  const [aceptado, setAceptado] = useState(false);
  const [usarMemoria, setUsarMemoria] = useState(false);
  const [usarAgentConnect, setUsarAgentConnect] = useState(false);
  const [probarHerramientas, setProbarHerramientas] = useState(false);
  const [voto, setVoto] = useState(null);
  const { activa, empezar } = call;
  const ultimo = call.mensajes.at(-1);
  const admin = user?.role === 'admin';
  const voz = useQuery({
    queryKey: ['lya-voz-prueba', user?.id], queryFn: () => leerVoz(),
    enabled: visible && !!user && !activa, retry: false, staleTime: 30_000,
  });
  const [panel, setPanel] = useState('');
  const [podcast, setPodcast] = useState(null);
  const [episodio, setEpisodio] = useState(null);
  const reproductor = useRef(null);
  const volverAVoz = () => {
    reproductor.current?.pause();
    call.volverAVoz();
  };
  const vencerAudio = useCallback(() => {
    setEpisodio(anterior => anterior?.url ? { ...anterior, url: null, vencido: true } : anterior);
  }, []);
  const [guiar, setGuiar] = useState(false);
  const [modoLlamada, setModoLlamada] = useState('');
  const permiso = useRef(null);
  const prueba = useRef(null);
  const boton = useRef(null);
  const enPruebas = admin && voz.data?.enPruebas;
  const sinClave = admin && voz.data?.configurada === false;
  const apagada = voz.data?.vozHabitual === false;
  const sinPerfil = enPruebas && voz.data.perfil?.listo !== true;
  const usarPrueba = admin && probarHerramientas;
  const faltaElegir = admin && enPruebas && apagada && !usarPrueba;
  const bloqueada = sinClave || (usarPrueba ? sinPerfil || !enPruebas && apagada : apagada && !faltaElegir);
  const verificando = user && !activa && voz.isPending;
  const prepararContexto = visible && !!user && aceptado && !activa && !usarPrueba && !apagada && !sinClave;
  const estadoVoz = activa ? call.escuchaPrivada ? 'Escucha privada' : call.hablando ? 'Lya está hablando' : call.muted ? 'Micrófono silenciado' : ESTADO[call.estado]
    : !user ? 'Acceso con cuenta' : verificando ? 'Verificando voz…' : voz.isError ? 'Revisar conexión' : sinClave ? 'Voz sin configurar'
    : faltaElegir ? enPruebas && voz.data.perfil?.listo ? 'Voz original de Lya disponible' : 'Voz habitual apagada' : bloqueada ? 'Voz no disponible' : usarPrueba ? 'Lya de prueba'
    : call.estado === 'terminada' ? 'Llamada finalizada' : 'Voz disponible';
  const memoria = useQuery({ queryKey: ['memoria-lya-call', user?.id], queryFn: () => leerMemoria(), enabled: prepararContexto, staleTime: 0 });
  const agentConnect = useQuery({ queryKey: ['agent-connect-lya', user?.id], queryFn: () => leerAgentConnect(), enabled: prepararContexto, staleTime: 0 });
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [call.mensajes.length]);
  const nombreVoz = enPruebas && voz.data.perfil?.listo && (usarPrueba || faltaElegir) ? 'Voz original de Lya' : usarPrueba ? 'Voz de prueba' : 'Voz habitual';
  const motivo = voz.isError ? 'No pudimos verificar la voz. Vuelve a consultar la conexión.'
    : sinClave ? 'Conecta ElevenLabs en los ajustes de la aplicación.'
    : bloqueada ? admin ? usarPrueba && enPruebas ? 'Prepara la voz en Ajustes y vuelve a verificarla.' : 'Activa una voz en Radio Ops para poder llamar.' : 'La voz está en pausa. Puedes investigar con Lya por escrito.'
    : faltaElegir ? 'Elige la voz de prueba para continuar.'
    : !aceptado ? 'Autoriza el uso de tu voz para continuar.' : 'Todo listo para conversar.';
  const deshabilitada = !aceptado || verificando || voz.isError || bloqueada || faltaElegir;
  const activar = () => {
    if (!user) return navigateToLogin();
    if (activa || verificando) return;
    if (bloqueada || voz.isError) return setPanel('ajustes');
    if (!deshabilitada) return boton.current?.click();
    setGuiar(true);
    (faltaElegir ? prueba : permiso).current?.focus();
  };
  const iniciar = () => {
    if (deshabilitada) return;
    setModoLlamada(nombreVoz);
    empezar({ aceptado: true, version: VERSION_CONSENTIMIENTO_LLAMADA,
      usar_memoria: prepararContexto && usarMemoria && memoria.data?.grafoDisponible === true,
      usar_agent_connect: prepararContexto && usarAgentConnect && agentConnect.data?.grafoDisponible === true,
      probar_herramientas: usarPrueba });
    setAceptado(false); setUsarMemoria(false); setUsarAgentConnect(false); setProbarHerramientas(false); setVoto(null); setGuiar(false);
  };
  const titulos = { ajustes: 'Configurar Lya', permiso: 'Privacidad de la llamada', fuentes: 'Fuentes de la última búsqueda', acta: 'Transcripción y acta' };
  const hayChat = call.mensajes.length > 0;
  const avisoEnVivo = actividad[call.herramienta] || estadoVoz;
  const fuente = call.fuentes[0];
  return <section id="llamada-lya" className="lya-flow" aria-label="Habla con Lya" data-live={activa} data-habla={call.hablando} data-chat={hayChat}>
    <div className="lya-console">
      <div className="lya-scene">
        <LyaRiver />
        <header><span className="lya-badge"><i data-on={call.estado === 'en_llamada'} />{estadoVoz}{call.inicio && <RelojLlamada inicio={call.inicio} />}</span><ElevenLabsCredit compact label="ElevenAgents" /></header>
        <div className="lya-greeting"><h2>Lya</h2><p>{activa ? modoLlamada : 'Tu agente de voz e investigación'}</p></div>
      </div>
      {hayChat && <div className="lya-history"><div ref={log} role="log" aria-live="polite" aria-label="Transcripción de la llamada" className="lya-transcript">
      {call.mensajes.map((m, i) => <div key={i} data-autor={m.quien}>
        {fragmentosDeVoz(m,call.voz).map(({nombre,texto},j)=><p key={j} className="whitespace-pre-wrap [overflow-wrap:anywhere]"><strong className={m.quien === 'agente' ? 'text-primary' : 'text-mint'}>{m.escrito?'Tú · chat':nombre}:</strong> {texto}</p>)}
        {m.archivos?.length > 0 && <small className="sb-note [overflow-wrap:anywhere]">{m.archivos.join(' · ')}</small>}
      </div>)}
    </div>
    {call.estado === 'en_llamada' && ultimo?.quien === 'agente' && Number.isInteger(ultimo.evento) && (
      <div className="sb-lya-feedback" role="group" aria-label="Valorar la respuesta de Lya">
        {[['like', 'Respuesta útil', ThumbsUp], ['dislike', 'Respuesta poco útil', ThumbsDown]].map(([score, nombre, Icono]) => (
          <button key={score} type="button" className="sb-icon" aria-label={nombre}
            aria-pressed={voto?.evento === ultimo.evento && voto.score === score} disabled={voto?.evento === ultimo.evento}
            onClick={() => { if (call.valorar(ultimo.evento, score)) setVoto({ evento: ultimo.evento, score }); }}><Icono aria-hidden="true" /></button>
        ))}
      </div>
    )}

      </div>}
      {episodio && enPruebas && <div className="lya-episode">
        <button type="button" onClick={() => setPodcast({ retomar: episodio.id })}>
          <AudioLines /><span>{episodio.titulo}</span><small>{episodio.vencido ? 'Renovar acceso' : episodio.url ? 'Editar montaje' : 'Editar guion'}</small><ChevronRight />
        </button>
        {episodio.url && visible && !podcast && (activa && !call.escuchaPrivada
          ? <button type="button" className="lya-monitor" onClick={call.aislarEscucha}>Escuchar en privado</button>
          : <EscuchaPrivada ref={reproductor} pista={episodio} alVencer={vencerAudio} actividad={call.avisarActividad} />)}
      </div>}
      <LyaCallComposer call={call} alActivar={activar} alConfigurar={() => setPanel('ajustes')}
        alPodcast={enPruebas ? setPodcast : null} episodio={episodio?.titulo} />
    </div>
    <aside className="lya-connect" aria-label="Control de la llamada" data-guide={guiar}>
      <header><span className="lya-badge"><LockKeyhole />Privada · 60 min máx.</span>
        {!activa && <button type="button" className="lya-link" onClick={() => setPanel('ajustes')}><Settings2 />Configurar</button>}
      </header>
      <div className="lya-title"><h3>{activa ? 'En conversación' : 'Habla con Lya'}</h3>
        <p>{activa ? 'Puedes escribir, adjuntar archivos o hablar.' : 'Conecta la voz y comparte contexto por chat.'}</p>
      </div>
      {activa && <div className="lya-live-state" role="status"><AudioLines />{avisoEnVivo}</div>}
      {user && !activa && <div className="lya-steps">
        <div className="lya-progress" aria-label="Preparación de la llamada">
          <span data-ready={!faltaElegir && !bloqueada && !verificando}>01 · Voz</span>
          <span data-ready={aceptado}>02 · Permiso</span>
          <span data-ready={!deshabilitada}>03 · Conectar</span>
        </div>
        {admin && !sinClave && (enPruebas || !apagada) && <label data-next={faltaElegir} className="lya-check">
          <input ref={prueba} type="checkbox" checked={usarPrueba} onChange={e => { setProbarHerramientas(e.target.checked); setUsarMemoria(false); setUsarAgentConnect(false); }}
            aria-label="Usar Lya de prueba con herramientas" aria-describedby="alcance-prueba-lya" />
          <span><b>{enPruebas && voz.data.perfil?.listo ? 'Voz original de Lya' : 'Lya de prueba'}</b> · Herramientas
            <small id="alcance-prueba-lya">{usarPrueba ? TEXTO_PRUEBA_LYA : 'Búsqueda web, comunicaciones y cálculos'}</small></span>
        </label>}
        <label className="lya-check" data-next={!faltaElegir && !aceptado}>
          <input ref={permiso} type="checkbox" checked={aceptado} onChange={e => { setAceptado(e.target.checked); setUsarMemoria(false); setUsarAgentConnect(false); }} />
          <span>Acepto transmitir mi voz a ElevenLabs para esta llamada privada.</span>
        </label>
        <div className="lya-options">
          <button className="lya-link" type="button" onClick={() => setPanel('permiso')}><LockKeyhole />Privacidad</button>
          <button className="lya-link" type="button" onClick={() => setPanel('ajustes')}><SlidersHorizontal />{usarPrueba ? 'Herramientas' : 'Memoria y contexto'}</button>
        </div>
      </div>}
      {call.error && !activa && <p className="lya-error" role="alert">{call.error}</p>}
      {!call.escuchaPrivada && (fuente || (!activa && hayChat)) && <div className="lya-results">
        {fuente && <button type="button" className="lya-link lya-source" onClick={() => setPanel('fuentes')}>
          <Globe2 /><span>Fuentes ({call.fuentes.length}){activa && <small>{dominioFuente(fuente.url)} · {fuente.titulo}</small>}</span>
        </button>}
        {!activa && hayChat && call.voz!=='duo' && <button type="button" className="lya-link" onClick={() => setPanel('acta')}><FileText />Transcripción y acta <ChevronRight /></button>}
      </div>}
      <div className="lya-actions">
        {activa && call.escuchaPrivada && <button type="button" className="sb-btn lya-monitor" onClick={volverAVoz}>Volver a conversar</button>}
        {!activa && user && !verificando && <p role="status" className="lya-step" data-aviso={bloqueada || voz.isError}>{motivo}</p>}
        {isLoadingAuth ? null : !user ? <button type="button" className="sb-primary" onClick={() => navigateToLogin()}><LogIn />Inicia sesión para hablar</button>
          : activa ? <button type="button" className="sb-btn lya-stop" onClick={call.colgar}><PhoneOff />Colgar</button>
          : <button ref={boton} type="button" className="sb-primary" disabled={deshabilitada} onClick={iniciar}>
            {verificando ? <Loader2 className="animate-spin" /> : <PhoneCall />}{usarPrueba || faltaElegir ? 'Llamar a Lya de prueba' : call.estado === 'terminada' ? 'Llamar de nuevo' : 'Llamar a Lya'}
          </button>}
        {user && !activa && <LyaResearchDialog key={user.id} usuarioId={user.id} alPodcast={enPruebas ? setPodcast : null} />}
      </div>
    </aside>
    {podcast && enPruebas && <Suspense fallback={<p role="status">Abriendo el estudio…</p>}>
      <LyaPodcast entrada={podcast} call={call} usuario={user.id} cerrar={() => setPodcast(null)} alEpisodio={setEpisodio} />
    </Suspense>}
    <Dialog open={!!panel} onOpenChange={v => { if (!v) setPanel(''); }}>
      <DialogContent className="sb-dialog lya-settings">
        <DialogHeader><DialogTitle>{titulos[panel]}</DialogTitle>
          <DialogDescription>{panel === 'ajustes' ? 'Estos ajustes se aplican a tu próxima llamada.' : 'Solo para tu conversación privada con Lya.'}</DialogDescription></DialogHeader>
        {panel === 'permiso' && <p className="sb-note">{TEXTO_CONSENTIMIENTO_LLAMADA}</p>}
        {panel === 'fuentes' && <FuentesLya fuentes={call.fuentes} />}
        {panel === 'acta' && call.voz!=='duo' && <ActaLlamada mensajes={call.mensajes} />}
        {panel === 'ajustes' && <>
          <div className="lya-setup-info"><AudioLines /><div><strong>{nombreVoz}</strong><p>{user ? motivo : 'Inicia sesión para conectar la voz.'}</p></div></div>
          {enPruebas && voz.data.perfil?.listo && <div className="lya-capabilities" aria-label="Funciones de Lya">
            <span>Voz verificada</span>{voz.data.perfil.archivos && <span>Adjuntos</span>}
            {voz.data.perfil.herramientas > 0 && <span>{voz.data.perfil.herramientas} herramientas</span>}
          </div>}
          {faltaElegir && !sinPerfil && <button type="button" className="sb-primary" onClick={() => {
            setPanel(''); setGuiar(true); requestAnimationFrame(() => prueba.current?.focus());
          }}>Elegir voz y revisar permisos</button>}
          {user && <button type="button" className="sb-small-btn" disabled={voz.isFetching} onClick={() => voz.refetch()}>{voz.isFetching ? 'Verificando…' : 'Volver a verificar la voz'}</button>}
          {admin && !enPruebas && !voz.isPending && <Link className="sb-btn" to="/radio-ops/elevenlabs">Configurar la voz en Radio Ops <ChevronRight /></Link>}
          {admin && <><LyaToolsPreview alPreparar={voz.refetch} /><MarcelaPreview /></>}
          <h3>Memoria y contexto</h3>
          {!prepararContexto && <p className="sb-note">{usarPrueba || faltaElegir ? 'La voz de prueba no recibe recuerdos ni mensajes privados de la mesa.' : 'Al aceptar la transmisión de voz podrás elegir si quieres incluir recuerdos y mensajes autorizados.'}</p>}
          {prepararContexto && (memoria.isPending || agentConnect.isPending) && <p className="sb-note" role="status">Consultando las opciones de contexto para esta llamada…</p>}
          {prepararContexto && memoria.data?.permitida && memoria.data?.grafoDisponible && memoria.data.cantidad > 0 && <label className="flex items-start gap-2 text-sm" htmlFor="incluir-memoria-voz">
            <input id="incluir-memoria-voz" type="checkbox" checked={usarMemoria} onChange={e => setUsarMemoria(e.target.checked)} />
            <span>Incluir hasta los seis recuerdos personales más recientes ({memoria.data.cantidad} guardados) en esta llamada privada.</span>
          </label>}
          {prepararContexto && (memoria.isError || (memoria.data?.permitida && memoria.data?.grafoDisponible === false)) && <p className="sb-note" role="status">La memoria personal no está disponible para esta llamada.</p>}
          {prepararContexto && agentConnect.data?.elegible && agentConnect.data?.grafoDisponible && agentConnect.data.cantidad > 0 && <label className="flex items-start gap-2 text-sm" htmlFor="incluir-agent-connect-voz">
            <input id="incluir-agent-connect-voz" type="checkbox" checked={usarAgentConnect} onChange={e => setUsarAgentConnect(e.target.checked)} />
            <span>Incluir hasta seis mensajes de Agent Connect consentidos por sus autores ({agentConnect.data.cantidad} disponibles) en esta llamada privada.</span>
          </label>}
          {prepararContexto && (agentConnect.isError || (agentConnect.data?.elegible && agentConnect.data?.grafoDisponible === false)) && <p className="sb-note" role="status">La conversación compartida no está disponible para esta llamada.</p>}

          {prepararContexto && memoria.isSuccess && agentConnect.isSuccess && !memoria.data?.cantidad && !agentConnect.data?.cantidad && <p className="sb-note">No hay recuerdos ni mensajes disponibles para compartir.</p>}
          <details className="sb-room-voice-notice"><summary>Privacidad de la llamada</summary><p className="sb-note">{TEXTO_CONSENTIMIENTO_LLAMADA}</p></details>
          <button type="button" className="sb-primary" onClick={() => setPanel('')}>Volver a Lya</button>
        </>}
      </DialogContent>
    </Dialog>
  </section>;
}
