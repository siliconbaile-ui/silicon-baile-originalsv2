import { useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { useAgentCall } from '@/lib/agent-call';
import { useRouter } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { AudioLines, ChevronLeft, ChevronRight, CirclePause, Download, Loader2, Mic, Pause, Play, Plus, RotateCw, Trash2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { guardarProduccion } from '@/lib/podcast.functions';
import { useAuth } from '@/lib/AuthContext';
import { separarGuion } from '@/lib/podcast-bloques';
import { conciliarBloquePodcast, escucharBloquePodcast, estadoEstudioPodcast, generarBloquePodcast, montarPodcastBloques, planPodcastBloques } from '@/lib/podcast-bloques.functions';
import ElevenLabsCredit from '@/components/silicon/elevenlabs/ElevenLabsCredit';
import './estudio-bloques.css';

const numero = new Intl.NumberFormat('es-CL');
const linea = ({ voz, texto }) => voz + ': ' + texto.trim();
const etiqueta = { listo: 'Listo', pendiente: 'Por generar', revisar: 'Revisar' };
const sinRecuperar = {
  historial: 'No se pudo leer el historial. Verifica el permiso de lectura de ElevenLabs.',
  descarga: 'Se encontró la frase, pero el audio aún no se pudo descargar.',
  ambiguo: 'Hay varias coincidencias. Revisa manualmente el historial de ElevenLabs.',
  sin_coincidencia: 'Todavía no hay una coincidencia. Comprueba el historial de ElevenLabs.',
};

function iniciales(catalogo) {
  const vicente = catalogo.find(v => v.nombre === 'Vicente Valdés - Warm, Deep') || catalogo.find(v => /^Vicente Valdés\b/i.test(v.nombre));
  const primera = catalogo.find(v => v.id === '6Gr4AVmTax1pMJO0lHRK') || catalogo.find(v => /^Catalina - Chilean Spanish/i.test(v.nombre))
    || catalogo.find(v => /^Javiera\b/i.test(v.nombre)) || catalogo.find(v => v.id !== vicente?.id) || catalogo[0];
  const segunda = vicente && vicente.id !== primera?.id ? vicente : catalogo.find(v => v.id !== primera?.id);
  return [primera?.id || '', segunda?.id || ''];
}

function inicio(guion) {
  const filas = separarGuion(guion);
  while (filas.length < 2) filas.push({ voz: filas[0]?.voz === 'A' ? 'B' : 'A', texto: '' });
  return filas;
}

function liberarPista(ref) {
  const pista = ref.current;
  if (!pista) return;
  ref.current = null;
  pista.ontimeupdate = null;
  pista.pause();
  pista.removeAttribute('src');
  pista.load();
}

function descargarGuion(guion) {
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(new Blob([guion], { type: 'text/plain;charset=utf-8' }));
  enlace.download = 'guion-podcast.txt';
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);
}

export default function EstudioBloques({ capitulo, catalogo = [], sinGuardar }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const cambio = useRef(false);
  const alAbrir = valor => {
    if (ocupado) return;
    setAbierto(valor);
    if (!valor && cambio.current) {
      cambio.current = false;
      void router.invalidate();
    }
  };
  return <Dialog open={abierto} onOpenChange={alAbrir}>
    <DialogTrigger asChild>
      <button type="button" className="pf-open" disabled={sinGuardar}>
        <AudioLines aria-hidden="true" /><span><b>Estudio de dos voces</b><small>{sinGuardar ? 'Guarda los cambios del capítulo para entrar.' : 'Datos de prueba · Corrige una frase y conserva el resto.'}</small></span><ChevronRight aria-hidden="true" />
      </button>
    </DialogTrigger>
    <DialogContent className="pf-studio" aria-busy={ocupado}>
      <DialogHeader>
        <DialogTitle>Estudio de dos voces</DialogTitle>
        <DialogDescription>{capitulo.titulo} · Montaje privado de prueba</DialogDescription>
      </DialogHeader>
      <Editor capitulo={capitulo} catalogo={catalogo} alGuardar={() => { cambio.current = true; }} ocupado={ocupado} setOcupado={setOcupado} />
    </DialogContent>
  </Dialog>;
}

// Lya abre únicamente el borrador privado de esta conversación. El diálogo y el cierre pertenecen al chat.
export function EditorPodcastLya({ capitulo, catalogo = [], ocupado, setOcupado, alActualizar, alMontar, alCambiar, reproductores }) {
  if (!capitulo?.id || !capitulo.updated_date || capitulo.archivo_id) {
    return <p role="alert">Abre un borrador privado sin un original asociado para editarlo con Lya.</p>;
  }
  return <Editor key={capitulo.id} capitulo={capitulo} catalogo={catalogo} ocupado={ocupado} setOcupado={setOcupado}
    alActualizar={alActualizar} alMontar={alMontar} alCambiar={alCambiar} reproductores={reproductores} />;
}

function Editor({ capitulo, catalogo, alGuardar, ocupado, setOcupado, alActualizar, alMontar, alCambiar, reproductores }) {
  const call = useAgentCall();
  const escuchaBloqueada = call?.activa && !call.escuchaPrivada;
  const { user } = useAuth();
  const uid = useId();
  const claveVoces = 'sb-ensayo-voz:' + user?.id + ':' + capitulo.id;
  const consultar = useServerFn(estadoEstudioPodcast);
  const guardar = useServerFn(guardarProduccion);
  const calcular = useServerFn(planPodcastBloques);
  const generar = useServerFn(generarBloquePodcast);
  const conciliar = useServerFn(conciliarBloquePodcast);
  const escuchar = useServerFn(escucharBloquePodcast);
  const montar = useServerFn(montarPodcastBloques);
  const [base, setBase] = useState({ revision: capitulo.updated_date, guion: capitulo.guion });
  const [filas, setFilas] = useState(() => inicio(capitulo.guion));
  const [voces, setVoces] = useState(() => iniciales(catalogo));
  const [plan, setPlan] = useState(null);
  const [acepto, setAcepto] = useState(false);
  const [audio, setAudio] = useState(null);
  const [caducado, setCaducado] = useState(false);
  const notificarMontaje = useRef(alMontar);
  const [previa, setPrevia] = useState(null);
  const pista = useRef(null);
  const montaje = useRef(null);
  const [error, setError] = useState('');
  const [confirmacion, setConfirmacion] = useState('');
  const [accion, setAccion] = useState('');
  const [pausado, setPausado] = useState(false);
  const pausa = useRef(false);
  const vigente = useRef(true);
  const editor = useRef(null);
  const [porPagina, setPorPagina] = useState(200);
  const [ancla, setAncla] = useState(0);
  const paginar = Boolean(reproductores);
  const inmovil = Math.min(ancla, filas.length - 1);
  const desde = paginar ? Math.floor(inmovil / porPagina) * porPagina : 0;
  const limite = Math.min(desde + porPagina, filas.length);
  const varias = paginar && filas.length > porPagina;
  useLayoutEffect(() => {
    if (!paginar) return;
    const lista = editor.current;
    const medir = () => {
      const altoFila = window.matchMedia('(max-width:640px)').matches ? 118 : 75;
      setPorPagina(Math.max(1, Math.floor((lista.clientHeight + 3) / altoFila)));
    };
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(lista);
    return () => observador.disconnect();
  }, [paginar]);
  const restaurado = useRef(null);
  useEffect(() => {
    if (!user?.id || restaurado.current === claveVoces) return;
    restaurado.current = claveVoces;
    try {
      const anterior = JSON.parse(sessionStorage.getItem(claveVoces));
      if (Array.isArray(anterior) && anterior.length === 2 && anterior[0] !== anterior[1]
        && anterior.every(id => catalogo.some(v => v.id === id))) setVoces(anterior);
    } catch { /* Sin almacenamiento local sigue disponible la selección manual. */ }
  }, [user?.id, claveVoces, catalogo]);
  useEffect(() => {
    vigente.current = true;
    return () => { vigente.current = false; pausa.current = true; liberarPista(pista); };
  }, []);
  useLayoutEffect(() => {
    const reproductor = montaje.current;
    return () => reproductor?.pause();
  }, [audio, escuchaBloqueada]);
  useLayoutEffect(() => {
    if (escuchaBloqueada) {
      liberarPista(pista);
      setPrevia(null);
    }
    return () => liberarPista(pista);
  }, [escuchaBloqueada]);
  useImperativeHandle(reproductores, () => ({
    detener() {
      montaje.current?.pause();
      liberarPista(pista);
      setPrevia(null);
    },
  }), []);
  useEffect(() => { notificarMontaje.current = alMontar; }, [alMontar]);
  useEffect(() => {
    if (!audio) return;
    // La firma permite iniciar una reproducción durante cinco minutos. Una escucha en curso continúa.
    const vencimiento = setTimeout(() => {
      setCaducado(true);
      notificarMontaje.current?.(null);
    }, 300_000);
    return () => clearTimeout(vencimiento);
  }, [audio]);

  const guion = filas.map(linea).join('\n');
  const guionBase = inicio(base.guion).map(linea).join('\n');
  const modificado = guion !== guionBase;
  const faltanVoces = !voces[0] || !voces[1] || voces[0] === voces[1];
  const incompleta = filas.findIndex(f => !f.texto.trim() || f.texto.length > 2000);
  const aviso = faltanVoces ? 'Selecciona dos voces distintas de la biblioteca.'
    : incompleta !== -1 ? (filas[incompleta].texto.trim() ? 'Acorta la frase ' + (incompleta + 1) + ' a 2.000 caracteres.' : 'Completa la frase ' + (incompleta + 1) + '.')
    : filas.length > 200 || guion.length > 20000 ? 'Hasta 200 frases y 20.000 caracteres en total.'
    : new Set(filas.map(f => f.voz)).size !== 2 ? 'Asigna al menos una frase a cada voz.' : '';
  const pendientes = plan?.bloques.filter(b => b.estado === 'pendiente') ?? [];
  const listos = plan?.bloques.filter(b => b.estado === 'listo').length ?? 0;
  const revisar = plan?.bloques.find(b => b.estado === 'revisar');
  const superaTope = plan && plan.caracteres > plan.restantes;
  const bloqueado = Boolean(revisar || superaTope);
  const detenerPrevia = () => {
    liberarPista(pista);
    setPrevia(null);
  };
  const escucharFrase = async indice => {
    if (escuchaBloqueada || ocupado || plan?.bloques[indice]?.estado !== 'listo') return;
    montaje.current?.pause();
    const misma = previa?.indice === indice && pista.current;
    if (misma && previa.estado === 'sonando') {
      pista.current.pause();
      setPrevia({ indice, estado: 'pausa' });
      return;
    }
    if (misma && previa.estado === 'cargando') return;
    if (!misma) liberarPista(pista);
    const reproductor = pista.current || new Audio();
    pista.current = reproductor;
    setError('');
    setPrevia({ indice, estado: 'cargando' });
    const fallo = () => {
      if (pista.current !== reproductor) return;
      detenerPrevia();
      setError('No se pudo reproducir la frase ' + (indice + 1) + '. Vuelve a escucharla para renovar el acceso.');
    };
    try {
      if (!misma) {
        const { url } = await escuchar({ data: { id: capitulo.id, revision: base.revision, voces, plan: plan.plan, indice } });
        if (pista.current !== reproductor) return;
        reproductor.ontimeupdate = call?.avisarActividad || null;
        reproductor.onended = () => { if (pista.current === reproductor) detenerPrevia(); };
        reproductor.onerror = fallo;
        reproductor.src = url;
      }
      await reproductor.play();
      if (pista.current === reproductor) setPrevia({ indice, estado: 'sonando' });
    } catch { fallo(); }
  };
  const cambiar = (nuevas, seleccion = voces) => {
    detenerPrevia();
    montaje.current?.pause();
    const conCambios = nuevas.map(linea).join('\n') !== guionBase;
    if (conCambios !== modificado) alCambiar?.(conCambios);
    if (audio || !modificado) alMontar?.(null);
    setFilas(nuevas);
    setVoces(seleccion);
    setPlan(null);
    setAcepto(false);
    setPausado(false);
    setAudio(null);
    setCaducado(false);
    setError('');
    setConfirmacion('');
  };
  const editar = (i, cambios) => cambiar(filas.map((f, j) => i === j ? { ...f, ...cambios } : f));
  const elegirVoz = (i, id) => {
    const seleccion = voces.slice();
    if (seleccion[1 - i] === id) seleccion[1 - i] = seleccion[i];
    seleccion[i] = id;
    cambiar(filas, seleccion);
    try {
      if (user?.id) sessionStorage.setItem(claveVoces, JSON.stringify(seleccion));
    } catch { /* El montaje no depende de la disponibilidad de sessionStorage. */ }
  };
  const agregar = () => {
    setAncla(filas.length);
    cambiar([...filas, { voz: filas.at(-1)?.voz === 'A' ? 'B' : 'A', texto: '' }]);
    requestAnimationFrame(() => editor.current?.querySelector('li:last-child textarea')?.focus());
  };
  const quitar = i => {
    setAncla(Math.min(i, filas.length - 2));
    cambiar(filas.filter((_, j) => i !== j));
    requestAnimationFrame(() => editor.current?.querySelectorAll('textarea')[Math.min(i, filas.length - 2)]?.focus());
  };
  const recuperar = async () => {
    if (!revisar || ocupado || modificado) return;
    detenerPrevia();
    const { indice, huella } = revisar;
    setOcupado(true);
    setAcepto(false);
    setError('');
    setConfirmacion('');
    setAccion('Consultando historial…');
    const data = { id: capitulo.id, revision: base.revision, voces };
    try {
      const resultado = await conciliar({ data: { ...data, plan: plan.plan, indice } });
      if (resultado.estado !== 'listo' || resultado.huella !== huella) {
        setError(sinRecuperar[resultado.fase] || 'No se pudo confirmar el audio. Actualiza el estado para revisarlo.');
        return;
      }
      const nuevo = await calcular({ data });
      if (nuevo.bloques[indice]?.estado !== 'listo' || nuevo.bloques[indice]?.huella !== huella) {
        setError('La recuperación sigue pendiente de verificación. Actualiza el estado.');
        return;
      }
      setPlan(nuevo);
      setConfirmacion('Frase ' + (indice + 1) + ' recuperada del historial sin otra síntesis.');
    } catch {
      setError('No se pudo verificar la recuperación. Actualiza el estado antes de continuar.');
    } finally {
      setOcupado(false);
      setAccion('');
    }
  };
  const procesar = async () => {
    if (ocupado || aviso) return;
    detenerPrevia();
    montaje.current?.pause();
    setOcupado(true);
    setError('');
    setConfirmacion('');
    pausa.current = false;
    setPausado(false);
    try {
      let revision = base.revision;
      if (!plan || bloqueado) {
        if (modificado) {
          setAccion('Guardando guion…');
          await guardar({ data: { id: capitulo.id, revision, guion, notas_produccion: capitulo.notas_produccion, archivo_id: capitulo.archivo_id, enviar: false } });
          alGuardar?.();
          const estado = await consultar();
          const actual = estado.capitulos?.find(c => c.id === capitulo.id);
          if (!actual?.revision || actual.guion !== guion) throw new Error('La versión cambió. Cierra el estudio y abre el guion actualizado.');
          if (!vigente.current) return;
          revision = actual.revision;
          setBase({ revision, guion });
          alActualizar?.({ guion, updated_date: revision });
          alCambiar?.(false);
        }
        setAccion('Comprobando las frases…');
        const siguiente = await calcular({ data: { id: capitulo.id, revision, voces } });
        setPlan(siguiente);
        return;
      }
      if (pendientes.length && !acepto) return;
      const solicitud = { id: capitulo.id, revision, voces, plan: plan.plan };
      const unicas = new Map(pendientes.map(f => [f.huella, f]));
      for (const frase of unicas.values()) {
        if (pausa.current || !vigente.current) break;
        setAccion('Generando frase ' + (frase.indice + 1) + '…');
        const respuesta = await generar({ data: { ...solicitud, indice: frase.indice, aceptado: true } });
        if (respuesta.estado === 'revisar' && respuesta.huella === frase.huella) {
          setPlan(await calcular({ data: { id: capitulo.id, revision, voces } }));
          return;
        }
        if (respuesta.estado !== 'listo' || respuesta.huella !== frase.huella) {
          throw new Error('Revisa el consumo y el estado de esta frase antes de continuar.');
        }
        setPlan(anterior => ({
          ...anterior,
          caracteres: Math.max(0, anterior.caracteres - frase.texto.length),
          bloques: anterior.bloques.map(b => b.huella === frase.huella ? { ...b, estado: 'listo' } : b),
        }));
      }
      if (pausa.current || !vigente.current) {
        setPlan(null);
        setPausado(true);
        return;
      }
      setAccion('Montando el audio…');
      const { url, sha256, duracion_seg } = await montar({ data: solicitud });
      if (!vigente.current) return;
      const resultado = { url, sha256, duracion_seg };
      setCaducado(false);
      setAudio(resultado);
      alMontar?.(resultado);
      setPlan(previo => ({ ...previo, caracteres: 0 }));
    } catch (e) {
      if (!vigente.current) return;
      if (audio) {
        setAudio(null);
        setCaducado(false);
        alMontar?.(null);
      }
      setPlan(null);
      setPausado(true);
      setError(e.message || 'No se completó la operación. Vuelve a comprobar los bloques.');
    } finally {
      setAcepto(false);
      setOcupado(false);
      setAccion('');
    }
  };

  const boton = ocupado ? accion : !plan ? pausado ? 'Revisar para reanudar' : modificado ? 'Guardar y calcular' : 'Calcular uso'
    : bloqueado ? 'Actualizar estado' : audio ? 'Renovar acceso al audio' : !pendientes.length ? 'Montar sin generar'
      : 'Generar ' + pendientes.length + (pendientes.length === 1 ? ' frase' : ' frases');
  return <>
    <div className="pf-voices">
      {['A', 'B'].map((letra, i) => <label key={letra} className="pf-person" data-voz={letra}>
        <span><Mic aria-hidden="true" />Voz {letra}</span>
        <select disabled={ocupado} aria-label={'Voz ' + letra} value={voces[i]}
          onChange={e => elegirVoz(i, e.target.value)}>
          {catalogo.map(v => <option key={v.id} value={v.id}>{v.nombre}{v.id === voces[1 - i] ? ' · Intercambiar' : ''}</option>)}
        </select>
      </label>)}
    </div>
    <div className="pf-toolbar" data-paginas={varias}>
      {varias ? <div className="pf-pages" role="group" aria-label="Páginas del guion">
        <button type="button" aria-label="Frases anteriores" disabled={desde === 0}
          onClick={() => { detenerPrevia(); setAncla(desde - porPagina); }}><ChevronLeft /></button>
        <span aria-live="polite">{desde + 1}–{limite} de {filas.length}</span>
        <button type="button" aria-label="Frases siguientes" disabled={limite >= filas.length}
          onClick={() => { detenerPrevia(); setAncla(limite); }}><ChevronRight /></button>
      </div> : <span>Guion · {filas.length} frases</span>}
      <span className="pf-count">{numero.format(guion.length)} / 20.000{modificado && ' · Sin guardar'}</span>
      <button type="button" title="Descargar guion en TXT" aria-label="Descargar guion en TXT"
        disabled={!filas.some(f => f.texto.trim())} onClick={() => descargarGuion(guion)}>
        <Download aria-hidden="true" /><span>TXT</span>
      </button>
      <button type="button" aria-label="Añadir frase" disabled={ocupado || filas.length >= 200} onClick={agregar}><Plus aria-hidden="true" /><span>Añadir frase</span></button>
    </div>
    <ol className="pf-script" ref={editor} aria-label="Guion por frases"
      style={paginar ? { '--pf-cupo': Math.max(1, Math.min(filas.length, porPagina)) } : undefined}>
      {filas.map((fila, i) => {
        const estado = plan?.bloques[i]?.estado;
        const escucha = previa?.indice === i ? previa.estado : '';
        const control = (escucha === 'sonando' ? 'Pausar' : escucha === 'cargando' ? 'Cargando' : 'Escuchar') + ' frase ' + (i + 1);
        return <li key={i} data-voz={fila.voz} hidden={paginar && (i < desde || i >= limite)}
          onFocus={paginar ? () => setAncla(i) : undefined}>
          <div className="pf-index">{String(i + 1).padStart(2, '0')}</div>
          <select aria-label={'Voz de frase ' + (i + 1)} value={fila.voz} disabled={ocupado} onChange={e => editar(i, { voz: e.target.value })}>
            <option>A</option><option>B</option>
          </select>
          <textarea rows={2} placeholder="Escribe una frase…" aria-label={'Frase ' + (i + 1)} aria-invalid={!fila.texto.trim() || fila.texto.length > 2000}
            aria-describedby={estado ? uid + '-estado-' + i : undefined} disabled={ocupado} value={fila.texto}
            onChange={e => editar(i, { texto: e.target.value.replace(/[\r\n]+/g, ' ') })} />
          {estado && <small data-status={estado}>
            <span id={uid + '-estado-' + i}>{etiqueta[estado]}</span>
            {estado === 'listo' && <button type="button" className="pf-preview" aria-label={control} title={control}
              data-playing={escucha === 'sonando'} disabled={escuchaBloqueada || ocupado || escucha === 'cargando'} onClick={() => escucharFrase(i)}>
              {escucha === 'cargando' ? <Loader2 aria-hidden="true" className="animate-spin" />
                : escucha === 'sonando' ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
            </button>}
          </small>}
          <button type="button" aria-label={'Eliminar frase ' + (i + 1)} disabled={ocupado || filas.length <= 2}
            onClick={() => quitar(i)}><Trash2 /></button>
        </li>;
      })}
    </ol>
    <footer className="pf-summary">
      {error && <p role="alert">{error}</p>}
      {confirmacion && <p role="status">{confirmacion}</p>}
      {!plan && <p role="status">{aviso || (pausado ? 'Comprueba qué frases se han guardado antes de continuar.' :
        'El cálculo no gasta caracteres. El montaje es privado y no reemplaza el original.')}</p>}
      {plan && <div className="pf-progress" role="status">
        <span>{listos} de {filas.length} listas</span>
        <progress max={filas.length} value={listos} aria-label="Frases listas" />
        <strong>{numero.format(plan.caracteres)} caracteres nuevos</strong>
      </div>}
      {revisar && <p id={uid + '-recuperar'} role="status">La frase {revisar.indice + 1} está sin confirmar. Recupérala desde el historial de ElevenLabs sin volver a generar audio.</p>}
      {superaTope && <p role="alert">Quedan {numero.format(plan.restantes)} caracteres este mes. Acorta el guion.</p>}
      {pendientes.length > 0 && !bloqueado && !ocupado && <label className="pf-cost">
        <input type="checkbox" checked={acepto} onChange={e => setAcepto(e.target.checked)} />
        Autorizo el uso de {numero.format(plan.caracteres)} caracteres en ElevenLabs para esta versión.
      </label>}
      {escuchaBloqueada && <p role="status">{reproductores
        ? audio ? 'Montaje listo. Pulsa «Escuchar en privado» para reproducirlo.' : 'La reproducción se habilita al elegir «Escuchar en privado».'
        : 'Abre el estudio de Lya en Agent Connect para escuchar durante la llamada.'}</p>}
      {audio && !escuchaBloqueada && <div className="pf-listen">
        <audio ref={montaje} src={audio.url} controls preload="metadata" onPlay={detenerPrevia} onTimeUpdate={call?.avisarActividad} aria-label="Escuchar montaje privado" />
        <span title={audio.sha256}>{Math.round(audio.duracion_seg)} s · SHA-256 {audio.sha256.slice(0, 10)}</span>
      </div>}
      {caducado && <p role="status">Renueva el acceso para volver a escuchar este montaje sin generar voces.</p>}
      <div className="pf-bottom">
        {revisar ? <button type="button" className="sb-small-btn" disabled={ocupado} onClick={recuperar} aria-describedby={uid + '-recuperar'}>
          <RotateCw aria-hidden="true" />Recuperar frase {revisar.indice + 1}
        </button> : <ElevenLabsCredit compact label="Multilingual v2" />}
        {ocupado && accion.startsWith('Generando') && <button type="button" className="sb-small-btn" onClick={() => { pausa.current = true; setPausado(true); }} disabled={pausado}>
          <CirclePause />{pausado ? 'Pausando…' : 'Pausar'}
        </button>}
        <button type="button" className={audio ? 'sb-small-btn' : 'sb-primary'} onClick={procesar}
          disabled={ocupado || Boolean(aviso) || (!bloqueado && pendientes.length > 0 && !acepto)}>
          {ocupado ? <Loader2 className="animate-spin" /> : audio ? <RotateCw /> : <AudioLines />}{boton}
        </button>
      </div>
    </footer>
  </>;
}
