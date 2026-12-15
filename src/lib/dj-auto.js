import { conectarAnalizador } from './audio-graph.js';

export function pistasLocales(archivos) {
  return Array.from(archivos).filter(f=>f.type.startsWith('audio/') || /\.(mp3|wav|m4a|ogg|flac|aac|opus)$/i.test(f.name))
    .map(file=>({id:'local:'+JSON.stringify([file.name,file.size,file.lastModified]),titulo:file.name,file}));
}

export function unirPistas(lista,nuevas) {
  const ids=new Set(lista.map(p=>p.id));
  return lista.concat(nuevas.filter(p=>!ids.has(p.id) && ids.add(p.id)));
}

// Two private decks, owned by the app audio engine rather than by the console.
// Files stay in memory. Only the two cued tracks need object URLs.
export function crearDj(notificar, volumen, nuevoAudio=()=>new Audio(), resolverPrivada) {
  let lista=[], indice=0, estado='idle', bucle=true, cruce=false, fallos=0, vivo=true;
  const crear=()=>{
    const audio=nuevoAudio();
    audio.crossOrigin='anonymous';
    audio.preload='auto';
    const graph=conectarAnalizador(audio,0);
    return {audio,graph,index:-1,url:null,pendiente:false};
  };
  let a=crear(), b=crear();
  const reloj=setInterval(()=>{if(vivo && estado==='playing') actualizarCruce();},45);
  const activo=()=>estado==='playing'||estado==='loading';
  const siguiente=()=>indice+1<lista.length?indice+1:bucle?0:-1;
  const duracion=d=>Number.isFinite(d.audio.duration)?d.audio.duration:0;
  const publicar=()=>{
    if(!vivo)return;
    notificar({lista,indice,estado,bucle,cruce,tiempo:a.audio.currentTime,duracion:duracion(a),analyser:a.graph?.analyser});
  };
  function nivel(deck,g){
    if(deck.graph)deck.graph.gain.gain.setTargetAtTime(g*volumen,deck.graph.ctx.currentTime,.015);
    else deck.audio.volume=g*volumen;
  }
  function limpiar(deck){
    deck.carga=null;
    deck.index=-1;
    deck.pendiente=false;
    const audio=deck.audio;
    audio.onended=audio.onerror=audio.onplaying=audio.ontimeupdate=audio.onloadedmetadata=null;
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    if(deck.url)URL.revokeObjectURL(deck.url);
    deck.url=null;
  }
  const ventana=()=>Math.min(5,duracion(a)/3,duracion(b)/3);
  function ajustar(){
    const restante=duracion(a)-a.audio.currentTime;
    const x=cruce && !b.pendiente && ventana()>0?Math.min(1,Math.max(0,1-restante/ventana())):0;
    nivel(a,Math.cos(x*Math.PI/2));
    nivel(b,Math.sin(x*Math.PI/2));
  }
  function actualizarCruce(){
    if(!cruce && b.index>=0 && ventana()>0 && duracion(a)-a.audio.currentTime<=ventana()){
      cruce=true; sonar(b);
    }
    ajustar();
  }
  function fallo(d){
    if(!vivo||d.index<0)return;
    if(d===b){
      limpiar(b);
      cruce=false;
      ajustar();
      publicar();
      return;
    }
    if(++fallos>=lista.length || siguiente()<0 || !activo()){
      estado='error'; a.audio.pause(); b.audio.pause(); publicar();
    }else cargar(siguiente());
  }
  function sonar(d){
    if(!d.audio.getAttribute('src'))return;
    const intento={};
    d.pendiente=intento;
    d.graph?.ctx.resume().catch(()=>{});
    d.audio.play().catch(e=>{
      if(!vivo||d.pendiente!==intento||e.name==='AbortError')return;
      if(e.name==='NotAllowedError'){
        pausa();
        estado='error'; publicar();
      }else fallo(d);
    });
  }
  function preparar(d,i,desde=0){
    limpiar(d);
    if(i<0)return;
    const pista=lista[i];
    d.index=i;
    const carga=d.carga={};
    d.graph?.ctx.resume().catch(()=>{});
    const audio=d.audio;
    if(pista.file)d.url=URL.createObjectURL(pista.file);
    audio.onerror=()=>fallo(d);
    audio.onloadedmetadata=()=>{
      if(desde>0 && desde<duracion(d))audio.currentTime=desde;
      if(d===a)publicar();
    };
    audio.onplaying=()=>{
      d.pendiente=false;
      if(!activo()){audio.pause();return;}
      if(d===a){estado='playing';publicar();}
      ajustar();
    };
    audio.ontimeupdate=()=>{
      if(d!==a||!activo()||audio.ended)return;
      if(audio.currentTime>0.2)fallos=0;
      actualizarCruce();
      publicar();
    };
    audio.onended=()=>{
      if(!activo()||d!==a)return;
      const i=siguiente();
      if(i<0){estado='ended';publicar();return;}
      if(b.index!==i)return cargar(i);
      [a,b]=[b,a];
      indice=i;
      cruce=false;
      estado=a.audio.paused?'loading':'playing';
      preparar(b,siguiente());
      ajustar();
      if(a.audio.paused)sonar(a);
      publicar();
    };
    if(pista.privada){
      resolverPrivada(pista.id).then(url=>{
        if(!vivo||d.carga!==carga)return;
        audio.src=url;
        audio.load();
        if(d===a && activo())sonar(a);
      }).catch(()=>{if(vivo&&d.carga===carga)fallo(d);});
      return;
    }
    audio.src=d.url || '/api/audio/'+encodeURIComponent(pista.id);
    audio.load();
  }
  function cargar(i,desde=0){
    indice=i;
    estado='loading';
    cruce=false;
    preparar(a,i,desde);
    preparar(b,siguiente());
    ajustar();
    sonar(a);
    publicar();
  }
  function pausa(){
    if(!activo())return;
    estado='paused';
    for(const d of [a,b]){d.pendiente=false;d.audio.pause();}
    publicar();
  }
  return {
    iniciar(pistas,i=0,desde=0){
      if(!pistas[i])return;
      lista=pistas;
      fallos=0;
      cargar(i,desde);
    },
    pausa,
    toggle(){
      if(activo())return pausa();
      if(estado!=='paused'){fallos=0;return cargar(estado==='ended'?0:indice);}
      estado='loading';
      sonar(a);
      if(cruce)sonar(b);
      publicar();
    },
    saltar(i){if(lista[i])cargar(i);},
    mover(delta){
      const pos=indice+delta;
      if(!bucle && (pos<0||pos>=lista.length))return;
      cargar((pos+lista.length)%lista.length);
    },
    buscar(s){
      if(!duracion(a))return;
      if(cruce){cruce=false;preparar(b,siguiente());}
      a.audio.currentTime=Math.max(0,Math.min(s,duracion(a)));
      ajustar();publicar();
    },
    repetir(){
      bucle=!bucle;
      if(b.index!==siguiente()){cruce=false;preparar(b,siguiente());ajustar();}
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
