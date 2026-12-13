import { huella } from './brie-toma.js';
import { esPiloto } from './bitacora.js';
import { esMasterPodcast } from './podcast-master.js';

const sha=datos=>huella(new TextEncoder().encode(JSON.stringify(datos)));
const bloqueo=estado=>({estado,consolidar:false,publicar:false,costeExterno:0});

// Inspección local al servidor, sin service role. La aceptación del titular ya se
// registra mediante revisarVersion. No equivale a consentimiento para memoria.
export async function inspeccionEditorial({entidades,usuario,ensayo,solicitud,coste=0,ahora=Date.now()}) {
  if(!ensayo || usuario?.role!=='admin' || !usuario.id)return bloqueo('sin_acceso');
  if(coste!==0)return bloqueo('presupuesto');
  if(solicitud.conforme!==true)return bloqueo('consentimiento');
  const {id,version,revision}=solicitud;
  const leer=async(tabla,clave)=>{
    if(!clave)return null;
    const x=await entidades[tabla].get(clave).catch(error=>{
      if(error.status===404 || error.status===403)return null;
      throw error;
    });
    return x?.id===clave?x:null;
  };
  const c=await leer('CapituloPodcast',id);
  if(!c || esPiloto(c) || !c.owner_id || usuario.id===c.owner_id ||
    usuario.id===c.created_by_id || !c.passport_id)return bloqueo('sin_acceso');
  const ficha=await leer('StartupPassport',c.passport_id);
  if(ficha?.created_by_id!==c.owner_id)return bloqueo('sin_acceso');
  if(c.version!==version || !Number.isSafeInteger(version) || version<1 ||
    c.updated_date!==revision || !Number.isFinite(Date.parse(revision)))return bloqueo('stale');
  if(c.estado!=='aprobado' || !(Date.parse(c.aprobado_en)<=ahora) ||
    Date.parse(c.aprobado_en)>Date.parse(revision))return bloqueo('consentimiento');
  if(!c.guion?.trim() || !c.objetivo?.trim() || !c.fuentes?.trim())return bloqueo('sin_fuentes');
  const archivo=await leer('ArchivoAudio',c.archivo_id);
  if(!esMasterPodcast(archivo) || !archivo.evidencia_derechos?.trim())return bloqueo('derechos');
  if(archivo.created_by_id===usuario.id)return bloqueo('sin_acceso');
  const identidad=await sha(['brie:editorial:dev:1',c.passport_id,c.owner_id,c.id,version,revision,c.aprobado_en,
    c.titulo,c.objetivo,c.guion,c.fuentes,c.audiencia,c.mensajes,archivo.id,archivo.sha256,
    archivo.duracion_seg,archivo.tamano_bytes,archivo.evidencia_derechos,archivo.updated_date]);
  // Detectar cambios concurrentes de asignación y versión antes de devolver la huella.
  const [vigente,empresa,master]=await Promise.all([leer('CapituloPodcast',id),
    leer('StartupPassport',ficha.id),leer('ArchivoAudio',archivo.id)]);
  if(vigente?.updated_date!==revision || vigente?.estado!==c.estado || vigente?.version!==version ||
    vigente?.owner_id!==c.owner_id || vigente?.passport_id!==c.passport_id || vigente?.archivo_id!==archivo.id ||
    empresa?.created_by_id!==c.owner_id || !esMasterPodcast(master) || master.sha256!==archivo.sha256 ||
    master.updated_date!==archivo.updated_date || master.evidencia_derechos!==archivo.evidencia_derechos)return bloqueo('stale');
  return {...bloqueo('revision_humana'),version,revision,input_version:identidad,
    evidencia:await sha(['brie:revision:1',identidad,usuario.id]),
    verificacion:['titular','empresa','version','referencias','master','revisor_distinto'],
    pendientes:['contenido','veracidad','licencia','autorizacion_de_uso']};
}
