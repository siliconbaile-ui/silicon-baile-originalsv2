import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useAuth } from '@/lib/AuthContext';
import { sesionSalon } from '@/lib/agente.functions';
import { AVISO_DUO, VERSION_DUO } from '@/lib/salon-voz';

const estados={
  entorno:'Activa Datos de prueba en la rama para revisar el dúo.',
  clave:'Falta la conexión de ElevenLabs en el servidor.',
  vinculo:'Vincula el espacio Grant de Silicon Baile en Base44 antes de probar el dúo.',
  autorizacion:'La versión elegida aún requiere autorización para usar ambas voces.',
  workspace:'No se ha podido confirmar el espacio Grant de Silicon Baile.',
  version:'Falta la versión autorizada del agente de dos voces.',
  voces:'No se verificaron las dos voces originales.',
  reparto:'El perfil no coincide con el reparto de Lya y Alfi.',
  audio:'Revisa español, PCM a 16 kHz y el límite de dos minutos.',
  privacidad:'Este perfil no cumple la configuración de privacidad del salón.',
  presupuesto:'No hay dos minutos disponibles para el ensayo.',
  consulta:'No se pudo comprobar el perfil en ElevenLabs.',
};

export default function Voces({llamada,volver}) {
  const {user}=useAuth();
  const diagnostico=useServerFn(sesionSalon);
  const [resultado,actualizar]=useState({ estado:'' });
  const { estado, ajustes }=resultado;
  const [aceptado,aceptar]=useState(false);
  const [texto,escribir]=useState('');
  const [error,avisar]=useState('');
  async function comprobar(){
    aceptar(false);
    actualizar({ estado:'pendiente' });
    try { actualizar(await diagnostico({data:{accion:'comprobar'}})); }
    catch { actualizar({ estado:'consulta' }); }
  }
  async function enviar(){
    try { await llamada.enviar(texto,[]); escribir(''); avisar(''); }
    catch { avisar('No se pudo enviar. Revisa la llamada.'); }
  }
  return <div className="sb-voces">
    {llamada.activa?<><p aria-live="polite">{llamada.voz==='duo'?'Lya y Alfi':'Lya'} · {llamada.estado==='en_llamada'?'Voz y texto':'Conectando…'}</p>
      <div className="sb-subtitulos" aria-live="polite">{llamada.mensajes.slice(-3).map((m,i)=>
        <p key={i}><b>{m.quien==='tu'?'Tú':llamada.voz==='duo'?'Dúo':'Lya'}</b> · {m.texto}</p>)}</div>
      {llamada.estado==='en_llamada' && !llamada.escuchaPrivada && <>
        <textarea aria-label="Mensaje de la llamada" maxLength={20000} value={texto} onChange={e=>escribir(e.target.value)}/>
        <button disabled={!texto.trim()} onClick={enviar}>Enviar a la llamada</button>
        <button onClick={llamada.alternarMicro}>{llamada.muted?'Activar micrófono':'Silenciar'}</button></>}
      <button onClick={llamada.colgar}>Colgar</button>
    </>:<>
      <p>Dos voces · Una sesión privada de ElevenAgents. El ensayo termina al salir del salón o cambiar de pestaña.</p>
      {user?.role==='admin'?<>
        <button disabled={estado==='pendiente'} onClick={comprobar}>Comprobar dúo sin llamar</button>
        {estado==='listo'?<>
          <label className="sbo-aceptar"><input type="checkbox" checked={aceptado} onChange={e=>aceptar(e.target.checked)}/>{AVISO_DUO}</label>
          <button disabled={!aceptado} className="sbo-primary" onClick={()=>{aceptar(false);llamada.empezar({accion:'llamar',aceptado:true,version:VERSION_DUO});}}>Llamar al dúo</button>
        </>:<>
          <p role="status">{estado==='pendiente'?'Comprobando…':estados[estado]}</p>
          {!!ajustes?.length && <details>
            <summary>Ajustes por revisar en Base44 ({ajustes.length})</summary>
            <ul>{ajustes.map(nombre=><li key={nombre}><code>{nombre}</code></li>)}</ul>
          </details>}
        </>}
      </>:<p>El dúo está en revisión privada. Puedes seguir con la guía escrita o consultar la voz de Lya en Agent Connect.</p>}
      {llamada.error && <p role="status">{llamada.error}</p>}
      <button onClick={volver}>Guía escrita</button><Link to="/agent-connect">Abrir Agent Connect</Link>
    </>}
    {error && <p role="alert">{error}</p>}
  </div>;
}
