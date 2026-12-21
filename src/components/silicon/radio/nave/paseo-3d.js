import { ZeroGravityPhysics } from '../../../../engine/astra63/ZeroGravityPhysics.ts';
import * as T from 'three';
import { crearTraje } from './traje-orbital.js';
import { alturaLibre, avanzar, cercaDe, cota, desembarcar, distanciaCamara } from './paseo.js';

const atajos=new Set(['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright','g','x','z','f']);
const limitar=n=>Number.isFinite(n)?T.MathUtils.clamp(n,-1,1):0;

export function montarPaseo(mundo, canvas, opciones, invalidar, brillo) {
  const teclas=new Set(), trajes=new Map();
  const carga=new AbortController();
  async function vestir(modelo,capsula) {
    modelo.estado='cargando';
    try {
      const {cargarViajero}=await import('../../../../engine/astra63/viajero.js');
      const url=new URL('./viajero.glb.gz',import.meta.url);
      const actor=await cargarViajero(url,capsula,carga.signal);
      if(carga.signal.aborted){actor.eliminar();return;}
      for(const parte of modelo.grupo.children)parte.visible=false;
      modelo.grupo.add(actor.scene);
      modelo.actor=actor;
      modelo.estado='blender';
    }catch{
      if(carga.signal.aborted)return;
      modelo.estado='reserva';
    }
    invalidar();
  }
  let fisica=new ZeroGravityPhysics();
  let anterior=null;
  let puerta, p, traje, cerca, piso, marca=0,  flota=false, elevacion=0, mezcla=0;
  let mandoX=0,mandoY=0,mandoAltura=0,danza=0;
  const bloqueado=()=>!opciones.current.paseo || opciones.current.bloquearPaseo || document.hidden;
  const sombra=new T.Mesh(new T.PlaneGeometry(1.64,1.18),
    new T.MeshBasicMaterial({map:brillo,transparent:true,color:0x070617,opacity:.89,depthWrite:false}));
  sombra.rotation.x=-Math.PI/2;
  sombra.visible=false;
  mundo.add(sombra);

  function frenar() {
    teclas.clear();
    mandoX=mandoY=mandoAltura=0;
    marca=0;
  }
  function flotar() {
    if(bloqueado())return;
    flota=!flota;
    mandoAltura=0;
    if(flota)fisica.velocity=0;
    opciones.current.alFlotar?.(flota);
    invalidar();
  }
  // Solo se invoca al elegir ir a pista. Cerrar la consola no cambia la pose.
  function aPista() {
    if(!opciones.current.paseo)return;
    iniciar(opciones.current.paseo);
    frenar();
    flota=false;
    fisica.reset();
    elevacion=mezcla=0;
    opciones.current.alFlotar?.(false);
    if(cercaDe(p)!=='esclusa')p={x:0,z:5,rumbo:0,paso:0};
    p.rumbo=0;
    invalidar();
  }
  function pulsar(e) {
    if(bloqueado() || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || e.isComposing ||
      !canvas.closest('.sbo')?.contains(e.target) ||
      e.target.closest?.('input,select,textarea,dialog,[contenteditable],[role="slider"],[role="textbox"]'))return;
    const tecla=e.key.toLowerCase();
    if(!atajos.has(tecla))return;
    e.preventDefault();
    if(e.repeat)return;
    if(tecla==='g')flotar();
    else if(tecla==='f')frenar();
    else teclas.add(tecla);
    invalidar();
  }
  function soltar(e) { teclas.delete(e.key.toLowerCase()); }
  function limpiar() {
    if(!puerta)return;
    frenar();
    traje.grupo.visible=sombra.visible=false;
    anterior={puerta,p};
    puerta=null;
    flota=false;
    for(const nombre of ['paseo','x','z','piso','cerca','flotando','altura','baile','modelo'])delete canvas.dataset[nombre];
  }
  function iniciar(nueva) {
    if(nueva===puerta)return;
    limpiar();
    puerta=nueva;
    cerca=piso=undefined;
    if(!trajes.has(puerta)) {
      const modelo=crearTraje(puerta);
      trajes.set(puerta,modelo);
      mundo.add(modelo.grupo);
      vestir(modelo,puerta);
    }
    traje=trajes.get(puerta);
    // El cambio de cámara para mezclar o bailar no devuelve al visitante al muelle.
    p=anterior?.puerta===puerta?anterior.p:desembarcar(puerta);
    fisica.reset();
    elevacion=mezcla=danza=0;
    const memoria=opciones.current.respaldo;
    const guardado=memoria?.current;
    if(guardado?.puerta===puerta){
      p=guardado.p;
      fisica=guardado.fisica;
      flota=guardado.flota;
      fisica.velocity=0;
    }
    if(memoria)memoria.current=null;
    opciones.current.alFlotar?.(flota);
  }
  function dato(nombre,valor) {
    if(canvas.dataset[nombre]!==valor)canvas.dataset[nombre]=valor;
  }
  function tecla(a,b) { return Number(teclas.has(a) || teclas.has(b)); }
  function pintar(camara, paneo, inclinacion, dt, tiempo, reloj, ritmo) {
    const {paseo,quieto,alAcercar,alPiso,bailando,alMover}=opciones.current;
    const bloqueadoAhora=bloqueado();
    iniciar(paseo);
    if(bloqueadoAhora){
      frenar();
      dt=0;
    }
    const x=limitar(mandoX+tecla('d','arrowright')-tecla('a','arrowleft'));
    const y=limitar(mandoY+tecla('w','arrowup')-tecla('s','arrowdown'));
    const h=limitar(mandoAltura+tecla('x')-tecla('z'));
    const recorrido=avanzar(p,x,y,paneo,dt);
    const rapidez=bloqueadoAhora?0:quieto?1:1-Math.exp(-dt*12);
    fisica.update(flota,h,alturaLibre(p.x,p.z),tiempo,dt,quieto);
    elevacion=fisica.altitude;
    mezcla=1-fisica.config.gravityG;
    marca+=(Math.min(1,recorrido/Math.max(.0001,dt*2.38))-marca)*rapidez;
    const base=cota(p.x,p.z);
    const alto=base+elevacion;
    traje.grupo.position.set(p.x,alto,p.z);
    const apoyo=(x,z)=>cota(p.x,p.z+z*Math.cos(p.rumbo)-x*Math.sin(p.rumbo))-base;
    const enPista=bailando && !flota && !x && !y && cercaDe(p)==='esclusa';
    if(bailando && !enPista && !bloqueadoAhora)alMover(false);
    danza=Number(enPista);
    // Present the visor to the camera, spin about the vertical axis only when dancing.
    const pose={tiempo,paso:p.paso,marcha:marca,flotando:mezcla,apoyo,danza,reloj,ritmo,dt:quieto?-1:dt,voz:opciones.current.esVoz,compresion:fisica.squash,deriva:fisica.lean,rumbo:p.rumbo};
    traje.posar(pose);
    traje.actor?.aplicar(traje.control,pose);
    dato('modelo',traje.estado);
    dato('baile',String(enPista));
    sombra.position.set(p.x,base+.033,p.z);
    sombra.material.opacity=.92/(1+elevacion);
    const foco=alto+1.29;
    const maximo=T.MathUtils.clamp(218/camara.fov,2.56,4.72);
    const popa=T.MathUtils.smoothstep(p.z,8.8,11.7);
    const alturaOjo=Math.min(base+1.94+alturaLibre(p.x,p.z),alto+2.56-.51*popa-inclinacion*1.83);
    const distancia=distanciaCamara(p,paneo,alturaOjo,maximo);
    const primera=distancia<1.2;
    traje.grupo.visible=sombra.visible=!primera;
    const radio=primera?0:distancia;
    const angulo=primera?inclinacion*.65:Math.atan2(foco-alturaOjo,maximo)+inclinacion*.24;
    camara.position.set(p.x+radio*Math.sin(paneo),primera?alto+1.67:foco-Math.tan(angulo)*radio,p.z+radio*Math.cos(paneo));
    camara.rotation.set(angulo,paneo,0,'YXZ');
    const area=cercaDe(p);
    const planta=base>=3.51?'02':'01';
    if(cerca!==area) { cerca=area;alAcercar?.(area); }
    if(piso!==planta) { piso=planta;alPiso?.(piso); }
    dato('paseo',puerta); dato('x',p.x.toFixed(2)); dato('z',p.z.toFixed(2));
    dato('cerca',cerca??''); dato('piso',piso); dato('flotando',String(flota));
    dato('altura',elevacion.toFixed(2));
    // En movimiento reducido solo se dibujan los cambios solicitados.
    if(!bloqueadoAhora && (x || y || (flota && h)))invalidar();
  }
  window.addEventListener('keydown',pulsar);
  window.addEventListener('keyup',soltar);
  window.addEventListener('blur',frenar);
  document.addEventListener('visibilitychange',frenar);
  return {
    pintar,limpiar,flotar,frenar,aPista,
    get flotando(){return flota;},
    caminar(x,y) {
      if(bloqueado())return;
      mandoX=limitar(x);
      mandoY=limitar(y);
      invalidar();
    },
    altura(valor) {
      if(bloqueado() || !flota)return;
      mandoAltura=limitar(valor);
      invalidar();
    },
    eliminar() {
      // Solo en memoria de este salón, sin sesión, audio ni datos de usuario.
      const memoria=opciones.current.respaldo;
      if(memoria && puerta)memoria.current={puerta,p,flota,fisica};
      limpiar();
      carga.abort();
      for(const modelo of trajes.values())modelo.actor?.eliminar();
      trajes.clear();
      window.removeEventListener('keydown',pulsar);
      window.removeEventListener('keyup',soltar);
      window.removeEventListener('blur',frenar);
      document.removeEventListener('visibilitychange',frenar);
    },
  };
}
