import { huella,grant,propuesta,fichaCabina } from '@/lib/duo-ensayo.server';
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
        try {
          const datos=await consultarCabina(leer);
          if(datos.estado!=='grant' || await huella(datos.espacio)!==grant || datos.lya!=='disponible' || datos.dj!=='disponible')return responder(datos);
          const accion=(await request.json().catch(()=>null))?.accion;
          if(accion==='crear-cabina-privada' && datos.perfiles===0 && request.headers.get('content-type')==='application/json'){
            const r=await fetch('https://api.elevenlabs.io/v1/convai/agents/create',{method:'POST',
              headers:{'xi-api-key':key,'Content-Type':'application/json'},body:JSON.stringify(propuesta),redirect:'manual',signal:AbortSignal.timeout(15000)});
            if(!r.ok){
              const error=await r.json().catch(()=>({}));
              return responder({estado:'crear-'+r.status,campos:Array.isArray(error.detail)?error.detail.map(e=>e.loc):error.detail?.status});
            }
          }else if(datos.perfiles!==1)return responder(datos);
          return responder({...datos,...await fichaCabina(leer,datos.espacio)});
        }
        catch(e){return responder({estado:e.status===401||e.status===403?'permiso':'consulta'});}
      },
    },
  },
});
