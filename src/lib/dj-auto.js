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

export function gananciasManuales(mezcla){
  const x=acotar((mezcla+1)/2);
  if(x===0)return {a:1,b:0};
  if(x===1)return {a:0,b:1};
  return {a:Math.cos(x*Math.PI/2),b:Math.sin(x*Math.PI/2)};
}

// Elegir el plato audible antes de transferir sus recursos. Una carga
// pendiente, una búsqueda o una fuente desfasada requieren el relevo normal.
export function elegirRelevoManual(a,b,mezcla){
  const suena=d=>Boolean(d.pista && d.vigente && d.audio &&
    !d.audio.paused && !d.audio.ended && !d.audio.error);
  const lado=b.pista && (!a.pista || (!suena(a)&&suena(b)) ||
    (suena(a)&&suena(b)&&mezcla>0))?'b':'a';
  const actual=lado==='a'?a:b;
  const otro=lado==='a'?b:a;
  const audio=actual.audio;
  const niveles=gananciasManuales(mezcla);
  const heredable=suena(actual) && !audio.seeking && audio.readyState>=3 &&
    Number.isFinite(audio.duration) && audio.duration-audio.currentTime>.25 &&
    (!actual.graph || actual.graph.ctx.state==='running');
  return {lado,actual,otro,heredable,nivelActual:niveles[lado],
    nivelOtro:suena(otro)?niveles[lado==='a'?'b':'a']:0};
}
const rampaVoz=1.5;
const demoraMs=5000;
const limiteMs=12000;
const reproduccionEstable=10;
const relevoMs=180;

// Two private decks, owned by the app audio engine rather than by the console.
// Files stay in memory. Only the two cued tracks need object URLs.
export function crearDj(notificar, volumen, nuevoAudio=()=>new Audio(), resolverPrivada, herencia=null) {
  let lista=[], indice=0, estado='idle', bucle=true, fallos=0, vivo=true;
  let desdeUltimoAvance=0, ultimaPosicion=0, segundosEstables=0;
  let espera=null, reintento=false, error=null;
  let retirarActual=false, colaAplicada=[];
  let entrega=null;
  const crear=heredado=>{
    if(heredado)return {...heredado,index:-1,intento:null,sonando:false,voz:false,ventana:0};
    const audio=nuevoAudio();
    audio.crossOrigin='anonymous';
    audio.preload='auto';
    const graph=conectarAnalizador(audio,0);
    return {audio,graph,index:-1,url:null,intento:null};
  };
  let a=crear(herencia?.actual), b=crear(herencia?.otro);
  const primerPlato=herencia?.lado==='b'?b:a;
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
  // Durante la entrega, B conserva temporalmente el plato manual saliente.
  // No es aún el siguiente tema de la cola. No se crea una tercera salida.
  function acabarEntrega(precargar=true){
    if(!entrega)return;
    entrega=null;
    nivel(b,0,true);
    if(precargar)preparar(b,siguiente());
    else limpiar(b);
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
    if(entrega){
      const t=acotar((Date.now()-entrega.inicio)/relevoMs);
      const actual=Math.sqrt((1-t)*entrega.nivelActual**2+t*salida**2);
      nivel(a,actual,inmediato);
      nivel(b,entrega.nivelOtro*Math.sqrt(1-t),inmediato);
      if(t===1)acabarEntrega();
      return;
    }
    nivel(a,salida,inmediato);
    nivel(b,Math.sin(x*Math.PI/2),inmediato);
  }
  function actualizarCruce(){
    if(!entrega && a.sonando && b.index>=0 && !b.intento && ventana()>0 && restante()<=ventana())sonar(b);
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
      acabarEntrega();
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
    acabarEntrega(false);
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
  function preparar(d,i,desde=0,entrada=false,conservar=false){
    if(!conservar)limpiar(d);
    if(i<0)return;
    const pista=lista[i];
    d.index=i;
    d.voz=protegeVoz(pista);
    d.entrada=entrada;
    d.ventana=0;
    d.desdePendiente=desde>0?desde:null;
    const carga=d.carga={};
    const vigente=()=>vivo && d.carga===carga;
    if(!conservar)d.graph?.ctx.resume().catch(()=>{});
    const audio=d.audio;
    if(!conservar && pista.file)d.url=URL.createObjectURL(pista.file);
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
        acabarEntrega();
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
      acabarEntrega();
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
    if(conservar)return;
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
    acabarEntrega(false);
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
    acabarEntrega();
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
    acabarEntrega(false);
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
      if(!herencia)return cargar(i,desde);
      const recibidos=herencia;
      herencia=null;
      indice=i;
      estado='playing';
      preparar(a,i,0,false,true);
      a.sonando=true;
      a.intento={}; // Ya reproduce: no llamar a play() ni cambiar src/currentTime.
      recordarPosicion();
      const nivelActual=acotar(recibidos.nivelActual);
      const nivelOtro=acotar(recibidos.nivelOtro);
      if(!a.voz && !recibidos.vozOtro && (nivelActual<1 || nivelOtro>0)){
        entrega={inicio:Date.now(),nivelActual,nivelOtro};
        if(!nivelOtro){nivel(b,0,true);limpiar(b);}
      }else{
        nivel(b,0,true);
        preparar(b,siguiente());
      }
      ajustar(true);
      publicar();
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
      acabarEntrega();
      if(b.intento||b.ventana)preparar(b,siguiente());
      a.desdePendiente=null;
      a.audio.currentTime=Math.max(0,Math.min(s,duracion(a)));
      recordarPosicion();
      ajustar(true);publicar();
    },
    repetir(){
      bucle=!bucle;
      acabarEntrega();
      if(b.index!==siguiente()){preparar(b,siguiente());ajustar();}
      publicar();
    },
    volumen(v){volumen=v;ajustar();},
    destruir(){
      vivo=false;
      entrega=null;
      clearInterval(reloj);
      const contextos=new Set([a.graph?.ctx,b.graph?.ctx].filter(Boolean));
      for(const d of [a,b]){limpiar(d);d.audio.remove?.();}
      for(const ctx of contextos)ctx.close().catch(()=>{});
    },
  };
}
