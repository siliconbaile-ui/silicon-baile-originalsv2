import { createFileRoute } from '@tanstack/react-router';
import { requireUserRoute } from '@/lib/auth-middleware';
import { esRamaConDatosDePrueba } from '@/lib/silicon-entorno.server';
import { sesionSalon, cerrarAgente } from '@/lib/agente.functions';
import { actaLlamada } from '@/lib/acta.functions';

export const Route = createFileRoute('/api/cabina-inventario')({
  server: {
    middleware: [requireUserRoute],
    handlers: {
      POST: async ({ request, context }) => {
        const responder=(estado,status=200)=>Response.json(estado,{status,headers:{'Cache-Control':'no-store'}});
        if(context.user.role!=='admin' || !esRamaConDatosDePrueba(request) || request.headers.get('content-type')!=='application/json')return responder({estado:'acceso'},403);
        const data=await request.json();
        if(data.accion==='cerrar')return responder(await cerrarAgente({data}));
        if(data.accion==='acta')return responder(await actaLlamada({data:data.acta}));
        return responder(await sesionSalon({data}));
      },
    },
  },
});
