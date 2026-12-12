import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, AudioLines, BookOpen, Check, ChevronRight, FilePenLine, Headphones, Loader2, Mic, MicOff, PhoneOff, Search } from 'lucide-react';
import { IconoAgentConnect, IconoPodcast } from './IconosEstudio';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { listaPanelPodcastLya, crearGuionPodcastLya, guardarPodcastLya } from '@/lib/lya-podcast.functions';
import { listarInvestigacionesLya } from '@/lib/lya-investigacion.functions';
import { ejecutarHerramientaLya } from '@/lib/lya-tools.functions';
import { LYA_TOOL } from '@/lib/lya-tools';
import { EditorPodcastLya } from '@/components/silicon/podcast/EstudioBloques';
import { dominioFuente } from './LyaToolsPreview';
import './lya-podcast.css';

const pasos = ['Investigar', 'Enfoque', 'Guion', 'Estudio'];
const conPasaje = fuente => fuente.extracto?.trim() && fuente.tipo !== 'titular' && dominioFuente(fuente.url);

function ControlesLlamada({ call, estudio, reproductores }) {
  const privada = call.escuchaPrivada;
  const [fallo, setFallo] = useState(false);
  const cambiar = () => {
    if (privada) {
      reproductores.current?.detener();
      call.volverAVoz();
    } else setFallo(!call.aislarEscucha());
  };
  return <div className="lp-live" data-private={privada}>
    <div role="group" aria-label="Llamada con Lya">
      <span role="status"><IconoAgentConnect />{privada ? 'Lya en pausa' : call.hablando ? 'Lya habla' : 'En llamada'}</span>
      {(estudio || privada) && <button className="lp-monitor" type="button" onClick={cambiar} disabled={call.estado !== 'en_llamada'}>
        {privada ? <Mic /> : <Headphones />}{privada ? 'Volver a conversar' : 'Escuchar en privado'}
      </button>}
      {!privada && <button type="button" onClick={call.alternarMicro} aria-pressed={call.muted}
        aria-label={call.muted ? 'Activar micrófono' : 'Silenciar micrófono'}>{call.muted ? <MicOff /> : <Mic />}</button>}
      <button type="button" aria-label="Colgar" onClick={call.colgar}><PhoneOff /></button>
    </div>
    {fallo && !privada ? <small role="alert">No pude aislar el audio. Comprueba la conexión.</small> : privada
      ? <small>Micrófono y voz de Lya en silencio. La llamada sigue conectada.</small>
      : estudio && <small>Usa la escucha privada para oír las frases sin que entren en la llamada.</small>}
  </div>;
}

function Fuentes({ lista }) {
  return <ol className="lp-sources">{lista.map((f, i) => <li key={f.url + i}>
    <span>{i + 1}</span>
    <div><a href={f.url} target="_blank" rel="noreferrer">{f.titulo} ↗</a>
      <small>{dominioFuente(f.url)}</small>
      {f.extracto && <details><summary>Leer extracto</summary><p>{f.extracto}</p></details>}
    </div>
  </li>)}</ol>;
}

function Opcion({ icon: Icono, nombre, detalle, elegir }) {
  return <button type="button" className="lp-item" onClick={elegir}>
    <Icono /><span>{nombre}<small>{detalle}</small></span><ChevronRight />
  </button>;
}

export default function LyaPodcast({ usuario, entrada, call, cerrar, alEpisodio }) {
  const consultar = useServerFn(listaPanelPodcastLya);
  const historial = useServerFn(listarInvestigacionesLya);
  const investigar = useServerFn(ejecutarHerramientaLya);
  const redactar = useServerFn(crearGuionPodcastLya);
  const persistir = useServerFn(guardarPodcastLya);
  const cache = useQueryClient();
  const panel = useQuery({ queryKey: ['lya-produccion', usuario], queryFn: () => consultar(), retry: false, gcTime: 0, refetchOnWindowFocus: false });
  const lista = useQuery({ queryKey: ['lya-investigaciones', usuario], queryFn: () => historial(), retry: false, refetchOnWindowFocus: false });
  const [tema, setTema] = useState(entrada.tema || '');
  const [lectura, setLectura] = useState(entrada.investigacion || null);
  const [extension, setExtension] = useState('breve');
  const [destino, setDestino] = useState(null);
  const [indicaciones, setIndicaciones] = useState('');
  const [acepto, setAcepto] = useState(false);
  const [propuesta, setPropuesta] = useState(null);
  const [elegido, setElegido] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const [cambios, setCambios] = useState(false);
  const [salir, setSalir] = useState(false);
  const [limpieza, setLimpieza] = useState(false);
  const [audio, setAudio] = useState(null);
  const contenedor = useRef(null);
  const bloqueo = useRef(false);
  const [retomar, setRetomar] = useState(entrada.retomar);
  const capitulo = elegido || panel.data?.capitulos.find(c => c.id === retomar);
  const items = lista.data?.investigaciones?.filter(i => i.estado === 'completada' && i.fuentes?.some(conPasaje)) || [];
  const paso = capitulo ? 3 : propuesta ? 2 : lectura ? 1 : 0;
  const enEstudio = paso === 3;
  const reproductores = useRef(null);
  const actividad = useRef(call.avisarActividad);
  useEffect(() => { actividad.current = call.avisarActividad; }, [call.avisarActividad]);
  useEffect(() => {
    if (!call.activa || !ocupado) return;
    actividad.current();
    const timer = setInterval(() => actividad.current(), 5200);
    return () => clearInterval(timer);
  }, [call.activa, ocupado]);
  const pasar = () => {
    setError(''); setAcepto(false);
    if (contenedor.current) contenedor.current.scrollTop = 0;
  };
  const elegir = item => { pasar(); setLectura(item); setPropuesta(null); };
  const abrir = c => {
    pasar(); setElegido(c); setPropuesta(null); setLectura(null);
    alEpisodio({ id: c.id, titulo: c.titulo });
  };
  const volver = () => {
    pasar();
    if (capitulo) { setElegido(null); setRetomar(null); }
    else if (propuesta) setPropuesta(null);
    else setLectura(null);
  };
  const cerrarEstudio = () => {
    if (ocupado || bloqueo.current) return;
    if (cambios) return setSalir(true);
    cerrar();
  };
  const disponibles = panel.data?.disponibles;
  const borradores = panel.data?.capitulos || [];
  const permiso = panel.isPending ? 'Revisando tu biblioteca…' : panel.isError ? 'No pude abrir el estudio. Revisa Datos de prueba y la conexión.'
    : !panel.data.passport ? 'Crea tu Startup Passport para guardar un capítulo.'
      : !disponibles && !borradores.length ? 'Ya tienes tres capítulos abiertos. Ninguno se puede ampliar desde Lya.'
      : !disponibles && paso === 1 && !destino ? 'Selecciona un borrador para añadir la sección.' : '';
  async function proceder() {
    if (bloqueo.current || ocupado || permiso || (!acepto && (!propuesta || propuesta.ampliar))) return;
    bloqueo.current = true;
    setOcupado(true); setError('');
    try {
      if (!lectura) {
        const resultado = await investigar({ data: { nombre: LYA_TOOL.web, panel: true, parametros: { consulta: tema.trim() } } });
        setLimpieza(!!resultado.revisarLimpieza);
        if (!resultado.ok || !resultado.lecturaPodcast) throw new Error(resultado.mensaje || 'No encontré un pasaje legible. Prueba con un tema más concreto o usa una investigación anterior.');
        elegir({ consulta: tema.trim(), ...resultado });
      } else if (!propuesta) {
        const origen = lectura.id ? { investigacion_id: lectura.id } : { lectura: lectura.lecturaPodcast };
        const resultado = await redactar({ data: { ...origen, extension, indicaciones: indicaciones.trim(), aceptado: true,
          ...(destino && { ampliar: { id: destino.id, revision: destino.updated_date } }) } });
        pasar(); setPropuesta(resultado);
      } else {
        const respuesta = await persistir({ data: { propuesta: propuesta.propuesta, aceptado: true,
          ...(propuesta.ampliar && { confirmarAmpliacion: true }) } });
        abrir(respuesta.capitulo);
        for (const nombre of ['mis-capitulos', 'podcast-estudio', 'lya-produccion']) void cache.invalidateQueries({ queryKey: [nombre, usuario] });
      }
    } catch (e) {
      setError(e.message || 'No se pudo completar el paso. Revisa el estado antes de volver a intentarlo.');
    } finally { setOcupado(false); bloqueo.current = false; }
  }
  const ocupadoTexto = ['Leyendo fuentes…', 'Escribiendo el diálogo…', 'Guardando…'][paso];
  const temaInvalido = !lectura && (tema.trim().length < 3 || tema.length > 140);
  const fuentes = lectura?.fuentes?.filter(conPasaje) || [];
  return <Dialog open onOpenChange={abierto => { if (!abierto) cerrarEstudio(); }}>
    <DialogContent className={enEstudio ? 'pf-studio lya-podcast-studio' : 'lp-shell'} aria-busy={ocupado}
      onInteractOutside={e => e.preventDefault()} onInputCapture={call.avisarActividad} onClickCapture={call.avisarActividad}>
      <DialogHeader className="lp-header">
        <DialogTitle><IconoPodcast />{enEstudio ? capitulo.titulo : 'Podcast con Lya'}</DialogTitle>
        <DialogDescription>{enEstudio ? 'Dos voces · ' + (audio ? 'Montaje privado listo' : 'Edita el guion antes de generar') : 'Estudio privado · Datos de prueba'}</DialogDescription>
        {call.activa && <ControlesLlamada call={call} estudio={enEstudio} reproductores={reproductores} />}
        {!call.activa && call.error && <p role="status">Se perdió la conexión de voz. Puedes continuar en el estudio.</p>}
        {enEstudio && salir && <div className="lp-unsaved" role="alert">
          <span>Hay cambios sin guardar.</span>
          <button type="button" onClick={() => setSalir(false)}>Seguir editando</button>
          <button type="button" onClick={cerrar}>Descartar y salir</button>
        </div>}
      </DialogHeader>
      {enEstudio ? <EditorPodcastLya capitulo={capitulo} catalogo={panel.data?.voces} ocupado={ocupado} reproductores={reproductores}
        setOcupado={setOcupado} alCambiar={v => { setCambios(v); setSalir(false); }}
        alActualizar={datos => { setElegido({ ...capitulo, ...datos }); void cache.invalidateQueries({ queryKey: ['mis-capitulos', usuario] }); }}
        alMontar={pista => {
          setAudio(pista);
          alEpisodio({ id: capitulo.id, titulo: capitulo.titulo, url: pista?.url, vence: pista ? Date.now() + 300_000 : 0 });
        }} />
        : <>
        <ol className="lp-steps" aria-label="Etapas del podcast">{pasos.map((texto, i) =>
          <li key={texto} data-ready={paso > i} aria-current={paso === i ? 'step' : undefined}>{paso > i ? <Check /> : '0' + (i + 1)} {texto}</li>)}</ol>
        <div ref={contenedor} className="lp-body" inert={ocupado}>
          {paso === 0 && <>
            {call.herramienta === LYA_TOOL.web && <p role="status">Lya está leyendo las fuentes de la llamada…</p>}
            {call.lecturaPodcast && <Opcion icon={AudioLines} nombre="Fuentes de la llamada" detalle={call.fuentes[0]?.titulo}
              elegir={() => elegir({ consulta: 'Búsqueda de la llamada', fuentes: call.fuentes, lecturaPodcast: call.lecturaPodcast })} />}
            <h3>¿Qué historia quieres contar?</h3>
            <label>Tema público<textarea rows={2} value={tema} maxLength={140} disabled={ocupado}
              onChange={e => { setTema(e.target.value); setAcepto(false); setError(''); }}
              placeholder="Por ejemplo, el observatorio ALMA en Atacama" /></label>
            <p>Solo se busca el tema que escribas aquí. La llamada y los adjuntos se mantienen aparte.</p>
            {tema.length > 140 && <p role="alert">Resume el tema en 140 caracteres como máximo.</p>}
            {entrada.borrador && !tema && <button type="button" className="lp-link" onClick={() => { setTema(entrada.borrador); setAcepto(false); }}>Usar mi borrador como tema</button>}
            {panel.data?.capitulos.length > 0 && <section><h4>Continuar en el estudio</h4>
              {panel.data.capitulos.map(c => <Opcion key={c.id} icon={Headphones} nombre={c.titulo} detalle="Editar, corregir o escuchar" elegir={() => abrir(c)} />)}</section>}
            {items.length > 0 && <section><h4>Usar una lectura anterior</h4>
              {items.map(i => <Opcion key={i.id} icon={BookOpen} nombre={i.consulta} detalle={i.fuentes.filter(conPasaje).length + ' pasajes disponibles'} elegir={() => elegir(i)} />)}
            </section>}
            {lista.isError && <p>El historial no está disponible. Puedes investigar un tema nuevo.</p>}
          </>}
          {paso === 1 && <>
            <h3>{lectura.consulta}</h3>
            {borradores.length > 0 && <label>Destino del guion
              <select aria-label="Destino del guion" disabled={ocupado} value={destino?.id || ''}
                onChange={e => { setDestino(borradores.find(c => c.id === e.target.value) || null); setAcepto(false); }}>
                <option value="" disabled={!disponibles}>{disponibles ? 'Crear un capítulo nuevo' : 'Elige un borrador para ampliar'}</option>
                {borradores.map(c => <option key={c.id} value={c.id}>Ampliar · {c.titulo}</option>)}
              </select>
              {destino ? <small>La nueva sección irá al final. No enviaremos el guion anterior a la IA.</small>
                : !disponibles && <small>Ya tienes tres capítulos abiertos. Puedes añadir una sección a uno existente.</small>}
            </label>}
            <div className="lp-formats" role="group" aria-label="Extensión del guion">
              {[['breve','Breve','3 a 4 frases'],['normal','Normal','6 a 10 frases']].map(([valor, titulo, texto]) =>
                <button key={valor} disabled={ocupado} aria-pressed={extension === valor} onClick={() => { setExtension(valor); setAcepto(false); }}>
                  {titulo}<small>{texto}</small>
                </button>)}
            </div>
            <label>Enfoque opcional<textarea value={indicaciones} rows={2} maxLength={1200} disabled={ocupado}
              placeholder="Abre con una pregunta y explica la idea sin tecnicismos."
              onChange={e => { setIndicaciones(e.target.value); setAcepto(false); }} /></label>
            <h4>Fuentes con texto disponible</h4>
            <Fuentes lista={fuentes} />
          </>}
          {paso === 2 && <>
            <h3>{propuesta.titulo}</h3>
            {propuesta.ampliar && <p>Nueva sección para <strong>{propuesta.ampliar.titulo}</strong>. Se conservan las {propuesta.ampliar.anteriores} frases anteriores.</p>}
            <ol className="lp-script">{propuesta.guion.split('\n').map((linea, i) => <li key={i}><strong>{linea[0]}</strong>
              <span>{linea.slice(3)}</span><sup aria-label={'Fuente ' + propuesta.referencias[i].fuente}>[{propuesta.referencias[i].fuente}]</sup></li>)}</ol>
            <h4>Referencias del guion inicial</h4><Fuentes lista={propuesta.fuentes} />
          </>}
        </div>
        <footer className="lp-footer">
          {limpieza && <p role="alert">No se confirmó la eliminación de la copia temporal en ElevenLabs.</p>}
          {error && <p role="alert">{error}</p>}
          {paso < 3 && permiso && <p role="status">{permiso} {panel.isError && <button onClick={() => panel.refetch()}>Reintentar</button>}</p>}
          {paso < 2 && <label><input type="checkbox" disabled={ocupado} checked={acepto} onChange={e => setAcepto(e.target.checked)} />
            {paso === 0 ? 'Autorizo buscar este tema en Wikimedia y Google News y leer una página pública con ElevenLabs.'
              : 'Autorizo a Lya a usar los pasajes y el enfoque para redactar con IA de Base44. Puede consumir créditos.'}</label>}
          {paso === 2 && (propuesta.ampliar
            ? <label><input type="checkbox" disabled={ocupado} checked={acepto} onChange={e => setAcepto(e.target.checked)} />
              Confirmo que quiero añadir esta sección a «{propuesta.ampliar.titulo}» y conservar el guion anterior.</label>
            : <p>Revisa las fuentes. El guion se guardará en Podcast Factory para producción, sin publicar ni generar audio.</p>)}
          <div>
            {paso > 0 && <button type="button" className="sb-small-btn" onClick={volver} disabled={ocupado}><ArrowLeft />Volver</button>}
            <button type="button" className="sb-primary" disabled={!!permiso || ocupado || ((paso < 2 || !!propuesta?.ampliar) && !acepto) || temaInvalido} onClick={proceder}>
              {ocupado ? <Loader2 className="animate-spin" /> : paso === 0 ? <Search /> : paso === 1 ? <FilePenLine /> : <ArrowRight />}
              {ocupado ? ocupadoTexto : ['Investigar tema', 'Crear guion', propuesta?.ampliar ? 'Añadir al guion' : 'Guardar y elegir voces'][paso]}
            </button>
          </div>
        </footer>
      </>}
    </DialogContent>
  </Dialog>;
}
