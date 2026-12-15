import { createFileRoute } from '@tanstack/react-router';
import { requireUserRoute } from '@/lib/auth-middleware';
import { esRamaConDatosDePrueba } from '@/lib/silicon-entorno.server';
import { secrets } from 'base44:runtime';
import { consultarCabina } from '@/lib/cabina-inventario';

export const Route = createFileRoute('/api/cabina-inventario')({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ request, context }) => {
        const responder=(estado,status=200)=>Response.json(estado,{status,headers:{'Cache-Control':'no-store'}});
        if(context.user.role!=='admin' || !esRamaConDatosDePrueba(request))return responder({estado:'acceso'},403);
        const key=secrets.get('ELEVENLABS_API_KEY');
        if(!key)return responder({estado:'clave'});
        const leer=async path=>{
          const res=await fetch('https://api.elevenlabs.io'+path,{
            headers:{'xi-api-key':key},signal:AbortSignal.timeout(8500),redirect:'manual',
          });
          if(!res.ok)throw Object.assign(new Error('consulta'),{status:res.status});
          return res.json();
        };
        try {return responder(await consultarCabina(leer));}
        catch(e){return responder({estado:e.status===401||e.status===403?'permiso':'consulta'});}
      },
    },
  },
});
