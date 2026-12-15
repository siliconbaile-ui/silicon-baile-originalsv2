import { VOZ_ENSAYO } from './lya-perfil-qa.js';
import { VOZ_ALFI } from './salon-voz.js';

export const NOMBRE_CABINA='Silicon Baile Originals · Cabina · Lya y Alfi';
export const ALFI_AGENTE='cMKZRsVE5V7xf6qCp9fF';

export async function consultarCabina(leer) {
  const cuenta=await leer('/v1/user');
  const grant=/^(startup[_ -])?grant$/i.test(cuenta?.subscription?.tier||'');
  if(!grant || !/^[A-Za-z0-9_-]{6,100}$/.test(cuenta?.workspace_id||''))return {estado:'workspace'};
  const voz=async id=>{
    try { return (await leer('/v1/voices/'+id))?.voice_id===id?'disponible':'distinta'; }
    catch(e){ return e.status===404?'ausente':e.status===403||e.status===401?'permiso':'consulta'; }
  };
  const [lya,alfi,dj,lista]=await Promise.all([
    voz(VOZ_ENSAYO),voz(ALFI_AGENTE),voz(VOZ_ALFI),
    leer('/v1/convai/agents?archived=false&search='+encodeURIComponent(NOMBRE_CABINA)).catch(()=>null),
  ]);
  const exactos=lista?.agents?.filter(a=>a.name===NOMBRE_CABINA && !a.archived);
  return {estado:'grant',espacio:cuenta.workspace_id,lya,alfi,dj,
    perfiles:lista?.has_more===false && exactos?exactos.length:null};
}
