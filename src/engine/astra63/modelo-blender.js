import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export function liberarModelo(scene) {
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
export async function leerModelo(bytes){
  const cabecera=new Uint8Array(bytes,0,4);
  if(cabecera[0]===31 && cabecera[1]===139){
    const flujo=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
    bytes=await new Response(flujo).arrayBuffer();
  }
  return new GLTFLoader().parseAsync(bytes,'');
}

export async function cargarModelo(url,signal) {
  const respuesta=await fetch(url,{signal,credentials:'same-origin'});
  if(!respuesta.ok)throw new Error('Modelo fuera de línea');
  const bytes=await respuesta.arrayBuffer();
  signal.throwIfAborted();
  const gltf=await leerModelo(bytes);
  if(signal.aborted){liberarModelo(gltf.scene);signal.throwIfAborted();}
  return gltf;
}
