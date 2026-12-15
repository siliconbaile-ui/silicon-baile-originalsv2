export const servicios = [
 {id:'creativos',nombre:'Piezas creativas',area:'Creative Originals',titulo:'El sonido de tu marca.',descripcion:'Avisos, identidad sonora y adaptaciones para expresar una idea en pocos segundos.',unidad:'pieza',duraciones:[15,30,60],defecto:60,estado:'A medida',incluye:['Concepto sonoro','Pieza principal','Adaptaciones por acordar'],limite:'Duración por pieza en segundos. Música, licencias, traducciones y adaptaciones se confirman aparte.'},
  {id:'podcast',nombre:'Pódcast y entrevistas',area:'Podcast Factory',titulo:'Dale una voz a tu historia.',descripcion:'Del brief al guion y al capítulo aprobado. Dos voces, edición por frases y escucha privada.',unidad:'episodio',duraciones:[5,15,25,30,45,60],defecto:25,estado:'Flujo probado',incluye:['Enfoque y guion','Voces autorizadas','Máster para revisar'],limite:'Publicación, revisiones e idiomas se confirman en la propuesta.'},
  {id:'radio',nombre:'Programas de radio',area:'Orbital Radio',titulo:'Un espacio para tu comunidad.',descripcion:'Cápsulas, programas y especiales con duración, frecuencia y calendario definidos.',unidad:'programa',duraciones:[15,30,45,60,120],defecto:30,estado:'Operación por confirmar',incluye:['Formato y escaleta','Bloque de programación','Ventana de difusión'],limite:'La señal común y cualquier compromiso de emisión requieren validación operativa.'},
  {id:'avisos',nombre:'Campañas y auspicios',area:'Brand Radio',titulo:'Haz que tu marca se escuche.',descripcion:'Avisos, menciones y auspicios identificados. Separa la creación de la pieza de sus apariciones.',unidad:'inserción',duraciones:[15,30,60],defecto:30,estado:'A medida',incluye:['Pauta por fechas','Franja por acordar','Comprobante definido'],limite:'Producción del aviso separada. Reserva sujeta a inventario y evidencia de emisión.'},
  {id:'agentes',nombre:'Conversaciones con agentes',area:'Agent Connect',titulo:'Empieza conversando.',descripcion:'Explora una idea con Lya o con el dúo Lya y Alfi. Texto, voz y contexto autorizado.',unidad:'minuto',duraciones:[],defecto:1,estado:'Piloto privado',incluye:['Voces de IA identificadas','Sesión privada','Acta con permiso aparte'],limite:'El dúo tiene un límite actual de 2 minutos por sesión en la rama autorizada. La bolsa no amplía ese límite.'},
  {id:'reuniones',nombre:'Reuniones y actas',area:'Meeting Studio',titulo:'Convierte conversaciones en acuerdos.',descripcion:'Prepara la agenda, reúne aportes y conserva el acta y las tareas expresamente acordadas.',unidad:'sesión',duraciones:[30,60,90],defecto:60,estado:'Acta demostrada',incluye:['Agenda y moderación acordadas','Acta y transcripción','Tareas explícitas'],limite:'Grabación audiovisual y videoconferencia se validan por separado.'},
  {id:'musica',nombre:'Música y experiencias',area:'DJ Astroturista',titulo:'Encuentra el sonido de tu viaje.',descripcion:'Curaduría, identidad sonora y experiencias dentro de la nave de Silicon Baile.',unidad:'hora',duraciones:[],defecto:60,estado:'A medida',incluye:['Selección musical','Diseño de experiencia','Repertorio por acordar'],limite:'Licencias aparte. La mezcla automática persistente continúa en desarrollo.'},
];
export const paquetes = [
 {nombre:'Founder On Air',id:'podcast',cantidad:1,duracion:25,descripcion:'Una entrevista de 25 min y una ronda de revisión por acordar.'},
 {nombre:'Serie de marca',id:'podcast',cantidad:4,duracion:25,descripcion:'Cuatro episodios de 25 min. 100 min originales.'},
 {nombre:'Brand Radio mensual',id:'avisos',cantidad:1,duracion:30,diarias:4,dias:20,descripcion:'Un aviso, 80 inserciones y 40 min de difusión. Producción aparte.'},
 {nombre:'Startup Partner',id:'radio',cantidad:1,duracion:15,descripcion:'Perfil, contenido mensual de 15 min y encuentro editorial. Extras por confirmar.'},
 {nombre:'Agent On Air',id:'podcast',cantidad:1,duracion:15,descripcion:'Entrevista moderada de 15 min con identidad del agente verificada.'},
 {nombre:'Corporate Studio',id:'reuniones',cantidad:4,duracion:60,descripcion:'Cuatro sesiones de 60 min y cuatro actas.'},
 {nombre:'Creative Originals',id:'creativos',cantidad:1,descripcion:'Una pieza de 60 s y dos adaptaciones. Alcance creativo a cotizar aparte.'},
 {nombre:'Especial de comunidad',id:'radio',cantidad:1,duracion:60,descripcion:'Especial de 60 min con tres entrevistas de 10 min dentro del bloque.'},
];
export const areas=[
 ['Orbital Radio','Catálogo, parrilla y reproducción. Señal central por validar.'],
 ['Startup Connect','Directorio, pitch y perfiles sujetos a aprobación.'],
 ['Podcast Factory','Guion, dos voces, versiones y revisión.'],
 ['Agent Connect','Lya y mesas moderadas. Dúo en piloto privado.'],
 ['The Club','Encuentros y comunidad con operación por confirmar.'],
 ['Meeting Studio','Agenda, aportes, actas y tareas.'],
 ['DJ Astroturista','Preescucha A/B y selección musical. Continuidad automática en desarrollo.'],
 ['Radar Editorial','Temas y fuentes para revisión editorial.'],
 ['Creative Originals','Identidad sonora, escenas y producción a medida.'],
 ['Sponsor Center','Propuestas de auspicio. Contratación automática pendiente.'],
 ['Distribution Center','Catálogo existente. RSS y canales externos por confirmar.'],
 ['Command Center / BRIE','Permisos, revisión y trazabilidad. Alcance del motor por validar.'],
];
export const nuevaLinea=id=>{
 const s=servicios.find(s=>s.id===id);
 return {id,cantidad:id==='agentes'?60:1,duracion:s.defecto,diarias:4,dias:20,precio:'',produccion:''};
};
export function validarLinea(l){
 const s=servicios.find(s=>s.id===l.id);
 return !!s && Number.isInteger(l.cantidad)&&l.cantidad>0&&l.cantidad<=999 &&
   (!s.duraciones.length||s.duraciones.includes(l.duracion)) &&
   (l.id!=='avisos'||Number.isInteger(l.diarias)&&l.diarias>0&&l.diarias<=100&&Number.isInteger(l.dias)&&l.dias>0&&l.dias<=366) &&
   [l.precio,l.produccion].every(n=>n==='' || Number.isFinite(Number(n))&&Number(n)>=0&&Number(n)<=1e9);
}
export function calcularLinea(l){
 if(!validarLinea(l))return {error:'Revisa cantidades y valores.'};
 const inserciones=l.id==='avisos'?l.diarias*l.dias:0;
 const unidades=inserciones||l.cantidad;
 const minutos=l.id==='avisos'?inserciones*l.duracion/60:l.id==='creativos'?l.cantidad*l.duracion/60:l.id==='agentes'?l.cantidad:l.id==='musica'?l.cantidad*60:l.cantidad*l.duracion;
 const pendientes=Number(l.precio==='')+Number(l.id==='avisos'&&l.produccion==='');
 const subtotal=(l.precio===''?0:Number(l.precio)*unidades)+(l.id==='avisos'&&l.produccion!==''?Number(l.produccion)*l.cantidad:0);
 return {unidades,inserciones,minutos,pendientes,subtotal};
}
export function resumenSolicitud(lineas,moneda){
 const resultados=lineas.map(calcularLinea);
 if(resultados.some(r=>r.error))return null;
 const pendientes=resultados.reduce((s,r)=>s+r.pendientes,0);
 return {pendientes,subtotal:resultados.reduce((s,r)=>s+r.subtotal,0),texto:[
 '# Solicitud de propuesta · Silicon Baile Originals',
 'Selección privada. No enviada ni reservada. Valores introducidos por el visitante, sujetos a confirmación. Moneda '+moneda+'. Impuestos, licencias y extras por acordar.',
 ...lineas.map((l,i)=>{
  const s=servicios.find(s=>s.id===l.id),r=resultados[i];
  return '\n## '+s.nombre+'\n'+l.cantidad+' '+s.unidad+'(s)'+(s.duraciones.length?' de '+l.duracion+(['avisos','creativos'].includes(l.id)?' s':' min'):'')+
   (r.inserciones?'\n'+l.diarias+' inserciones/día × '+l.dias+' días = '+r.inserciones+' inserciones':'')+
   '\nTiempo total '+r.minutos+' min. Precio unitario '+(l.precio===''?'por cotizar':l.precio+' '+moneda)+
   (l.id==='avisos'?'\nProducción por pieza '+(l.produccion===''?'por cotizar':l.produccion+' '+moneda):'')+
   '\n'+(l.detalle||'')+'\n'+s.limite;
 }),
 '\nPartidas con precio pendiente '+pendientes+'. No se consideran gratuitas.',
 '\nPor completar antes de contratar: objetivo, responsable, fechas, franjas, idiomas, revisiones, derechos, condiciones de pago y aprobación de la versión final.',
 ].join('\n')};
}

