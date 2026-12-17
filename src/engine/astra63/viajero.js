import { AnimationClip, AnimationMixer } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

function liberar(scene) {
  const recursos=new Set();
  scene?.removeFromParent();
  scene?.traverse(n=>{
    if(n.geometry)recursos.add(n.geometry);
    if(n.skeleton)recursos.add(n.skeleton);
    if(n.material)recursos.add(n.material);
  });
  for(const recurso of recursos)recurso.dispose();
}

// Admite tanto bytes gzip como un GLB ya descomprimido por el servidor.
export async function leerViajero(bytes){
  const cabecera=new Uint8Array(bytes,0,4);
  if(cabecera[0]===31 && cabecera[1]===139){
    const flujo=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    bytes=await new Response(flujo).arrayBuffer();
  }
  return new GLTFLoader().parseAsync(bytes,'');
}

export async function cargarViajero(url,puerta,signal) {
  const respuesta=await fetch(url,{signal,credentials:'same-origin'});
  if(!respuesta.ok)throw new Error('Traje fuera de línea');
  const bytes=await respuesta.arrayBuffer();
  signal.throwIfAborted();
  const gltf=await leerViajero(bytes);
  if(signal.aborted){liberar(gltf.scene);signal.throwIfAborted();}
  return prepararViajero(gltf,puerta);
}

export function prepararViajero({scene,animations},puerta) {
  try {
    const piezas=scene.getObjectByName('Viajero')?.children;
    if(!piezas?.length || piezas.some(m=>!m.isSkinnedMesh || m.skeleton.bones.length!==52))
      throw new Error('Traje sin armadura');
    const hueso=nombre=>{
      const b=scene.getObjectByName(nombre);
      if(!b?.isBone)throw new Error('Falta '+nombre);
      return b;
    };
    const hips=hueso('Hips'), spine=hueso('Spine'), ribs=hueso('Spine1'), chest=hueso('Spine2');
    const neck=hueso('Neck'), head=hueso('Head');
    const lados=['Left','Right'].map(s=>({
      femur:hueso(s+'UpLeg'), tibia:hueso(s+'Leg'), pie:hueso(s+'Foot'),
      brazo:hueso(s+'Arm'), antebrazo:hueso(s+'ForeArm'),
    }));
    for(const {material} of piezas){
      if(material.name.startsWith('Baliza') && puerta==='cowork'){
        material.vertexColors=false;
        material.color.setHex(0x43daff);
        material.emissive.setHex(0x158fc3);
      }
    }

    // El clip aporta la interpretación de brazos y manos. La simulación conserva
    // el rumbo, la cabeza, la pelvis y el contacto de cada bota con las escaleras.
    const clips=['bounce_mid_120','zero_g_float','walk'].map(nombre=>{
      const clip=animations.find(c=>c.name===nombre);
      const canales=clip?.tracks.filter(t=>/^(Left|Right)(Arm|ForeArm|Hand\w*)\.quaternion$/.test(t.name));
      if(!canales?.length || !(clip.duration>0))throw new Error('Falta movimiento '+nombre);
      return new AnimationClip(nombre,clip.duration,canales);
    });
    const mixer=new AnimationMixer(scene);
    const [baile,vuelo,paseo]=clips.map(clip=>{
      const accion=mixer.clipAction(clip).play();
      accion.paused=true;
      return accion;
    });
    function muestra(accion,t,peso) {
      accion.time=t%accion.getClip().duration;
      accion.setEffectiveWeight(peso);
    }
    function aplicar({tronco,casco,miembros,rig},{tiempo=0,paso=0,marcha=0,flotando=0,reloj=0}) {
      const caminar=(1-flotando)*marcha;
      const bailar=(1-flotando)*(1-marcha)*rig.weight*(rig.style==='talk_listen' ? .28 : 1);
      muestra(baile,reloj*6.2/(4*Math.PI),bailar);
      muestra(vuelo,tiempo,flotando);
      muestra(paseo,paso/(2*Math.PI),caminar);
      mixer.update(0);
      hips.position.copy(tronco.position);
      spine.quaternion.identity().slerp(tronco.quaternion,.35);
      ribs.quaternion.copy(spine.quaternion);
      chest.quaternion.identity().slerp(tronco.quaternion,.3);
      neck.quaternion.identity().slerp(casco.quaternion,.35);
      head.quaternion.identity().slerp(casco.quaternion,.65);
      const vivo=1-.66*(caminar+bailar+flotando);
      for(let i=0;i<2;i++){
        const m=miembros[i],b=lados[i];
        b.femur.position.copy(m.muslo.position).sub(hips.position);
        b.femur.quaternion.copy(m.muslo.quaternion);
        b.tibia.quaternion.copy(m.tibia.quaternion);
        b.pie.quaternion.copy(m.bota.quaternion);
        b.brazo.quaternion.slerp(m.brazo.quaternion,vivo);
        b.antebrazo.quaternion.slerp(m.antebrazo.quaternion,vivo);
      }
    }
    function eliminar(){
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
      liberar(scene);
    }
    return {scene,aplicar,eliminar};
  } catch(error){
    liberar(scene);
    throw error;
  }
}
