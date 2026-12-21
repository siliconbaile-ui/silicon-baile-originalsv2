import { MixPanel } from '../../player/mix-panel';
import { fragmentosDeVoz } from '@/lib/salon-voz';
import { transcribir } from '@/lib/acta-consentimiento';
import EtapaNave from './EtapaNave';
import { cargarEscena } from './carga-salon';
import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useBlocker } from '@tanstack/react-router';
import MandoPaseo from './MandoPaseo';
import { RotateCw, Footprints, Aperture, FileText, LockKeyhole } from 'lucide-react';
import { planos } from './planos';
import { ArrowLeft, AudioLines, ChevronRight, Crosshair, Disc3, Film, Headphones, Map, Mic, Orbit, Pause, PhoneOff, Play, X } from 'lucide-react';
import { useAgentCall } from '@/lib/agent-call';
import { protegeVoz } from '@/lib/dj-auto';
import { useAudio } from '@/lib/audio-engine';
import TomaLocal from './TomaLocal';
import Voces from './Voces';
import './salon.css';
import tripulacion from '../../art/tripulacion.webp?no-inline';

const cargarActaLlamada = () => import('../../agent/ActaLlamada');
const cargarDjBooth = () => import('../../DjBooth');

const zonas = [
  { id:'esclusa', nombre:'Pista', piso:'01', area:'02 · Silicon Baile', icono:Orbit, titulo:'Salón orbital',
    guia:[['Lya','Bienvenido a bordo. ¿Qué historia te gustaría contar?'],['Alfi','Si ya tienes una idea, subamos al estudio. Si buscas el ritmo, ven a la mesa.']] },
  { id:'mesa', nombre:'Consola', piso:'01', area:'02 · Silicon Baile', icono:Disc3, titulo:'DJ Astroturista',
    guia:[['DJ Astroturista','Acércate a la tabla. ¿Cómo quieres que empiece tu historia?'],['Lya','En la cabina puedes escuchar dos pistas y decidir dónde dejar un silencio.']] },
  { id:'puente', nombre:'Estudio', piso:'02', area:'03 · Crear', icono:Mic, titulo:'Estudio de grabación',
    guia:[['Lya','Imagina que alguien acaba de entrar. ¿Qué le dirías en un minuto?'],['Alfi','Graba una idea. Después podemos revisar qué se entiende y qué falta probar.']] },
  { id:'mando', nombre:'Mando', piso:'02', area:'01 · Mirador', icono:LockKeyhole, titulo:'Puente de B2Bytes',
    guia:[['Alfi','Este es el exterior del mando privado. Para entrar, vuelve a la pestaña original de B2Bytes.'],['Lya','Tu caso sigue en B2Bytes. En este mirador puedes ver la pista y volver al estudio.']] },
];

function Referencia({ visible, ocupado, mostrarFotos, cargado, disponible }) {
  const [url, cargar]=useState('');
  const [error, avisar]=useState('');
  const [preparando, preparar]=useState(false);
  const [compatible, aceptar]=useState(false);
  const ref=useRef(null);
  const tarea=useRef(null);
  async function retratos(e) {
    const archivo=e.target.files?.[0];
    e.target.value='';
    if (!archivo || preparando) return;
    preparar(true);
    avisar('');
    const op=new AbortController();
    tarea.current=op;
    let imagen;
    try {
      if (archivo.size>8000000) throw Error();
      imagen=await createImageBitmap(archivo);
      if(op.signal.aborted)return;
      if(imagen.width!==1254 || imagen.height!==1254) throw Error();
      const paneles=[0,627].map(x=>{
        const c=document.createElement('canvas');
        c.width=c.height=627;
        c.getContext('2d').drawImage(imagen,x,0,627,627,0,0,627,627);
        return c;
      });
      mostrarFotos(paneles,true);
    } catch { avisar('Usa el archivo cuadrado de tripulación de B2Bytes de 1254 × 1254 píxeles.'); }
    finally { imagen?.close(); preparar(false); }
  }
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
    {disponible && <label>Retratos de Lya y Alfi · archivo local de B2Bytes
      <input type="file" disabled={preparando || ocupado} accept="image/webp,image/png" onChange={retratos}/></label>}
    {cargado && <button onClick={()=>mostrarFotos(null)}>Restaurar tripulación</button>}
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

export default function SalonOrbital({ catalogo, entradaVoz=false, llegada=null }) {
  const [paseo, recorrer]=useState(llegada);
  const [piso, nivelar]=useState('01');
  const [cerca, acercar]=useState(null);
  const [flota, flotar]=useState(false);
  const [lugar, situar]=useState(entradaVoz?'puente':'esclusa');
  const [encuadre, encuadrar]=useState(0);
  const siguiente=(encuadre+1)%planos[lugar].length;
  const [bailando,bailar]=useState(false);
  const [frase, pasar]=useState(0);
  const [vista, elegir]=useState('pendiente');
  const [intento, reiniciar]=useState(0);
  const respaldo=useRef(null);
  const fallo3d=({demora:'El 3D tarda en cargar',fallo:'3D no disponible',interrumpido:'3D interrumpido'})[vista];
  function reintentar() {
    verMapa(false);
    elegir('pendiente');
    reiniciar(i=>i+1);
  }
  const [mapa, verMapa]=useState(false);
  const [panel, abrir]=useState(entradaVoz?'guia':'');
  const [revisando,revisar]=useState(false);
  const [cargado, indicar]=useState(false);
  const [pendiente, cuidar]=useState(false);
  const [objetivo, escribir]=useState('');
  const [idea, proponer]=useState('');
  const [confirmar, preguntar]=useState(false);
  const [dialogoVoz, mostrarVoz]=useState(entradaVoz);
  const salida='Tu toma o borrador privado se perderá al salir del salón. ¿Quieres salir igualmente?';
  const conTrabajo=pendiente || !!objetivo || !!idea;
  const autorizada=useRef(false);
  function salir(e){
    if(!conTrabajo || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)return;
    if(!window.confirm(salida)) { e.preventDefault(); return; }
    autorizada.current=true;
  }
  useBlocker({ disabled:!conTrabajo, enableBeforeUnload:conTrabajo,
    shouldBlockFn:({current,next})=>current.pathname!==next.pathname && !window.confirm(salida) });
  useEffect(()=>{
    if(!conTrabajo)return;
    const prevenir=e=>{
      if(window.location.hash===(entradaVoz?'#hablar':'#salon-orbital') || autorizada.current || window.confirm(salida))return;
      e.stopImmediatePropagation();
      window.history.replaceState(window.history.state,'',entradaVoz?'#hablar':'#salon-orbital');
    };
    window.addEventListener('hashchange',prevenir,true);
    return ()=>window.removeEventListener('hashchange',prevenir,true);
  },[conTrabajo,entradaVoz]);
  const [pausa, pausar]=useState(false);
  const [reducido, reducir]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [oculto, ocultar]=useState(document.hidden);
  const escena=useRef(null), motor=useRef(null), opciones=useRef({}), dialogo=useRef(null);
  const llamada=useAgentCall();
  const duo=llamada.voz==='duo';
  const finVoz=!llamada.activa && (llamada.voz==='lya' || duo) && llamada.mensajes.length>0;
  useEffect(()=>{
    if(!finVoz){
      revisar(false);
      abrir(p=>p==='acta'?'':p);
    }
  },[finVoz]);
  const actual=useRef(llamada);
  actual.current=llamada;
  const sesionVista=useRef(llamada.inicio);
  useEffect(()=>{
    // Apartar el panel una sola vez al conectar. Conservar sala, cámara y borradores.
    if(llamada.estado!=='en_llamada' || sesionVista.current===llamada.inicio)return;
    sesionVista.current=llamada.inicio;
    abrir(p=>p==='guia'?'':p);
  },[llamada.estado,llamada.inicio]);
  useEffect(()=>{
    const fin=()=>{if(actual.current.voz==='duo' && actual.current.activa)actual.current.colgar();};
    const visibilidad=()=>{if(document.hidden)fin();};
    document.addEventListener('visibilitychange',visibilidad);
    return ()=>{document.removeEventListener('visibilitychange',visibilidad);fin();};
  },[]);
  const {status,dj,analyser,seek,current}=useAudio();
  const tempo=useRef(null);
  const mesaManual=useRef(null);
  const moverFader=useCallback(estado=>{
    mesaManual.current=estado;
    motor.current?.invalidar();
  },[]);
  const proxima=dj && (dj.lista[dj.indice+1] || (dj.bucle && dj.lista[0]));
  const adelantar=dj && proxima && dj.lista.length>1 && status==='playing' &&
    !dj.cruce && dj.duracion-dj.tiempo>12;
  const setOpenMix=useContext(MixPanel);
  const disponible=!!dj && !llamada.activa && !finVoz;
  useEffect(()=>{
    if(!disponible || !setOpenMix) return;
    setOpenMix(()=>()=>abrir('mezcla'));
    return ()=>setOpenMix(null);
  },[disponible,setOpenMix]);
  const ocupado=llamada.activa || ['loading','playing','buffering'].includes(status);
  const zona=zonas.find(z=>z.id===lugar);
  const plano=mapa || !!fallo3d;
  const quieto=pausa || reducido || oculto || plano || Boolean(panel);
  const habla=llamada.estado==='en_llamada' && llamada.hablando && !llamada.escuchaPrivada;

  function conversar(){ mostrarVoz(true); abrir('guia'); }
  const embarque=useRef(llegada);
  const pistaPendiente=useRef(false);
  function caminar() {
    embarque.current=llegada||'recepcion';
    bailar(false);
    acercar(null);
    recorrer(llegada||'recepcion');
    motor.current?.centrar();
    escena.current?.focus({preventScroll:true});
    pausar(false);
  }
  function entrar() {
    if (!cerca || (cerca==='mesa' && llamada.activa)) return;
    if (cerca==='esclusa') {
      if (flota) motor.current?.flotar();
      bailar(anterior=>!anterior);
      escena.current?.focus({preventScroll:true});
      return;
    }
    if (cerca==='mesa') {
      abrir('mezcla');
      return;
    }
    ir(cerca);
  }
  function irAPista() {
    abrir('');
    // La cabina convencional mantiene su plano en primera persona.
    if(!embarque.current || vista!=='3d') {
      ir('esclusa',true);
      return;
    }
    verMapa(false);
    pausar(false);
    situar('esclusa');
    encuadrar(0);
    pistaPendiente.current=true;
    recorrer(embarque.current);
    bailar(true);
  }
  function ir(id,baile=false) { recorrer(null); acercar(null); bailar(baile); situar(id); encuadrar(0); pasar(0); verMapa(false); motor.current?.centrar(); }
  function mostrarFotos(fotos,atlas=false) {
    encuadrar(0);
    motor.current?.monitores(fotos,atlas);
    indicar(fotos?(atlas?'B2Bytes · Retratos locales':'SB001 · Fotogramas locales'):'');
    if (fotos) { abrir(''); verMapa(false); }
  }
  useEffect(()=>{
    opciones.current={paseo,respaldo,tempo:tempo.current,canales:dj?.canales,cruce:dj?.cruce,consola:dj?.consola,mesaManual,
      esVoz:llamada.activa || (dj?dj.vozActual:protegeVoz(current)),bpm:Number(current?.bpm), alPiso:nivelar, alAcercar:acercar, alFlotar:flotar, alMover:bailar,
      bloquearPaseo:pausa || oculto || plano || Boolean(panel), lugar,encuadre,bailando,quieto,habla,nivel:llamada.nivel,voz:llamada.vozAudible,musica:status==='playing'?analyser():null,sonando:status==='playing'};
    if (pistaPendiente.current && motor.current && paseo && !panel && !plano) {
      pistaPendiente.current=false;
      motor.current?.aPista();
      escena.current?.focus({preventScroll:true});
    }
    motor.current?.invalidar();
  },[paseo,pausa,oculto,plano,panel,lugar,encuadre,bailando,quieto,habla,llamada.nivel,llamada.vozAudible,llamada.activa,status,analyser,current,dj,vista]);
  useEffect(()=>{
    const m=matchMedia('(prefers-reduced-motion: reduce)');
    const movimiento=()=>reducir(m.matches);
    const visibilidad=()=>ocultar(document.hidden);
    m.addEventListener('change',movimiento);
    document.addEventListener('visibilitychange',visibilidad);
    return ()=>{
      m.removeEventListener('change',movimiento);
      document.removeEventListener('visibilitychange',visibilidad);
    };
  },[]);
  useEffect(()=>{
    const canvas=escena.current;
    if(!dialogo.current.open)canvas.focus({preventScroll:true});
    return cargarEscena({canvas, motor, opciones, estado:elegir, cargar:()=>import('./salon-3d')});
  },[intento]);
  const volverAlPaseo=useRef(false);
  useEffect(()=>{
    if (panel) {
      volverAlPaseo.current=panel==='mezcla' && !!paseo && !plano;
      if(volverAlPaseo.current) motor.current?.frenar();
      if(!dialogo.current.open) dialogo.current.showModal();
    } else {
      dialogo.current.close();
      if(volverAlPaseo.current && paseo && !plano) escena.current?.focus({preventScroll:true});
      volverAlPaseo.current=false;
    }
  },[panel,paseo,plano]);
  useEffect(()=>{
    if (quieto || llamada.activa || frase!==0) return;
    const t=setTimeout(()=>pasar(1),8500);
    return ()=>clearTimeout(t);
  },[quieto,lugar,frase,llamada.activa]);
  useEffect(()=>{
    const tecla=e=>{
      if (panel || e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || !e.target.closest?.(paseo?'.sbo':'.sbo-lienzo,.sbo nav') || e.target.closest('input,textarea,select,[contenteditable]')) return;
      const i=zonas.findIndex(z=>z.id===lugar);
      const k=e.key.toLowerCase();
      if (paseo && !plano) {
        if (k==='e' && !pausa && !e.repeat) { e.preventDefault(); entrar(); return; }
        if (!['1','2','3','4','r'].includes(k)) return;
      }
      if (['1','2','3','4'].includes(k)) ir(zonas[Number(k)-1].id);
      else if (['arrowup','w','arrowright','d'].includes(k)) ir(zonas[(i+1)%zonas.length].id);
      else if (['arrowdown','s','arrowleft','a'].includes(k)) ir(zonas[(i+zonas.length-1)%zonas.length].id);
      else if (k==='r' && !plano) motor.current?.girar();
      else if (k==='g' && vista==='3d') verMapa(v=>!v);
      else if (k==='e' && lugar==='mesa' && !llamada.activa) abrir('mezcla');
      else if (k==='e' && lugar!=='mesa') abrir(lugar==='puente'?'toma':'corte');
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown',tecla);
    return ()=>window.removeEventListener('keydown',tecla);
  },[panel,lugar,vista,llamada.activa,plano,paseo,pausa,cerca,flota]);
  const [quien,texto]=zona.guia[frase];
  const ultimo=llamada.mensajes.at(-1);
  const tituloPanel=panel==='acta'?'Transcripción y acta':panel==='guia'?(llamada.activa && llamada.voz==='lya'?'Lya':'Lya y Alfi'):panel==='corte'?'SB001 · Revisión local':panel==='mezcla'?'Mi mezcla privada':'Mi toma privada';
  return <section className="sbo" aria-label="Salón de Silicon Baile" data-vista={plano?'plano':vista} data-lugar={lugar} data-paseo={paseo || ''} data-plano={encuadre} data-suspension={!!paseo && flota}>
    <canvas key={intento} ref={escena} tabIndex={0} className="sbo-lienzo" aria-label="Interior 3D. Arrastra 360°. R para dar media vuelta. Flechas para recorrer."/>
    {plano && <div className="sbo-mapa" aria-label="Mapa de la nave">
      <button onClick={()=>ir('mando')}><LockKeyhole/>01 · Mando privado · Exterior</button>
      <button onClick={()=>ir('puente')}>03 Crear<br/>Estudio</button>
      <button onClick={()=>ir('mesa')}>02 Silicon Baile<br/>Consola</button>
      <button onClick={conversar}>04 Conectar<br/>Lya y Alfi</button>
      <button onClick={()=>ir('esclusa')}>05 Embarque → Pista</button>
    </div>}
    <div className="sbo-top">
      <a href="#observatorio" onClick={salir} aria-label="Volver al observatorio"><ArrowLeft/><span>Observatorio</span></a>
      <div className="sbo-title"><small>{paseo?(flota?'Gravedad cero':'A bordo'):zona.area} · Piso {paseo?piso:zona.piso}</small>
        <h1>{paseo ? (zonas.find(z=>z.id===cerca)?.titulo || (paseo==='cowork'?'Cowork':'Recepción')) : zona.titulo}</h1>
        {fallo3d && <small role="status">{fallo3d} · Mapa 2D</small>}
        {cargado && !plano && <small>{cargado}</small>}
        {lugar==='esclusa' && !plano && <small>Figurantes digitales</small>}
        {lugar==='mando' && <small>{plano?'Volver a la pestaña de B2Bytes':'Exterior · Acceso privado'}</small>}</div>
      <div className="sbo-row">
        {fallo3d && <button onClick={reintentar} aria-label="Reintentar 3D" title="Reintentar 3D" className="sbo-primary" style={{width:'auto',paddingInline:10}}><RotateCw/>3D</button>}
        <button onClick={()=>abrir('corte')} aria-label="Ver corte local SB001" title="Ver corte local SB001"><Film/></button>
        {vista==='3d' && <>
          {!plano && <button onClick={()=>motor.current?.centrar()} aria-label="Centrar vista" title="Centrar vista"><Crosshair/></button>}
          <button onClick={()=>verMapa(!mapa)} aria-label={plano?'Volver a 3D':'Mapa 2D'} title={plano?'Volver a 3D':'Mapa 2D'}>{plano?'3D':<Map/>}</button>
        </>}
        {!reducido && !plano && <button aria-label={pausa?'Reanudar sala':'Pausar sala'} title={pausa?'Reanudar sala':'Pausar sala'} onClick={()=>pausar(!pausa)}>{pausa?<Play/>:<Pause/>}</button>}
      </div>
    </div>
    {vista==='pendiente' && !mapa && <div className="sbo-load sbo-row">
      <span role="status">Abriendo el salón…</span>
      <button onClick={()=>verMapa(true)}><Map/>Mapa 2D</button>
    </div>}
    {vista==='3d' && !plano && !paseo && !(cargado && lugar==='puente') &&
      <button className="sbo-lente" onClick={()=>{bailar(false);encuadrar(siguiente);}}
        aria-label={'Cambiar plano a '+planos[lugar][siguiente][0]} title={'Ver '+planos[lugar][siguiente][0]}>
        <Aperture/>{planos[lugar][siguiente][0]}
      </button>}
    {vista==='3d' && !plano && paseo && <span className="astra-tempo" ref={tempo} />}
    <div className={paseo?'astra-strip':'astra-free'}>
    {vista==='3d' && !plano && <button className="sbo-lente sbo-girar" onClick={()=>motor.current?.girar()} aria-label="Mirar atrás" title="Media vuelta · R"><Orbit/>360° · Girar</button>}
    {vista==='3d' && !plano && !paseo && lugar==='esclusa' && <button className="sbo-lente sbo-bailar" aria-pressed={bailando} onClick={()=>ir('esclusa',!bailando)}>{bailando?'Ver salón':'Bailar'}</button>}
    {vista==='3d' && !plano && !paseo && <button className="sbo-lente sbo-andar" title="Explorar a pie" onClick={caminar}><Footprints/>Caminar</button>}
    {vista==='3d' && !plano && paseo && <button className="sbo-lente" onClick={conversar}><AudioLines/>{llamada.activa?'Subtítulos':'Lya y Alfi'}</button>}
    {vista==='3d' && !plano && paseo && !llamada.activa && !finVoz && !dj && cerca!=='mesa' &&
      <button className="sbo-lente sbo-mezclar" onClick={()=>abrir('mezcla')}><Disc3/>Mezclar</button>}
    {vista==='3d' && !plano && paseo && !llamada.activa && !finVoz && adelantar &&
      <button className="sbo-lente sbo-mezclar" title="Avanzar a los últimos 10 segundos de este tema"
        onClick={()=>seek(dj.duracion-10)}>{dj.protegeVoz?'Ir al relevo':'Ir al fundido'}</button>}
    </div>
    <div className="sbo-base">
      {finVoz && <button className="sbo-acta" onClick={()=>{revisar(true);abrir('acta');}}><FileText/>Transcripción y acta</button>}
      {!paseo && (!plano || lugar==='mando') && !llamada.activa && !finVoz && !dj && <div className="sbo-relato">
        <button onClick={()=>pasar(1-frase)} aria-label="Cambiar turno de la guía">
          <span><b>{quien}</b> · Guía escrita</span>{texto}<ChevronRight/>
        </button>
      </div>}
      {llamada.activa && !llamada.escuchaPrivada && ultimo && !panel && <p className="sbo-caption" aria-live="polite">
        {fragmentosDeVoz(ultimo,llamada.voz).map(({nombre,texto},i)=><span key={i}><b>{nombre}</b> · {texto} </span>)}
      </p>}
      {llamada.activa && <div className="sbo-row sbo-call">
        <span role="status">{llamada.voz==='alfi'?'Alfi':llamada.voz==='duo'?'Lya y Alfi':'Lya'} · {llamada.estado!=='en_llamada'?'Conectando…':llamada.escuchaPrivada?'Escucha privada':habla?'Hablando':llamada.muted?'Micrófono silenciado':'En llamada'}</span>
        {llamada.estado==='en_llamada' && (llamada.escuchaPrivada
          ? <button onClick={llamada.volverAVoz}>Volver a conversar</button>
          : <button onClick={llamada.alternarMicro}>{llamada.muted?'Activar micrófono':'Silenciar'}</button>)}
        <button onClick={llamada.colgar}><PhoneOff/>Colgar</button>
      </div>}
      {!llamada.activa && !panel && llamada.error &&
        <p role="alert" className="sbo-caption">{llamada.error}</p>}
      {paseo && !plano && vista==='3d'
        ? (pausa ? <button onClick={()=>pausar(false)}>Continuar paseo</button> :
          <MandoPaseo motor={motor} cerca={cerca} flota={flota} bailando={bailando} entrar={entrar} volver={()=>ir('esclusa')} ocupado={llamada.activa}/>)
        : <div className="sbo-destinos">
        <nav aria-label="Recorrer el salón">{zonas.map(({id,nombre,icono:Icon})=>
          <button key={id} aria-current={lugar===id?'step':undefined} onClick={()=>ir(id)}><Icon/>{nombre}</button>)}</nav>
        <div className="sbo-row">
          <button className="sbo-primary" onClick={conversar}><AudioLines/>{llamada.activa?'Subtítulos':'Hablar con Lya y Alfi'}</button>
          {lugar==='puente'&&<button onClick={()=>abrir('toma')}><Mic/>Mi toma</button>}
          {(lugar==='mesa'||lugar==='esclusa')&&<button onClick={()=>abrir('mezcla')} disabled={llamada.activa}><Headphones/>{lugar==='mesa'?'Empezar a mezclar':'Mezclar'}</button>}
        </div>
      </div>}
    </div>
    <dialog ref={dialogo} onCancel={()=>abrir('')} aria-label={tituloPanel} data-panel={panel} data-voz={panel==='guia' && (dialogoVoz || llamada.activa)}>
      <div className="sbo-row"><h2>{tituloPanel}</h2>
        <button onClick={()=>abrir('')} aria-label="Cerrar" title={panel==='mezcla' && paseo?'Cerrar y volver al paseo':'Cerrar'}>
          {panel==='mezcla' && <span>Cerrar</span>}<X/>
        </button></div>
      {panel==='guia' && <div>
        {!llamada.activa && !dialogoVoz && <>
          <div className="sbo-dupla"><img src={tripulacion} width="1254" height="1254" alt="Lya y Alfi"/><p>Guía escrita local · Solo en esta pestaña</p></div>
          <label><strong>Lya</strong> · ¿Qué quieres que se lleve quien te escuche?
            <input maxLength={320} value={idea} placeholder="Tu idea para el episodio" onChange={e=>{proponer(e.target.value);preguntar(false);}}/></label>
          {!confirmar?<button disabled={!idea.trim()} onClick={()=>preguntar(true)}>Revisar con Alfi</button>
            :<><p><strong>Alfi</strong> · Entendí «{idea.trim()}». ¿Lo dejamos como objetivo de tu toma?</p>
              <button className="sbo-primary" onClick={()=>{escribir(idea.trim());proponer('');preguntar(false);ir('puente');abrir('toma');}}>Confirmar y abrir el estudio</button></>}
          <button onClick={()=>mostrarVoz(true)}>Voz con ElevenLabs</button>
        </>}
        {(dialogoVoz || llamada.activa) && <Voces llamada={llamada} volver={()=>mostrarVoz(false)}/>}
      </div>}
      {finVoz && revisando && <div hidden={panel!=='acta'} className="sbo-acta-panel">
        <p>Última llamada con {duo?'Lya y Alfi':'Lya'} · {llamada.mensajes.length} intervenciones. Descarga la transcripción antes de iniciar otra llamada.</p>
        <details><summary>Leer conversación</summary>
          <div className="sb-subtitulos whitespace-pre-wrap">{transcribir(llamada.mensajes,duo)}</div>
        </details>
        <EtapaNave cargar={cargarActaLlamada} nombre="la transcripción" salida={()=>abrir('')}
          parametros={{duo,mensajes:llamada.mensajes}}/>
      </div>}
      {panel==='mezcla' && <EtapaNave cargar={cargarDjBooth} nombre="la consola" salida={()=>abrir('')}
        parametros={{catalogo,local:true,bailar:irAPista,alMezclarAMano:moverFader}}/>}
      <TomaLocal ocupado={ocupado} abierto={panel==='toma'} cuidar={cuidar} objetivo={objetivo} escribir={escribir}/>
      <Referencia visible={panel==='corte'} ocupado={ocupado} mostrarFotos={mostrarFotos} cargado={cargado} disponible={vista==='3d'}/>
    </dialog>
  </section>;
}
