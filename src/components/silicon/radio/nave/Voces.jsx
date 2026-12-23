import tripulacion from '../../art/tripulacion.webp?no-inline';
import { Mic, MicOff, PhoneOff, Send } from 'lucide-react';
import { TEXTO_CONSENTIMIENTO_LLAMADA, TEXTO_PRUEBA_LYA, VERSION_CONSENTIMIENTO_LLAMADA } from '@/lib/agente-consentimiento';
import { useEffect, useRef, useState } from 'react';
import { useServerFn } from '@tanstack/react-start';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/lib/AuthContext';
import { sesionSalon, estadoVozPruebaLya } from '@/lib/agente.functions';
import { AVISO_DUO, VERSION_DUO, fragmentosDeVoz } from '@/lib/salon-voz';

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

function Reparto({voz="duo", turno}) {
  return <div className="sbo-reparto">
    {['Lya','Alfi'].filter(nombre=>voz==='duo' || voz===nombre.toLowerCase()).map(nombre=>
      <div key={nombre} data-voz={nombre.toLowerCase()} data-activo={turno===nombre.toLowerCase()}>
        <span className="sbo-rostro"><img alt="" src={tripulacion} width="1254" height="1254"/></span>
        <span><strong>{nombre}</strong><small>{nombre==='Lya'?'Anfitriona IA':'DJ Astroturista · IA'}</small></span>
      </div>)}
  </div>;
}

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
    <p role="status">{voz.isError?'No se pudo verificar la voz de Lya.':voz.data?.motivo || 'La voz de Lya está en pausa.'}</p>
    <button onClick={()=>voz.refetch()}>Volver a verificar a Lya</button>
  </>;
  const prueba=ensayo && (!habitual || elegida);
  return <div className="sbo-voz-individual">
    <Reparto voz="lya"/>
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
  const [enviando,enviarEnCurso]=useState(false);
  const registro=useRef(null);
  const conectada=llamada.estado==='en_llamada';
  const conversar=conectada && !llamada.escuchaPrivada;
  const turno=conversar && llamada.hablando ? llamada.vozAudible : null;
  const titulo=turno==='alfi'?'Alfi está hablando':turno==='lya'?'Lya está hablando':'Voz de la cabina';
  const ultimo=llamada.mensajes.at(-1);
  useEffect(()=>{
    const panel=registro.current;
    if(panel)panel.scrollTop=panel.scrollHeight;
  },[ultimo?.texto,llamada.mensajes.length]);

  async function enviar(){
    if(!texto.trim() || enviando)return;
    enviarEnCurso(true);
    try {
      await llamada.enviar(texto,[]);
      escribir(actual=>actual===texto?'':actual);
      avisar('');
    }catch{
      avisar('No se pudo enviar. Revisa la llamada.');
    }finally{
      enviarEnCurso(false);
    }
  }
  return <div className="sb-voces">
    <Reparto voz={llamada.voz} turno={turno}/>
    <p role="status">{!conectada?'Conectando…':llamada.escuchaPrivada?'Escucha privada':turno?titulo:llamada.muted?'Micrófono silenciado':'Micrófono activo'}</p>
    <div ref={registro} className="sb-subtitulos" role="log" aria-label="Últimos mensajes de la cabina">
      {llamada.mensajes.slice(-3).map((m,i)=>
        <p key={Math.max(0,llamada.mensajes.length-3)+i} data-propio={m.quien==='tu'}>
          {fragmentosDeVoz(m,llamada.voz).map(({nombre,texto},j)=>
            <span key={j}><b>{nombre}</b> · {texto}</span>)}
        </p>)}
    </div>
    {conversar && <div className="sbo-escribir">
      <textarea aria-label="Mensaje de la llamada" rows={2} placeholder={llamada.voz==='duo'?'Alfi, ¿qué mezclarías hoy?':'Escribe mientras hablamos…'} maxLength={20000} value={texto} onChange={e=>{escribir(e.target.value);llamada.avisarActividad();}}/>
      <button aria-label="Enviar a la llamada" title="Enviar a la llamada" className="sbo-primary" disabled={!texto.trim() || enviando} onClick={enviar}><Send/></button>
    </div>}
    <div className="sbo-row sbo-llamada">
      {conversar && <button aria-pressed={llamada.muted} onClick={llamada.alternarMicro}>
        {llamada.muted?<MicOff/>:<Mic/>}{llamada.muted?'Activar micrófono':'Silenciar'}
      </button>}
      {conectada && llamada.escuchaPrivada && <button onClick={llamada.volverAVoz}>Volver a conversar</button>}
      <button className="sbo-colgar" onClick={llamada.colgar}><PhoneOff/>Colgar</button>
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
      <Reparto/>
      <p>Di «Lya» o «Alfi» para darle la palabra. El ensayo termina al salir del salón o cambiar de pestaña.</p>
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
