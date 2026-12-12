import { useId, useRef, useState } from 'react';
import { ArrowUp, Loader2, Mic, MicOff, Paperclip, Podcast, Settings2, X } from 'lucide-react';
import {
  ACEPTA_ADJUNTOS_LYA, caracteresLya, formatoAdjuntoLya, MAX_LYA_ARCHIVOS_TURNO, MAX_LYA_CARACTERES,
} from '@/lib/lya-chat';

const clave = a => JSON.stringify([a.name, a.size, a.lastModified]);
const numero = new Intl.NumberFormat('es-CL');

export default function LyaCallComposer({ call, alConfigurar, alActivar, alPodcast, episodio }) {
  const id = useId();
  const selector = useRef(null);
  const campo = useRef(null);
  const enLinea = call.estado === 'en_llamada';
  const [texto, setTexto] = useState('');
  const [archivos, setArchivos] = useState([]);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const cantidad = caracteresLya(texto);
  const excede = cantidad > MAX_LYA_CARACTERES;
  // En directo, solo el comando explícito desvía el mensaje al estudio privado.
  const orden = alPodcast && (texto.match(/^\s*\/podcast(?:\s+|$)/i) || (!call.activa &&
    texto.match(/^\s*(?:lya[, ]+)?(?:crea(?:r|me)?|genera(?:r|me)?|haz(?:me)?)\s+(?:un\s+)?p[oó]dcast\s+(?:sobre|de)\s+/i)));
  const comando = Boolean(orden);
  const abrirPodcast = () => alPodcast({ tema: comando ? texto.slice(orden[0].length).trim() : '', borrador: !comando && texto.trim().length <= 140 ? texto.trim() : '' });
  const puedeEnviar = enLinea && (!archivos.length || call.archivosDisponibles) && !ocupado && !excede && Boolean(texto.trim() || archivos.length);

  const elegir = e => {
    const seleccion = [...e.currentTarget.files];
    e.currentTarget.value = '';
    const nuevos = new Map(archivos.map(a => [clave(a), a]));
    let aviso = '';
    for (const archivo of seleccion) {
      if (nuevos.has(clave(archivo))) continue;
      if (nuevos.size >= MAX_LYA_ARCHIVOS_TURNO) { aviso = 'Puedes adjuntar hasta tres archivos por mensaje.'; break; }
      try {
        formatoAdjuntoLya(archivo);
        nuevos.set(clave(archivo), archivo);
      } catch (fallo) { aviso = fallo.message; }
    }
    setError(aviso);
    setArchivos([...nuevos.values()]);
  };

  const enviar = async e => {
    e.preventDefault();
    if (comando && !ocupado) return abrirPodcast();
    if (!puedeEnviar) return;
    setOcupado(true);
    setError('');
    try {
      await call.enviar(texto, archivos);
      setTexto('');
      setArchivos([]);
    } catch (fallo) {
      setError(fallo.name === 'TimeoutError' ? 'La carga tardó demasiado. Puedes reintentar sin perder el mensaje.' : fallo.message);
    } finally {
      setOcupado(false);
    }
  };

  return <form className="sb-lya-composer" onSubmit={enviar} aria-label="Chat privado con Lya" aria-busy={ocupado}>
    <div className="lya-caption"><label htmlFor={id}>Mensaje para Lya</label>
      <span id={id+'-cuenta'} className={excede ? 'text-destructive' : undefined}>{numero.format(cantidad)} / 20.000</span></div>
    <textarea ref={campo} id={id} rows={2} value={texto} maxLength={MAX_LYA_CARACTERES * 2} spellCheck
      placeholder={enLinea ? "Escribe mientras hablamos…" : alPodcast ? "Crea un podcast sobre…" : "¿En qué trabajamos hoy?"} disabled={ocupado}
      aria-describedby={`${id}-ayuda ${id}-cuenta`} aria-invalid={excede || undefined}
      onChange={e => { setTexto(e.target.value); call.avisarActividad(); }}
      onKeyDown={e => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !e.nativeEvent.isComposing) {
          e.preventDefault();
          if (puedeEnviar || comando) e.currentTarget.form.requestSubmit();
        }
      }} />
    {archivos.length > 0 && <ul className="sb-lya-archivos" aria-label="Adjuntos del mensaje">
      {archivos.map(archivo => <li key={clave(archivo)}>
        <span title={archivo.name}>{archivo.name}</span>
        <button type="button" aria-label={`Quitar ${archivo.name}`} disabled={ocupado}
          onClick={() => { setArchivos(anteriores => anteriores.filter(a => a !== archivo)); setError(''); }}><X aria-hidden="true" /></button>
      </li>)}
    </ul>}
    <div className="sb-lya-toolbar">
      <input ref={selector} type="file" accept={ACEPTA_ADJUNTOS_LYA} multiple hidden onChange={elegir} />
      <button type="button" className="sb-small-btn" aria-label="Adjuntar archivos"
        disabled={ocupado || (enLinea && !call.archivosDisponibles) || archivos.length >= MAX_LYA_ARCHIVOS_TURNO}
        onClick={() => selector.current?.click()}><Paperclip aria-hidden="true" /></button>
      {!enLinea && <button type="button" className="sb-small-btn lya-input-config" aria-label="Ajustes" onClick={alConfigurar}><Settings2 /><span>Ajustes</span></button>}
      {alPodcast && <button type="button" className="sb-small-btn lya-podcast-launch" onClick={abrirPodcast} disabled={ocupado} title={episodio || 'Investiga, escribe y produce con dos voces'}><Podcast />Podcast</button>}
      {enLinea && !call.escuchaPrivada && <button type="button" className="sb-small-btn sb-lya-mic" onClick={call.alternarMicro}
        aria-pressed={call.muted} aria-label={call.muted ? 'Activar micrófono' : 'Silenciar micrófono'}>
        {call.muted ? <MicOff aria-hidden="true" /> : <Mic aria-hidden="true" />}
      </button>}
      {comando ? <button type="submit" className="sb-primary lya-activate" disabled={ocupado}><ArrowUp />Abrir</button> : enLinea ? <button type="submit" className="sb-primary" disabled={!puedeEnviar}>
        {ocupado ? <Loader2 className="animate-spin" aria-hidden="true" /> : <ArrowUp aria-hidden="true" />}
        {ocupado ? 'Enviando…' : 'Enviar'}
      </button> : <button type="button" className="sb-primary lya-activate" disabled={call.activa} onClick={alActivar}><Mic aria-hidden="true" />{call.activa ? 'Conectando…' : 'Activar voz'}</button>}
    </div>
    <div className="sb-lya-ayuda">
      <span id={`${id}-ayuda`}>{comando ? 'Abre el estudio sin enviar texto ni adjuntos a la llamada.' : !enLinea ? 'Borrador privado. Podrás enviarlo al conectar.' : call.archivosDisponibles ? 'Se comparte al enviar. Los videos se comparten como fotogramas.' : 'ElevenLabs todavía no habilitó archivos en esta llamada.'}</span>
    </div>
    {!enLinea && !texto && <div className="lya-prompts">{[
      ['Alianzas', 'Ayúdame a encontrar alianzas para '], ['Campaña', 'Quiero preparar una campaña para '], ['Cifras', 'Analicemos estos resultados de ']
    ].map(([label, prompt]) => <button type="button" key={label} onClick={() => { setTexto(prompt); campo.current?.focus(); }}>{label}</button>)}</div>}
    {(error || excede) && <p className="text-sm text-destructive" role="alert">{excede ? 'El mensaje admite hasta 20.000 caracteres.' : error}</p>}
  </form>;
}
