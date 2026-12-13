import { useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { FilePenLine, MessageCircle, Phone, PhoneOff } from 'lucide-react';
import { agregarNota, etapas, guion, parlamentos, TITULO } from '@/lib/bitacora';
import { TEXTO_CONSENTIMIENTO_LLAMADA, TEXTO_PRUEBA_LYA, VERSION_CONSENTIMIENTO_LLAMADA } from '@/lib/agente-consentimiento';
import { guardarBitacora } from '@/lib/bitacora.functions';

const idTema = [/cabina|bordo|hola/i, /luna|apollo|apolo|anders|earthrise/i, /tit[aá]n|saturno|huygens|cassini/i, /disco|voyager|interestelar/i];
function guia(mensaje, actual, destino) {
  const coincidencia = idTema.findIndex(r => r.test(mensaje));
  const e = etapas[coincidencia] || actual;
  const frase = parlamentos.slice(e.entrada).find(p => p.papel === 'Alfi');
  return [
    ...(destino === 'Alfi' ? [] : [{ quien: 'Lya', texto: e.nota }]),
    ...(destino === 'Lya' ? [] : [{ quien: 'Alfi', texto: frase.texto }]),
  ];
}

export default function Sala({ clave, panel, mostrar, destino, elegir, destinos, actual, user, qa, llamada }) {
  const notaId = clave + ':notas';
  const [notas, editar] = useState(() => {
    try { return sessionStorage.getItem(notaId) || ''; } catch { return ''; }
  });
  const [frase, escribir] = useState('');
  const [mensajes, dejar] = useState([]);
  const [aviso, informar] = useState('');
  const [acepta, consentir] = useState(false);
  const [ocupado, esperar] = useState(false);
  const bloqueado = useRef(false);
  const guardar = useServerFn(guardarBitacora);
  const equipo = destino === 'Equipo';
  const directo = destino === 'Lya' && llamada.estado === 'en_llamada';
  const bloqueo = llamada.activa && (!directo || llamada.escuchaPrivada || llamada.hablando);
  const admin = !qa && user?.role === 'admin';

  function revisar(texto) {
    editar(texto);
    consentir(false);
    informar('');
  }
  function conservar(texto) {
    try {
      sessionStorage.setItem(notaId, texto);
      informar('Borrador local guardado en esta pestaña.');
    } catch { informar('El navegador bloqueó el guardado. Descarga el borrador.'); }
  }
  function anotar(m) {
    try {
      const texto = agregarNota(notas, m);
      revisar(texto);
      conservar(texto);
      mostrar('notas');
    } catch (error) { informar(error.message); }
  }
  async function ejecutar(accion) {
    if (bloqueado.current) return;
    bloqueado.current = true;
    esperar(true);
    informar('');
    try { await accion(); }
    catch (error) { informar(error.message || 'No se pudo confirmar. Puedes volver a intentarlo.'); }
    finally { bloqueado.current = false; esperar(false); }
  }
  function mandar(e) {
    e.preventDefault();
    const texto = frase.trim();
    if (!texto || bloqueo) return;
    if (equipo) {
      anotar({ quien: 'tu', texto: 'Solicitud pendiente de atención humana · ' + texto });
      return;
    }
    ejecutar(async () => {
      if (directo) await llamada.enviar(texto, []);
      else dejar([{ quien: 'tu', texto }, ...guia(texto, actual, destino)]);
      escribir('');
    });
  }
  function trasladar() {
    if (!acepta || !admin) return;
    ejecutar(async () => {
      const r = await guardar({ data: { notas: notas.trim(), aceptado: true } });
      consentir(false);
      informar((r.reutilizado ? 'Borrador recuperado. ' : 'Borrador creado. ') +
        'Ábrelo en Podcast Factory para editar las voces. ' + (r.aviso || ''));
    });
  }
  function descargar() {
    const fuentes = etapas.flatMap(e => e.fuentes.map(f => f.url));
    const contenido = [TITULO, 'Borrador de revisión interna · B2Bytes', 'A · Lya agente    B · Alfi agente', guion,
      'Notas del visitante', notas, 'Fuentes', ...fuentes].join('\n\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([contenido], { type: 'text/plain;charset=utf-8' }));
    a.download = 'Bitacora-01-borrador.txt';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  if (panel === 'notas') return <>
    <p>Dos papeles y once turnos. Revisa tus notas antes de incorporarlas al capítulo. El audio de la llamada queda fuera del borrador.</p>
    <details><summary>Leer guion completo</summary><p style={{ whiteSpace: 'pre-line' }}>{guion}</p></details>
    <textarea value={notas} rows={5} maxLength={1200} aria-label="Notas del borrador" onChange={e => revisar(e.target.value)}
      placeholder="Una observación, una corrección o una pregunta para producción…" />
    <div className="nb-tools">
      <button className="nb-solid" onClick={() => conservar(notas)}>Guardar en esta pestaña</button>
      <button onClick={descargar}>Descargar texto</button>
    </div>
    {admin && <article>
      <label><input type="checkbox" checked={acepta} onChange={e => consentir(e.target.checked)} /> Guardar el guion y estas notas en mi ficha B2Bytes con Datos de prueba. Solo borrador.</label>
      <button disabled={!acepta || ocupado} onClick={trasladar}>Guardar en Podcast Factory</button>
    </article>}
    {!admin && <p>{qa ? 'Revisión local sin conexión a Base44.' : 'El guardado en Podcast Factory requiere la cuenta administradora de B2Bytes en la rama de prueba.'}</p>}
    <p role="status">{aviso}</p>
    <button onClick={() => { consentir(false); informar(''); mostrar('sala'); }}><MessageCircle /> Volver a conversar</button>
  </>;

  return <>
    <div className="nb-tools" aria-label="Interlocutores">
      {destinos.map(d => <button key={d} aria-pressed={d === destino} disabled={ocupado || (llamada.activa && d !== 'Lya')}
        onClick={() => { elegir(d); dejar([]); consentir(false); informar(''); }}>{d}</button>)}
    </div>
    {equipo ? <p>Deja una solicitud para revisar en tu borrador. No se enviará a nadie.</p>
      : directo ? <p role="status">Lya · ElevenLabs en directo · {llamada.escuchaPrivada ? 'Escucha privada' : llamada.hablando ? 'Hablando' : llamada.muted ? 'Micrófono apagado' : 'Escuchando'}</p>
      : llamada.activa ? <p>Hay una llamada en curso con Lya.</p>
      : <p><strong>Guía local · {actual.nombre}.</strong> Respuestas del guion sobre la Luna, Saturno o Voyager. Sin conexión a los agentes.</p>}
    {llamada.activa && <div className="nb-tools">
      {!directo && <button onClick={() => elegir('Lya')}>Ver llamada</button>}
      {directo && <button onClick={llamada.escuchaPrivada ? llamada.volverAVoz : llamada.alternarMicro}>
        {llamada.escuchaPrivada ? 'Volver a voz' : llamada.muted ? 'Activar micrófono' : 'Silenciar'}</button>}
      <button onClick={llamada.colgar}><PhoneOff />Colgar</button>
    </div>}
    {admin && destino === 'Lya' && !llamada.activa && <details>
      <summary>Iniciar llamada de prueba con Lya</summary>
      <p>{TEXTO_CONSENTIMIENTO_LLAMADA}</p>
      <p>{TEXTO_PRUEBA_LYA}</p>
      <label><input type="checkbox" checked={acepta} onChange={e => consentir(e.target.checked)} /> Acepto la voz privada y las herramientas de prueba de Lya.</label>
      <button disabled={!acepta} onClick={() => {
        consentir(false);
        dejar([]);
        llamada.empezar({ aceptado: true, version: VERSION_CONSENTIMIENTO_LLAMADA,
          usar_memoria: false, usar_agent_connect: false, probar_herramientas: true });
      }}><Phone /> Llamar a Lya</button>
    </details>}
    {destino === 'Lya' && llamada.error && <p role="alert">{llamada.error}</p>}
    {!equipo && (directo ? llamada.mensajes : mensajes).map((m,i) => <div className="nb-reply" key={i}>
      <strong>{m.quien === 'tu' ? 'Tú' : m.quien === 'agente' ? 'Lya' : m.quien}</strong>
      <p>{m.texto}</p>
      {m.quien === 'tu' && !m.archivos?.length && <button onClick={() => anotar(m)}><FilePenLine /> Anotar en esta pestaña</button>}
    </div>)}
    <form onSubmit={mandar}>
      <textarea rows={2} maxLength={equipo ? 1100 : directo ? 20000 : 1200} value={frase} onChange={e => escribir(e.target.value)}
        aria-label="Tu intervención" placeholder={equipo ? '¿Con quién te gustaría hablar?' : '¿Qué escuchó Huygens en Titán?'} />
      <div className="nb-tools"><button type="submit" className="nb-solid" disabled={!frase.trim() || ocupado || bloqueo}>
        {equipo ? 'Preparar solicitud' : directo ? 'Enviar a Lya' : 'Consultar guion'}</button>
        <button type="button" onClick={() => { consentir(false); informar(''); mostrar('notas'); }}>Ver borrador</button></div>
    </form>
    <p role="status">{aviso}</p>
  </>;
}
