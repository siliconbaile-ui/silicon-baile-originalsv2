import { useEffect, useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowLeft, AudioLines, ChevronRight, Crosshair, Disc3, Film, Headphones, Map, Mic, Orbit, Pause, PhoneOff, Play, X } from 'lucide-react';
import { useAgentCall } from '@/lib/agent-call';
import { useAudio } from '@/lib/audio-engine';
import TomaLocal from './TomaLocal';
import './salon.css';

const zonas = [
  { id:'esclusa', nombre:'Pista', piso:'01', area:'02 · Silicon Baile', icono:Orbit, titulo:'Salón orbital',
    guia:[['Lya','Bienvenido a bordo. ¿Qué historia te gustaría contar?'],['Alfi','Si ya tienes una idea, subamos al estudio. Si buscas el ritmo, ven a la mesa.']] },
  { id:'mesa', nombre:'Consola', piso:'01', area:'02 · Silicon Baile', icono:Disc3, titulo:'DJ Astroturista',
    guia:[['DJ Astroturista','Acércate a la tabla. ¿Cómo quieres que empiece tu historia?'],['Lya','En la cabina puedes escuchar dos pistas y decidir dónde dejar un silencio.']] },
  { id:'puente', nombre:'Estudio', piso:'02', area:'03 · Crear', icono:Mic, titulo:'Estudio de grabación',
    guia:[['Lya','Imagina que alguien acaba de entrar. ¿Qué le dirías en un minuto?'],['Alfi','Graba una idea. Después podemos revisar qué se entiende y qué falta probar.']] },
];

function Referencia({ visible, ocupado, mostrarFotos, cargado, disponible }) {
  const [url, cargar]=useState('');
  const [error, avisar]=useState('');
  const [preparando, preparar]=useState(false);
  const [compatible, aceptar]=useState(false);
  const ref=useRef(null);
  const tarea=useRef(null);
  useEffect(()=>()=>tarea.current?.abort(),[]);
  useEffect(()=>()=>{ if(url) URL.revokeObjectURL(url); },[url]);
  useEffect(()=>{ if (!visible || ocupado) { ref.current?.pause(); tarea.current?.abort(); } },[visible,ocupado]);
  async function proyectar() {
    const v=ref.current;
    if (!v || preparando || !compatible) return;
    const op=new AbortController();
    tarea.current=op;
    const espera=setTimeout(()=>op.abort(),16000);
    const fotos=[];
    v.pause();
    v.controls=false;
    preparar(true);
    avisar('');
    try {
      for(const t of [12,37,235]) {
        if (op.signal.aborted) return;
        await new Promise((resolve,reject)=>{
          op.signal.addEventListener('abort',reject,{once:true});
          v.addEventListener('seeked',resolve,{once:true,signal:op.signal});
          v.currentTime=t;
        });
        const c=document.createElement('canvas');
        c.width=960;
        c.height=540;
        c.getContext('2d').drawImage(v,0,0,c.width,c.height);
        fotos.push(c);
      }
      if (!op.signal.aborted) mostrarFotos(fotos);
    } catch { avisar('No se pudieron leer las tres escenas. Vuelve a abrir el corte.'); }
    finally {
      clearTimeout(espera);
      op.abort();
      v.controls=true;
      preparar(false);
    }
  }
  return <div hidden={!visible} className="sbo-video">
    <p>Corte de revisión de cinco minutos. Elige tu MP4 de SB001 para verlo aquí. Solo se abre en este dispositivo.</p>
    <input type="file" accept="video/mp4" disabled={preparando} aria-label="Abrir corte local de SB001" onChange={e=>{
      const f=e.target.files?.[0];
      if (!f) return;
      avisar('');
      aceptar(false);
      mostrarFotos(null);
      cargar(URL.createObjectURL(f));
      e.target.value='';
    }}/>
    {url && !ocupado && <><video ref={ref} src={url} controls playsInline preload="metadata" onError={()=>avisar('El navegador no puede reproducir este archivo.')}
      onLoadedMetadata={e=>{
        const coincide=Math.abs(e.target.duration-300)<2;
        aceptar(coincide);
        if (!coincide) avisar('La duración difiere del corte. Los tiempos pueden variar.');
      }}/>
      {disponible && compatible && <button className="sbo-primary" disabled={preparando} onClick={proyectar}>
        {preparando?'Leyendo fotogramas…':cargado?'Actualizar los monitores':'Mostrar fotogramas en el salón'}</button>}
      {!preparando && <>
      <div className="sbo-row">{[['Lya',12],['Alfi',40],['DJ Astroturista',235],['Tabla',259]].map(([nombre,t])=>
        <button key={nombre} onClick={()=>{ref.current.pause(); ref.current.currentTime=t;}}>{nombre}</button>)}</div>
      <button onClick={()=>{cargar('');avisar('');mostrarFotos(null);}}>Cerrar archivo y retirar imágenes</button></>}</>}
    {ocupado && <p>Pausa la radio o finaliza la llamada para ver el corte.</p>}
    {error && <p role="status">{error}</p>}
  </div>;
}

export default function SalonOrbital() {
  const [lugar, situar]=useState('esclusa');
  const [frase, pasar]=useState(0);
  const [vista, elegir]=useState('pendiente');
  const [mapa, verMapa]=useState(false);
  const [panel, abrir]=useState('');
  const [cargado, indicar]=useState(false);
  const [pausa, pausar]=useState(false);
  const [reducido, reducir]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [oculto, ocultar]=useState(document.hidden);
  const escena=useRef(null), motor=useRef(null), opciones=useRef({}), dialogo=useRef(null);
  const llamada=useAgentCall();
  const {status}=useAudio();
  const ocupado=llamada.activa || ['loading','playing','buffering'].includes(status);
  const zona=zonas.find(z=>z.id===lugar);
  const plano=mapa || vista==='plano';
  const quieto=pausa || reducido || oculto || plano || Boolean(panel);
  const habla=llamada.estado==='en_llamada' && llamada.hablando && !llamada.escuchaPrivada;

  function ir(id) { situar(id); pasar(0); verMapa(false); motor.current?.centrar(); }
  function mostrarFotos(fotos) {
    motor.current?.monitores(fotos);
    indicar(Boolean(fotos));
    if (fotos) { abrir(''); verMapa(false); }
  }
  useEffect(()=>{
    opciones.current={lugar,quieto,habla};
    motor.current?.invalidar();
  },[lugar,quieto,habla]);
  useEffect(()=>{
    const m=matchMedia('(prefers-reduced-motion: reduce)');
    const movimiento=()=>reducir(m.matches);
    const visibilidad=()=>ocultar(document.hidden);
    m.addEventListener('change',movimiento);
    document.addEventListener('visibilitychange',visibilidad);
    let vigente=true;
    function perder() {
      if (!vigente) return;
      motor.current?.eliminar();
      motor.current=null;
      elegir('plano');
    }
    import('./salon-3d').then(({montarSalon})=>{
      if (!vigente) return;
      motor.current=montarSalon(escena.current,opciones,perder);
      elegir('3d');
    }).catch(perder);
    return ()=>{
      vigente=false;
      motor.current?.eliminar();
      motor.current=null;
      m.removeEventListener('change',movimiento);
      document.removeEventListener('visibilitychange',visibilidad);
    };
  },[]);
  useEffect(()=>{
    if (panel) dialogo.current.showModal();
    else dialogo.current.close();
  },[panel]);
  useEffect(()=>{
    if (quieto || llamada.activa || frase!==0) return;
    const t=setTimeout(()=>pasar(1),8500);
    return ()=>clearTimeout(t);
  },[quieto,lugar,frase,llamada.activa]);
  useEffect(()=>{
    const tecla=e=>{
      if (panel || e.altKey || e.metaKey || e.ctrlKey || e.target.closest('input,textarea,select,[contenteditable]')) return;
      const i=zonas.findIndex(z=>z.id===lugar);
      const k=e.key.toLowerCase();
      if (['1','2','3'].includes(k)) ir(zonas[Number(k)-1].id);
      else if (['arrowup','w','arrowright','d'].includes(k)) ir(zonas[(i+1)%3].id);
      else if (['arrowdown','s','arrowleft','a'].includes(k)) ir(zonas[(i+2)%3].id);
      else if (k==='g' && vista==='3d') verMapa(v=>!v);
      else if (k==='e') abrir(lugar==='puente'?'toma':'corte');
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown',tecla);
    return ()=>window.removeEventListener('keydown',tecla);
  },[panel,lugar,vista]);
  const [quien,texto]=zona.guia[frase];
  return <section className="sbo" aria-label="Salón de Silicon Baile" data-vista={plano?'plano':vista} data-lugar={lugar}>
    <canvas ref={escena} className="sbo-lienzo" aria-label="Interior 3D. Arrastra para mirar. Flechas para recorrer."/>
    {plano && <div className="sbo-mapa" aria-label="Mapa de la nave">
      <span>01 · Mando privado</span>
      <button onClick={()=>ir('puente')}>03 Crear<br/>Estudio</button>
      <button onClick={()=>ir('mesa')}>02 Silicon Baile<br/>Consola</button>
      <Link to="/agent-connect">04 Conectar<br/>Agentes</Link>
      <button onClick={()=>ir('esclusa')}>05 Embarque → Pista</button>
    </div>}
    <div className="sbo-top">
      <a href="#observatorio" aria-label="Volver al observatorio"><ArrowLeft/><span>Observatorio</span></a>
      <div className="sbo-title"><small>{zona.area} · Piso {zona.piso}</small><h1>{zona.titulo}</h1>
        {cargado && !plano && <small>SB001 · Fotogramas locales</small>}</div>
      <div className="sbo-row">
        <button onClick={()=>abrir('corte')} aria-label="Ver corte local SB001" title="Ver corte local SB001"><Film/></button>
        {vista==='3d' && <>
          {!plano && <button onClick={()=>motor.current?.centrar()} aria-label="Centrar vista" title="Centrar vista"><Crosshair/></button>}
          <button onClick={()=>verMapa(!mapa)} aria-label={plano?'Volver a 3D':'Mapa 2D'} title={plano?'Volver a 3D':'Mapa 2D'}>{plano?'3D':<Map/>}</button>
        </>}
        {!reducido && !plano && <button aria-label={pausa?'Reanudar sala':'Pausar sala'} title={pausa?'Reanudar sala':'Pausar sala'} onClick={()=>pausar(!pausa)}>{pausa?<Play/>:<Pause/>}</button>}
      </div>
    </div>
    {vista==='pendiente' && <p role="status" className="sbo-load">Abriendo el salón…</p>}
    <div className="sbo-base">
      {!plano && !llamada.activa && <div className="sbo-relato">
        <button onClick={()=>pasar(1-frase)} aria-label="Cambiar turno de la guía">
          <span><b>{quien}</b> · Guía escrita</span>{texto}<ChevronRight/>
        </button>
      </div>}
      {llamada.activa && <div className="sbo-row sbo-call">
        <span role="status">Lya · {llamada.estado!=='en_llamada'?'Conectando…':llamada.escuchaPrivada?'Escucha privada':habla?'Hablando':llamada.muted?'Micrófono silenciado':'En llamada'}</span>
        {llamada.estado==='en_llamada' && !llamada.escuchaPrivada && <button onClick={llamada.alternarMicro}>{llamada.muted?'Activar micrófono':'Silenciar'}</button>}
        <button onClick={llamada.colgar}><PhoneOff/>Colgar</button>
      </div>}
      <div className="sbo-destinos">
        <nav aria-label="Recorrer el salón">{zonas.map(({id,nombre,icono:Icon})=>
          <button key={id} aria-current={lugar===id?'step':undefined} onClick={()=>ir(id)}><Icon/>{nombre}</button>)}</nav>
        <div className="sbo-row">
          <Link to="/agent-connect"><AudioLines/>{llamada.activa?'Volver a Lya':'Hablar con Lya'}</Link>
          {lugar==='puente'?<button className="sbo-primary" onClick={()=>abrir('toma')}><Mic/>Mi toma</button>
            :lugar==='mesa'?<a className="sbo-primary" href="#cabina-dj"><Headphones/>Mezclar</a>
              :<button className="sbo-primary" onClick={()=>ir('puente')}>Subir al estudio<ChevronRight/></button>}
        </div>
      </div>
    </div>
    <dialog ref={dialogo} onCancel={()=>abrir('')} aria-label={panel==='corte'?'Corte local SB001':'Mi toma privada'}>
      <div className="sbo-row"><h2>{panel==='corte'?'SB001 · Revisión local':'Mi toma privada'}</h2>
        <button onClick={()=>abrir('')} aria-label="Cerrar"><X/></button></div>
      <TomaLocal ocupado={ocupado} abierto={panel==='toma'}/>
      <Referencia visible={panel==='corte'} ocupado={ocupado} mostrarFotos={mostrarFotos} cargado={cargado} disponible={vista==='3d'}/>
    </dialog>
  </section>;
}
