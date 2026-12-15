import { createServerFn } from '@tanstack/react-start';
import { getRequest } from '@tanstack/react-start/server';
import { z } from 'zod';
import { requireUser } from '@/lib/auth-middleware';
import { esRamaConDatosDePrueba } from '@/lib/silicon-entorno.server';
import { coleccionDj, pistaEnsayo } from './banco-dj';

export const bancoDj = createServerFn({method:'GET'}).middleware([requireUser]).handler(async ({context})=>{
  const dev=esRamaConDatosDePrueba(getRequest());
  if(context.user.role!=='admin'||!dev)return [];
  const filas=await context.getBase44().entities.ArchivoAudio.filter({coleccion:coleccionDj},'titulo',300);
  return filas.filter(a=>pistaEnsayo(a,context.user.role,dev))
    .map(({id,titulo,duracion_seg})=>({id,titulo,duracion_seg,privada:true,autoria:'Ensayo privado'}));
});

export const escucharBanco = createServerFn({method:'POST'}).middleware([requireUser])
  .validator(z.object({id:z.string().regex(/^[a-zA-Z0-9_-]{6,64}$/)}))
  .handler(async ({data,context})=>{
    const dev=esRamaConDatosDePrueba(getRequest());
    if(!dev||context.user.role!=='admin')throw Error('Acceso restringido.');
    const cliente=context.getBase44();
    const a=await cliente.entities.ArchivoAudio.get(data.id);
    if(!pistaEnsayo(a,context.user.role,dev))throw Error('Pista fuera del ensayo.');
    const {signed_url}=await cliente.asServiceRole.integrations.Core.CreateFileSignedUrl({file_uri:a.file_uri,expires_in:3600});
    return signed_url;
  });
