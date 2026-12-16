// Una vista previa puede sustituir su iframe por otro sin conservar el fragmento.
// Se guarda solo el destino visual. La sesión del DJ vive en el documento original.
export const claveNave='sb.v9.vista-orbital';
const vigencia=15*60*1000;
const vistas=new Set(['#ascenso','#observatorio','#salon-orbital','#vista-orbital','#hablar','#cabina-dj','#radio']);
export const esVista=hash=>vistas.has(hash);
const capsula=valor=>valor==='recepcion'||valor==='cowork'?valor:null;

export function marcarVista(ventana,hash,llegada,ahora=Date.now()) {
  if(ventana.self===ventana.top || !esVista(hash))return;
  try {
    const memoria=ventana.sessionStorage;
    if(hash==='#radio'||hash==='#cabina-dj') {
      memoria.removeItem(claveNave);
      return;
    }
    const sala=hash==='#hablar'?'#salon-orbital':hash==='#vista-orbital'?'#observatorio':hash;
    memoria.setItem(claveNave,JSON.stringify({sala,llegada:sala==='#salon-orbital'?capsula(llegada):null,ahora}));
  } catch { /* La navegación en memoria también funciona sin almacenamiento. */ }
}

export function recuperarVista(ventana,ahora=Date.now()) {
  if(ventana.self===ventana.top)return null;
  try {
    const dato=JSON.parse(ventana.sessionStorage.getItem(claveNave));
    if(!Number.isFinite(dato?.ahora)||ahora<dato.ahora||ahora-dato.ahora>vigencia)return null;
    if(!['#ascenso','#observatorio','#salon-orbital'].includes(dato.sala))return null;
    return {sala:dato.sala,llegada:dato.sala==='#salon-orbital'?capsula(dato.llegada):null};
  } catch { return null; }
}

export function enlaceInterno(evento) {
  if(evento.defaultPrevented||evento.button!==0||evento.altKey||evento.metaKey||evento.ctrlKey||evento.shiftKey)return null;
  const enlace=evento.target.closest?.('a[href^="#"]');
  if(!enlace||enlace.target||enlace.hasAttribute('download'))return null;
  const hash=enlace.getAttribute('href');
  return esVista(hash)?hash:null;
}
