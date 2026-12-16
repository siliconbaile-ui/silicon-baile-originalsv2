import { transcribir } from '@/lib/acta-consentimiento';
import { Mic, PhoneOff, Send } from 'lucide-react';
import { TEXTO_CONSENTIMIENTO_LLAMADA, TEXTO_PRUEBA_LYA, VERSION_CONSENTIMIENTO_LLAMADA } from '@/lib/agente-consentimiento';
import { useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/AuthContext';
import { sesionSalon, estadoVozPruebaLya } from '@/lib/agente.functions';
import { AVISO_DUO, VERSION_DUO } from '@/lib/salon-voz';

const estados={
  entorno:'Activa Datos de prueba en la rama para revisar el dúo.',
  clave:'Falta la conexión de ElevenLabs en el servidor.',
  vinculo:'Vincula el espacio Grant de Silicon Baile en Base44 antes de probar el dúo.',
  autorizacion:'La versión elegida aún requiere autorización para usar ambas voces.',
  workspace:'No se ha podido confirmar el espacio Grant de Silicon Baile.',
  version:'Falta la versión autorizada del agente de dos voces.',
  voces:'No se verificaron las dos voces originales.',
  reparto:'Revisa las voces y el saludo de la versión autorizada. Lya guía la cabina y Alfi es el DJ Astroturista.',
  audio:'Revisa español, PCM a 16 kHz y el límite de dos minutos.',
  privacidad:'Este perfil no cumple la configuración de privacidad del salón.',
  presupuesto:'No hay dos minutos disponibles para el ensayo.',
  consulta:'No se pudo comprobar el perfil en ElevenLabs.',
};

function AccesoLya({llamada, user}) {
  const verificar=useServerFn(estadoVozPruebaLya);
  const voz=useQuery({
    queryKey:['lya-voz-prueba',user.id],
    queryFn:()=>verificar(), retry:false, staleTime:30000, refetchOnWindowFocus:false,
  });
  const [elegida,elegir]=useState(false);
  const habitual=voz.data?.vozHabitual===true;
  const ensayo=user.role==='admin' && voz.data?.enPruebas===true && voz.data?.perfil?.listo===true;
  if(voz.isFetching)return <p role="status">Comprobando la voz de Lya…</p>;
  if(voz.isError || voz.data?.configurada===false || (!habitual && !ensayo))return <>
    <p role="status">{voz.isError?'No se pudo verificar la voz de Lya.':'La voz de Lya está en pausa.'}</p>
    <button onClick={()=>voz.refetch()}>Volver a verificar a Lya</button>
  </>;
  const prueba=ensayo && (!habitual || elegida);
  return <div className="sbo-voz-individual">
    <strong>Solo Lya · Llamada privada</strong>
    {habitual && ensayo && <label className="sbo-aceptar"><input type="checkbox" checked={elegida} onChange={e=>elegir(e.target.checked)}/>Usar Lya de prueba con herramientas</label>}
    <p>Al aceptar, envías tu voz y los mensajes que escribas a ElevenLabs. La radio se pausa y tu conversación queda fuera de la emisión.</p>
    {prueba && <p>{TEXTO_PRUEBA_LYA}</p>}
    <details><summary>Privacidad de la llamada</summary><p>{TEXTO_CONSENTIMIENTO_LLAMADA}</p></details>
    <button type="button" className="sbo-primary" onClick={()=>llamada.empezar({
      aceptado:true, version:VERSION_CONSENTIMIENTO_LLAMADA,
      usar_memoria:false, usar_agent_connect:false, probar_herramientas:prueba,
    })}><Mic/>{prueba?'Aceptar y hablar con Lya de prueba':'Aceptar y hablar con Lya'}</button>
  </div>;
}

function Conversacion({llamada}) {
  const [texto,escribir]=useState('');
  const [error,avisar]=useState('');
  const nombre=llamada.voz==='duo'?'Lya y Alfi':'Lya';
  async function enviar(){
    try { await llamada.enviar(texto,[]); escribir(''); avisar(''); }
    catch { avisar('No se pudo enviar. Revisa la llamada.'); }
  }
  return <div className="sb-voces">
    <p aria-live="polite">{nombre} · {llamada.estado==='en_llamada'?'Voz y texto':'Conectando…'}</p>
    <div className="sb-subtitulos" aria-live="polite">{llamada.mensajes.slice(-3).map((m,i)=>
      <p key={i} className="whitespace-pre-wrap">{llamada.voz==='duo' && m.quien==='agente'?transcribir([m],true):<><b>{m.quien==='tu'?'Tú':nombre}</b> · {m.texto}</>}</p>)}</div>
    {llamada.estado==='en_llamada' && !llamada.escuchaPrivada && <>
      <textarea aria-label="Mensaje de la llamada" placeholder={llamada.voz==='duo'?'Alfi, ¿qué mezclarías hoy?':'Escribe mientras hablamos…'} maxLength={20000} value={texto} onChange={e=>{escribir(e.target.value);llamada.avisarActividad();}}/>
      <button disabled={!texto.trim()} onClick={enviar}><Send/>Enviar a la llamada</button>
    </>}
    <div className="sbo-row">
      {llamada.estado==='en_llamada' && !llamada.escuchaPrivada &&
        <button onClick={llamada.alternarMicro}>{llamada.muted?'Activar micrófono':'Silenciar'}</button>}
      <button onClick={llamada.colgar}><PhoneOff/>Colgar</button>
    </div>
    {error && <p role="alert">{error}</p>}
  </div>;
}

function Acceso({llamada,user,volver}) {
  const diagnostico=useServerFn(sesionSalon);
  const admin=user.role==='admin';
  const consulta=useQuery({
    queryKey:['silicon-salon-duo',user.id],
    queryFn:()=>diagnostico({data:{accion:'comprobar'}}),
    enabled:admin, retry:false, gcTime:0, refetchOnWindowFocus:false,
  });
  const { ajustes }=consulta.data || {};
  const estado=consulta.isFetching?'pendiente':consulta.isError?'consulta':consulta.data?.estado;
  const [aceptado,aceptar]=useState(false);
  const [individual,elegir]=useState(false);
  const listo=admin && estado==='listo';
  return <div className="sb-voces">
    {llamada.error && <p role="alert">{llamada.error}</p>}
    {estado==='pendiente'?<p role="status">Verificando el dúo…</p>:listo && !individual ? <>
      <p>Lya es la agente de a bordo. Alfi es el DJ Astroturista. Di su nombre para darle la palabra. El ensayo termina al salir del salón o cambiar de pestaña.</p>
      <label className="sbo-aceptar"><input type="checkbox" checked={aceptado} onChange={e=>aceptar(e.target.checked)}/>{AVISO_DUO}</label>
      <button disabled={!aceptado} className="sbo-primary" onClick={()=>llamada.empezar({accion:'llamar',aceptado:true,version:VERSION_DUO})}><Mic/>Llamar al dúo</button>
      <button onClick={()=>{aceptar(false);elegir(true);}}>Hablar solo con Lya</button>
    </> : <>
      {!listo && <p role="status">Alfi no está disponible en esta cabina.</p>}
      <AccesoLya llamada={llamada} user={user}/>
      {listo && <button onClick={()=>elegir(false)}>Volver al dúo</button>}
      {admin && !listo && estado!=='pendiente' && <details>
        <summary>{ajustes?.length?'Ajustes por revisar en Base44 ('+ajustes.length+')':'Estado del dúo'}</summary>
        <p>{estados[estado] || estados.consulta}</p>
        {ajustes?.length>0 && <ul>{ajustes.map(nombre=><li key={nombre}><code>{nombre}</code></li>)}</ul>}
        <button onClick={()=>consulta.refetch()}>Comprobar dúo sin llamar</button>
      </details>}
    </>}
    <button className="sbo-escrita" onClick={volver}>Guía escrita</button>
  </div>;
}

export default function Voces({llamada,volver}) {
  const {user,isLoadingAuth,navigateToLogin}=useAuth();
  if(llamada.activa)return <Conversacion llamada={llamada}/>;
  if(user && !isLoadingAuth)return <Acceso key={user.id} user={user} llamada={llamada} volver={volver}/>;
  return <div className="sb-voces">
    {isLoadingAuth?<p role="status">Comprobando acceso…</p>:<>
      <p>Inicia sesión para consultar las voces disponibles en la cabina.</p>
      <button className="sbo-primary" onClick={navigateToLogin}>Iniciar sesión</button>
    </>}
    <button onClick={volver}>Guía escrita</button>
  </div>;
}
