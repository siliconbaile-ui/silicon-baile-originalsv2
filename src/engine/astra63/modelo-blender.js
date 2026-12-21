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
  // Algunos proxies devuelven el documento de la aplicación con estado 200.
  const cab=new DataView(bytes);
  if(bytes.byteLength<20 || cab.getUint32(0,true)!==0x46546c67 ||
     cab.getUint32(4,true)!==2 || cab.getUint32(8,true)!==bytes.byteLength){
    throw new Error('GLB inválido');
  }
  return new GLTFLoader().parseAsync(bytes,'');
}

// El traje básico se ve mientras llega el GLB. Limitar tanto la conexión como
// el cuerpo de la respuesta, sin repetir una petición al cambiar de escena.
export async function descargarModelo(url,signal,plazo=6500){
  for(let i=0;i<2;i++){
    signal.throwIfAborted();
    const intento=new AbortController();
    const cancelar=()=>intento.abort();
    signal.addEventListener('abort',cancelar,{once:true});
    const limite=setTimeout(cancelar,plazo);
    let repetir=true;
    try{
      const res=await fetch(url,{signal:intento.signal,credentials:'same-origin',cache:i?'reload':'default'});
      if(!res.ok){
        repetir=res.status===408 || res.status>=500;
        throw new Error('Modelo fuera de línea');
      }
      const bytes=await res.arrayBuffer();
      intento.signal.throwIfAborted();
      return bytes;
    }catch(error){
      signal.throwIfAborted();
      if(i || !repetir)throw error;
    }finally{
      clearTimeout(limite);
      signal.removeEventListener('abort',cancelar);
    }
  }
}

export async function cargarModelo(url,signal) {
  const bytes=await descargarModelo(url,signal);
  signal.throwIfAborted();
  const gltf=await leerModelo(bytes);
  if(signal.aborted){liberarModelo(gltf.scene);signal.throwIfAborted();}
  return gltf;
}
