import { conectarAnalizador } from './audio-graph.js';

export function pistasLocales(archivos) {
  return Array.from(archivos).filter(f=>f.type.startsWith('audio/') || /\.(mp3|wav|m4a|ogg|flac|aac|opus)$/i.test(f.name))
    .map(file=>({id:'local:'+JSON.stringify([file.name,file.size,file.lastModified]),titulo:file.name,file}));
}

export function unirPistas(lista,nuevas) {
  const ids=new Set(lista.map(p=>p.id));
  return lista.concat(nuevas.filter(p=>!ids.has(p.id) && ids.add(p.id)));
}

export function colaDeRelevo(platoActual,seleccion,otroPlato){
  const convertir=p=>p?.local && p.file?pistasLocales([p.file])[0]:p;
  const actual=convertir(platoActual);
  const otro=convertir(otroPlato);
  if(!actual)return [];
  return unirPistas([seleccion.find(p=>p.id===actual.id) ?? actual],otro?[...seleccion,otro]:seleccion);
}

// A playback preference, not a claim about the recording. No type is required
// by ArchivoAudio. Keep the existing fade unless speech is explicitly indicated.
export function protegeVoz(pista) {
  if(pista?.modoDj)return pista.modoDj==='voz';
  const etiqueta=[pista?.titulo,pista?.coleccion].join(' ').normalize('NFC');
  return /(?:^|[^\p{L}])(?:p[oó]dcasts?|episodios?)(?!\p{L})/iu.test(etiqueta);
}

const acotar=x=>Math.min(1,Math.max(0,x));
const rampaVoz=1.5;
const demoraMs=5000;
const limiteMs=12000;
const reproduccionEstable=10;

// Two private decks, owned by the app audio engine rather than by the console.
// Files stay in memory. Only the two cued tracks need object URLs.
export function crearDj(notificar, volumen, nuevoAudio=()=>new Audio(), resolverPrivada) {
  let lista=[], indice=0, estado='idle', bucle=true, fallos=0, vivo=true;
  let desdeUltimoAvance=0, ultimaPosicion=0, segundosEstables=0;
  let espera=null, reintento=false, error=null;
  let retirarActual=false, colaAplicada=[];
  const crear=()=>{
    const audio=nuevoAudio();
    audio.crossOrigin='anonymous';
    audio.preload='auto';
    const graph=conectarAnalizador(audio,0);
    return {audio,graph,index:-1,url:null,intento:null};
  };
  let a=crear(), b=crear();
  const primerPlato=a;
  const consola={plato:"a",fader:0};
  const canales=[a.graph,b.graph];
  const reloj=setInterval(actualizar,45);
  const activo=()=>estado==='playing'||estado==='loading';
  const siguiente=()=>indice+1<lista.length?indice+1:bucle && (!retirarActual || lista.length>1)?0:-1;
  const duracion=d=>Number.isFinite(d.audio.duration)?d.audio.duration:0;
  const restante=()=>duracion(a)-a.audio.currentTime;
  // La fuente nueva aún puede estar esperando firma o metadata.
  const posicionDeCarga=d=>d.desdePendiente ?? d.audio.currentTime;
  const cruzando=()=>estado==='playing' && a.sonando && b.sonando;
  const publicar=()=>{
    if(!vivo)return;
    notificar({lista,colaAplicada,indice,estado,bucle,canales,consola,espera,error,vozActual:Boolean(a.voz),cruce:cruzando(),protegeVoz:a.voz||b.voz,
      tiempo:a.audio.currentTime,duracion:duracion(a),analyser:a.graph?.analyser});
  };
  function nivel(deck,g,inmediato=false){
    if(deck.graph){
      const {gain,ctx}=deck.graph;
      if(inmediato)gain.gain.setValueAtTime(g*volumen,ctx.currentTime);
      else gain.gain.setTargetAtTime(g*volumen,ctx.currentTime,.015);
    }
    else deck.audio.volume=g*volumen;
  }
  function suspender(d){
    d.intento=null;
    d.sonando=false;
    d.audio.pause();
  }
  function limpiar(deck){
    deck.carga=null;
    deck.desdePendiente=null;
    deck.index=-1;
    deck.voz=false;
    deck.entrada=false;
    deck.ventana=0;
    const audio=deck.audio;
    audio.onended=audio.onerror=audio.onplaying=audio.onwaiting=audio.ontimeupdate=audio.onloadedmetadata=null;
    suspender(deck);
    audio.removeAttribute('src');
    audio.load();
    if(deck.url)URL.revokeObjectURL(deck.url);
    deck.url=null;
  }
  const ventana=()=>a.voz||b.voz?0:Math.min(5,duracion(a)/3,duracion(b)/3);
  function ajustar(inmediato=false){
    const x=cruzando() && b.ventana>0?acotar(1-restante()/b.ventana):0;
    consola.plato=a===primerPlato?'a':'b';
    consola.fader=a===primerPlato?x:1-x;
    let salida=Math.cos(x*Math.PI/2);
    // When adjacent to speech only the music is shaped. Speech never starts
    // under a playing deck, including if it is already buffered.
    if(!a.voz){
      const tramo=duracion(a)>0?Math.min(rampaVoz,duracion(a)/3):rampaVoz;
      if(a.entrada)salida*=Math.sin(acotar(a.audio.currentTime/tramo)*Math.PI/2);
      if(duracion(a)>0 && b.voz && b.audio.getAttribute('src') && b.audio.readyState>=2)
        salida*=Math.sin(acotar(restante()/tramo)*Math.PI/2);
    }
    nivel(a,salida,inmediato);
    nivel(b,Math.sin(x*Math.PI/2),inmediato);
  }
  function actualizarCruce(){
    if(a.sonando && b.index>=0 && !b.intento && ventana()>0 && restante()<=ventana())sonar(b);
    ajustar();
  }
  function quitarActual(){
    if(!retirarActual)return;
    retirarActual=false;
    lista=lista.filter((_,i)=>i!==indice);
  }
  function recordarPosicion(posicion=a.audio.currentTime){
    desdeUltimoAvance=Date.now();
    ultimaPosicion=posicion;
    segundosEstables=0;
  }
  function observarAvance(){
    const posicion=a.audio.currentTime;
    if(a.audio.seeking)return;
    if(posicion<ultimaPosicion){
      recordarPosicion(posicion);
      return;
    }
    if(!a.sonando || posicion===ultimaPosicion)return;
    segundosEstables+=posicion-ultimaPosicion;
    ultimaPosicion=posicion;
    desdeUltimoAvance=Date.now();
    if(segundosEstables>=reproduccionEstable){
      fallos=0;
      reintento=false;
    }
    if(espera){
      espera=null;
      publicar();
    }
  }
  function actualizar(){
    if(!activo())return;
    observarAvance();
    const msSinAvance=Date.now()-desdeUltimoAvance;
    if(msSinAvance>=limiteMs){
      if(reintento){
        detenerPorError('demora');
        return;
      }
      const posicion=posicionDeCarga(a);
      const entrada=a.entrada;
      reintento=true;
      espera='reintento';
      estado='loading';
      if(b.intento || b.ventana)preparar(b,siguiente());
      recordarPosicion(0);
      preparar(a,indice,posicion,entrada);
      ajustar(true);
      sonar(a);
      publicar();
      return;
    }
    if(msSinAvance>=demoraMs && espera!=='demora'){
      espera='demora';
      publicar();
    }
    if(estado==='playing')actualizarCruce();
  }
  function detenerPorError(motivo){
    estado='error';
    espera=null;
    error=motivo;
    for(const d of [a,b]){
      d.carga=null;
      suspender(d);
    }
    publicar();
  }
  function fallo(d){
    if(!vivo||d.index<0)return;
    if(d===b){
      limpiar(b);
      ajustar();
      publicar();
      return;
    }
    if(++fallos>=lista.length || siguiente()<0 || !activo()){
      detenerPorError('pista');
    }else cargar(siguiente());
  }
  function sonar(d){
    if(d.intento||!d.audio.getAttribute('src'))return;
    const intento={};
    d.intento=intento;
    d.graph?.ctx.resume().catch(()=>{});
    d.audio.play().catch(e=>{
      if(!vivo||d.intento!==intento)return;
      if(d===a && e.name==='NotAllowedError'){
        detenerPorError('permiso');
      }else fallo(d);
    });
  }
  function preparar(d,i,desde=0,entrada=false){
    limpiar(d);
    if(i<0)return;
    const pista=lista[i];
    d.index=i;
    d.voz=protegeVoz(pista);
    d.entrada=entrada;
    d.desdePendiente=desde>0?desde:null;
    const carga=d.carga={};
    const vigente=()=>vivo && d.carga===carga;
    d.graph?.ctx.resume().catch(()=>{});
    const audio=d.audio;
    if(pista.file)d.url=URL.createObjectURL(pista.file);
    audio.onerror=()=>{if(vigente())fallo(d);};
    audio.onloadedmetadata=()=>{
      if(!vigente())return;
      const objetivo=d.desdePendiente;
      if(objetivo!==null){
        if(objetivo<duracion(d)){
          audio.currentTime=objetivo;
          if(d===a)recordarPosicion(objetivo);
        }
        d.desdePendiente=null;
      }
      if(d===a)publicar();
    };
    audio.onplaying=()=>{
      if(!vigente()||!activo()||!d.intento||audio.paused)return;
      d.sonando=true;
      if(d===a){
        estado='playing';
        if(b.ventana)sonar(b);
      }else if(!d.ventana){
        // A delayed start gets its own shorter fade, starting at zero.
        d.ventana=Math.min(ventana(),Math.max(0,restante()));
      }
      ajustar();
      publicar();
    };
    audio.onwaiting=()=>{
      if(!vigente()||!d.sonando||!activo())return;
      d.sonando=false;
      if(d===a){
        estado='loading';
        segundosEstables=0;
        if(b.intento)suspender(b);
      }else d.ventana=0;
      ajustar();
      publicar();
    };
    audio.ontimeupdate=()=>{
      if(!vigente()||d!==a||!activo()||audio.ended)return;
      observarAvance();
      actualizarCruce();
      publicar();
    };
    audio.onended=()=>{
      if(!vigente()||!activo())return;
      if(d===b)return fallo(d);
      fallos=0;
      reintento=false;
      espera=null;
      const i=siguiente();
      if(i<0){
        estado='ended';publicar();return;
      }
      if(b.index!==i)return cargar(i);
      b.entrada=a.voz && !b.voz;
      const siguientePista=lista[i];
      quitarActual();
      [a,b]=[b,a];
      indice=lista.indexOf(siguientePista);
      a.index=indice;
      estado=a.sonando?'playing':'loading';
      recordarPosicion();
      preparar(b,siguiente());
      ajustar(true);
      sonar(a);
      publicar();
    };
    if(pista.privada){
      resolverPrivada(pista.id).then(url=>{
        if(!vigente())return;
        audio.src=url;
        audio.load();
        if(d===a && activo())sonar(a);
      }).catch(()=>{if(vigente())fallo(d);});
      return;
    }
    audio.src=d.url || '/api/audio/'+encodeURIComponent(pista.id);
    audio.load();
  }
  function cargar(i,desde=0){
    if(i!==indice && retirarActual){
      const pista=lista[i];
      quitarActual();
      i=lista.indexOf(pista);
    }
    indice=i;
    estado='loading';
    error=null;
    espera=null;
    reintento=false;
    recordarPosicion(0);
    preparar(a,i,desde);
    preparar(b,siguiente());
    ajustar(true);
    sonar(a);
    publicar();
  }
  function pausa(){
    if(!activo())return;
    estado='paused';
    espera=null;
    for(const d of [a,b])suspender(d);
    publicar();
  }
  function saltar(i){
    if(!lista[i])return;
    fallos=0;
    cargar(i);
  }
  function actualizarCola(pistas,decision){
    if(!lista[indice])return false;
    const actual=lista[indice];
    const siguienteCargada=b.index>=0?lista[b.index]:null;
    const nuevaPosicion=pistas.findIndex(p=>p.id===actual.id);
    if(nuevaPosicion<0 && decision!=='terminar' && decision!=='saltar')return false;
    if(!pistas.length && (estado==='ended' || decision==='saltar'))return false;
    colaAplicada=pistas;
    if(estado==='ended' || (nuevaPosicion<0 && decision==='saltar')){
      retirarActual=false;
      lista=pistas;
      saltar(estado==='ended'?Math.max(0,nuevaPosicion):indice%lista.length);
      return true;
    }
    retirarActual=nuevaPosicion<0;
    indice=retirarActual?Math.min(indice,pistas.length):nuevaPosicion;
    lista=retirarActual?[...pistas.slice(0,indice),actual,...pistas.slice(indice)]:pistas;
    a.index=indice;
    const vozAnterior=a.voz;
    a.voz=protegeVoz(lista[indice]);
    const proximo=siguiente();
    if(!siguienteCargada || lista[proximo]!==siguienteCargada || vozAnterior!==a.voz){
      preparar(b,proximo);
    }else{
      b.index=proximo;
    }
    ajustar(true);
    publicar();
    return true;
  }
  return {
    iniciar(pistas,i=0,desde=0){
      if(!pistas[i])return;
      lista=colaAplicada=pistas;
      retirarActual=false;
      fallos=0;
      cargar(i,desde);
    },
    pausa,
    toggle(){
      if(activo())return pausa();
      if(estado==='ended' && retirarActual)return saltar(lista.findIndex((_,i)=>i!==indice));
      if(estado!=='paused'){
        fallos=0;
        return cargar(estado==='ended'?0:indice,estado==='error'?posicionDeCarga(a):0);
      }
      estado='loading';
      recordarPosicion();
      sonar(a);
      publicar();
    },
    saltar,
    actualizarCola,
    mover(delta){
      const pos=indice+delta;
      if((retirarActual && lista.length===1) || (!bucle && (pos<0||pos>=lista.length)))return;
      saltar((pos+lista.length)%lista.length);
    },
    buscar(s){
      if(!duracion(a))return;
      if(b.intento||b.ventana)preparar(b,siguiente());
      a.desdePendiente=null;
      a.audio.currentTime=Math.max(0,Math.min(s,duracion(a)));
      recordarPosicion();
      ajustar(true);publicar();
    },
    repetir(){
      bucle=!bucle;
      if(b.index!==siguiente()){preparar(b,siguiente());ajustar();}
      publicar();
    },
    volumen(v){volumen=v;ajustar();},
    destruir(){
      vivo=false;
      clearInterval(reloj);
      for(const d of [a,b]){limpiar(d);d.graph?.ctx.close().catch(()=>{});}
    },
  };
}
