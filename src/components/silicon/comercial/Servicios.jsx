import { useRef, useState } from 'react';
import { Link } from '@tanstack/react-router';
import { ArrowRight, ArrowLeft, Check, Download, FileText, Headphones, Plus, Trash2, X } from 'lucide-react';
import { servicios, paquetes, areas, nuevaLinea, calcularLinea, resumenSolicitud } from '@/lib/oferta-comercial';
import { descargarTexto } from '@/lib/descargar';
import './servicios.css';

const numero=n=>new Intl.NumberFormat('es-CL',{maximumFractionDigits:2}).format(n);
const pasos=['Explorar','Paquetes','Configurar','Mi propuesta'];
export default function Servicios(){
 const [paso,ir]=useState(0),[pagina,ver]=useState(0),[lineas,elegir]=useState([]),[actual,seleccionar]=useState(0);
 const [moneda,cambiarMoneda]=useState('CLP'),[aviso,avisar]=useState(''),[detalle,describir]=useState(null);
 const titulo=useRef(null),dialogo=useRef(null);
 const paginas=paso===1?Math.ceil(paquetes.length/4):Math.ceil(servicios.length/3);
 const resumen=resumenSolicitud(lineas,moneda);
 const l=lineas[actual],s=servicios.find(s=>s.id===l?.id),r=l&&calcularLinea(l);
 const cambiar=(campo,valor)=>{elegir(lista=>lista.map((v,i)=>i===actual?{...v,[campo]:valor}:v));avisar('');};
 function navegar(i){ir(i);ver(0);avisar('');requestAnimationFrame(()=>titulo.current?.focus());}
 function agregar(id,paquete){
  elegir(prev=>{
   const index=prev.findIndex(l=>l.id===id);
   const nueva={...nuevaLinea(id),...(paquete?{cantidad:paquete.cantidad,...(paquete.duracion?{duracion:paquete.duracion}:{}),...(paquete.diarias?{diarias:paquete.diarias,dias:paquete.dias}:{}),detalle:paquete.nombre+'. '+paquete.descripcion}:{})};
   seleccionar(index>=0?index:prev.length);
   return index>=0?prev.map((l,i)=>i===index&&paquete?nueva:l):[...prev,nueva];
  });
  navegar(2);
 }
 const quitar=()=>{elegir(v=>v.filter((_,i)=>i!==actual));seleccionar(Math.max(0,actual-1));};
 const abrirDetalles=d=>{describir(d);dialogo.current.showModal();};
 const avanzar=()=>navegar((paso+1)%4);
 const entrada=(label,campo,max)=> <label>{label}<input inputMode="numeric" type="number" min="1" max={max} step="1" value={l[campo]} onChange={e=>cambiar(campo,e.target.value===''?'':Number(e.target.value))}/></label>;
 const precio=(label,campo)=> <label>{label}<span className="sc-precio"><input type="number" inputMode="decimal" min="0" max="1000000000" step="0.01" placeholder="Por cotizar" value={l[campo]} onChange={e=>cambiar(campo,e.target.value)}/><small>{moneda}</small></span></label>;
 return <section className="sc-oferta" aria-label="Servicios y cotización">
  <header className="sc-cabecera">
   <div><span className="sc-ceja">SILICON BAILE ORIGINALS</span><h1 ref={titulo} tabIndex="-1">{paso===0?'Tu historia merece escucharse.':paso===1?'Encuentra tu formato.':paso===2?'Dale forma a tu propuesta.':'Tu próxima conversación empieza aquí.'}</h1><p>Radio, pódcast y experiencias con agentes. Elige el alcance y prepara tu solicitud.</p></div>
   <Link to="/orbital-radio" className="sc-volver"><Headphones size={16}/>Volver a la radio</Link>
  </header>
  <nav className="sc-pasos" aria-label="Configurar una propuesta">{pasos.map((p,i)=><button key={p} type="button" aria-current={paso===i?'step':undefined} onClick={()=>navegar(i)}><span>{i+1}</span>{p}</button>)}</nav>
  <div className="sc-cuerpo">
   <div className="sc-trabajo">
    {paso===0 && <div className="sc-explorar">
     <div className="sc-etiqueta"><p>¿Qué quieres crear?</p><button onClick={()=>abrirDetalles('areas')}>Ver las 12 áreas</button></div>
     <div className="sc-tarjetas">{servicios.slice(pagina*3,pagina*3+3).map((s,i)=><article key={s.id} className="sc-tarjeta">
      <div className="sc-onda" aria-hidden="true">{Array.from({length:17},(_,j)=><i key={j} style={{height:8+Math.round(Math.abs(Math.sin(j*1.8+i))*25)}}/>)}</div>
      <span className="sc-ceja">{s.area}</span><h2>{s.nombre}</h2><p>{s.descripcion}</p><small>{s.estado}</small>
      <div className="sc-acciones"><button className="sc-principal" onClick={()=>agregar(s.id)}><Plus size={15}/>Elegir</button><button aria-label={'Detalles de '+s.nombre} onClick={()=>abrirDetalles(s)}>Detalles</button></div>
     </article>)}</div>
     <div className="sc-paginacion"><button disabled={!pagina} onClick={()=>ver(p=>Math.max(0,p-1))}><ArrowLeft size={16}/>Anterior</button><span>{pagina+1} / {paginas}</span><button disabled={pagina===paginas-1} onClick={()=>ver(p=>Math.min(paginas-1,p+1))}>Más servicios<ArrowRight size={16}/></button></div>
    </div>}
    {paso===1 && <div className="sc-paquetes"><div className="sc-etiqueta"><p>Composiciones sugeridas, sujetas a cotización</p><span>{pagina+1} / 2</span></div>
      <div className="sc-paquetes-lista">{paquetes.slice(pagina*4,pagina*4+4).map(p=><article key={p.nombre}><div><h2>{p.nombre}</h2><p>{p.descripcion}</p></div><button aria-label={'Configurar '+p.nombre} onClick={()=>agregar(p.id,p)}>Configurar<ArrowRight size={15}/></button></article>)}</div>
      <div className="sc-paginacion"><button disabled={!pagina} onClick={()=>ver(p=>Math.max(0,p-1))}>Anterior</button><button disabled={pagina===paginas-1} onClick={()=>ver(p=>Math.min(paginas-1,p+1))}>Otros paquetes</button></div>
    </div>}
    {paso===2 && (l?<div className="sc-configurar">
      <div className="sc-etiqueta"><label>Servicio seleccionado<select value={actual} onChange={e=>seleccionar(Number(e.target.value))}>{lineas.map((l,i)=><option key={l.id} value={i}>{servicios.find(s=>s.id===l.id).nombre}</option>)}</select></label><button aria-label="Quitar servicio" onClick={quitar}><Trash2 size={16}/></button></div>
      <div className="sc-config-titulo"><h2>{s.nombre}</h2><span>{s.estado}</span></div>
      {l.detalle && <p className="sc-detalle-paquete">{l.detalle} Los campos calculan el servicio principal. Los complementos requieren confirmación.</p>}
      <div className="sc-campos">
       {entrada(s.id==='avisos'?'Piezas distintas':s.id==='agentes'?'Minutos de conversación':s.id==='musica'?'Horas de servicio':'Cantidad de '+s.unidad+'s','cantidad',999)}
       {s.duraciones.length>0 && <label>{s.id==='avisos'?'Duración del aviso':'Duración por '+s.unidad}<select value={l.duracion} onChange={e=>cambiar('duracion',Number(e.target.value))}>{s.duraciones.map(d=><option key={d} value={d}>{d} {['avisos','creativos'].includes(s.id)?'segundos':'minutos'}</option>)}</select></label>}
       {s.id==='avisos' && <>{entrada('Inserciones diarias en total','diarias',100)}{entrada('Días de campaña','dias',366)}</>}
      </div>
      <details className="sc-tarifas"><summary>Simular con un precio recibido</summary><p>Introduce los valores de tu propuesta. No son tarifas oficiales y no se envían.</p><div className="sc-campos">{precio('Precio por '+s.unidad,'precio')}{s.id==='avisos' && precio('Producción por pieza','produccion')}</div></details>
      <div className="sc-medida" role="status">{r?.error?r.error:<><strong>{numero(r.minutos)} min</strong><span>{r.inserciones?numero(r.inserciones)+' inserciones en total':'de contenido o servicio seleccionado'}</span></>}</div>
      <p className="sc-limite">{s.limite}</p>
      <button className="sc-principal" onClick={()=>navegar(3)} disabled={!!r?.error}>Revisar mi propuesta<ArrowRight size={16}/></button>
     </div>:<div className="sc-vacio"><FileText/><h2>Comienza eligiendo un servicio.</h2><p>Puedes combinar producción, difusión y acompañamiento.</p><button className="sc-principal" onClick={()=>navegar(0)}>Explorar servicios</button></div>)}
    {paso===3 && <div className="sc-entrega">
     <h2>{lineas.length?'Tu selección está lista para conversar.':'Una propuesta a tu medida.'}</h2>
     {lineas.length>0 && <div className="sc-resumen-movil"><label>Moneda de simulación<select value={moneda} onChange={e=>{cambiarMoneda(e.target.value);elegir(v=>v.map(l=>({...l,precio:'',produccion:''})));}}><option>CLP</option><option>USD</option></select></label><strong>{resumen && lineas.some(l=>l.precio!==''||l.produccion!=='')?numero(resumen.subtotal)+' '+moneda:'Por cotizar'}</strong><small>{resumen?.pendientes?resumen.pendientes+' partida(s) sin precio. No son gratuitas.':'Simulación con valores introducidos por ti.'}</small></div>}
     <p>Descarga el alcance y compártelo con el equipo de Silicon Baile para confirmar precio, fechas y disponibilidad.</p>
     <ol><li><Check size={15}/>Selecciona servicios y cantidades.</li><li><Check size={15}/>Acuerda voces, derechos, revisiones y canales.</li><li><Check size={15}/>Recibe una cotización escrita antes de reservar.</li></ol>
     <div className="sc-entrega-botones"><button className="sc-principal" disabled={!lineas.length||!resumen} onClick={()=>descargarTexto(resumen.texto,'solicitud-siliconbaile.md')}><Download size={16}/>Descargar solicitud</button><button disabled={!lineas.length||!resumen} onClick={async()=>{try{await navigator.clipboard.writeText(resumen.texto);avisar('Solicitud copiada.');}catch{avisar('Usa Descargar solicitud para conservarla.');}}}>Copiar selección</button></div>
     <p role="status">{aviso||'La solicitud no se envía automáticamente.'}</p>
     <button className="sc-link" onClick={()=>abrirDetalles('condiciones')}>Cómo se entrega y qué se acuerda</button>
    </div>}
   </div>
   <aside className="sc-resumen" aria-label="Resumen de la propuesta">
    <span className="sc-ceja">TU PROPUESTA</span><h2>{lineas.length?lineas.length+' servicio'+(lineas.length===1?'':'s'):'Empieza con una idea.'}</h2>
    <p className="sc-resumen-descripcion">{lineas.length?'Alcance privado en esta pestaña.':'Elige un formato y descubre cómo se calcula.'}</p>
    {lineas.length>0 && <><label className="sc-moneda">Moneda de simulación<select value={moneda} onChange={e=>{cambiarMoneda(e.target.value);elegir(v=>v.map(l=>({...l,precio:'',produccion:''})));}}><option>CLP</option><option>USD</option></select></label>
     <div className="sc-listado">{lineas.map((l,i)=>{const s=servicios.find(s=>s.id===l.id),r=calcularLinea(l);return <button key={l.id} onClick={()=>{seleccionar(i);navegar(2);}}><span>{s.nombre}</span><small>{r.error?'Revisar':r.inserciones?r.inserciones+' inserciones':l.cantidad+' '+s.unidad+'(s)'}</small></button>;})}</div>
     <div className="sc-total" role="status"><span>{resumen?.pendientes?'Subtotal con precios introducidos':'Total simulado'}</span><strong>{resumen && lineas.some(l=>l.precio!==''||l.produccion!=='')?numero(resumen.subtotal)+' '+moneda:'Por cotizar'}</strong><small>{resumen?resumen.pendientes?resumen.pendientes+' partida(s) sin precio. No son gratuitas.':'Valores introducidos por ti.': 'Revisa los valores.'}</small></div></>}
    <p className="sc-legal">Precios sujetos a confirmación. Impuestos, licencias, producción adicional y disponibilidad se acuerdan por escrito.</p>
    {paso!==3 && <button className="sc-principal" disabled={!lineas.length} onClick={()=>navegar(3)}>Mi propuesta<ArrowRight size={15}/></button>}
   </aside>
  </div>
  <footer className="sc-pie"><span>Una pieza producida puede tener muchas apariciones.</span><button onClick={()=>abrirDetalles('unidades')}>Entender las unidades</button><button aria-label="Siguiente paso" onClick={avanzar}>Continuar<ArrowRight size={15}/></button></footer>
  <dialog className="sc-dialogo" ref={dialogo} onClose={()=>describir(null)} aria-label={detalle?.nombre||'Guía de contratación'}>
   <button className="sc-cerrar" aria-label="Cerrar detalles" onClick={()=>dialogo.current.close()}><X/></button>
   {detalle==='areas'?<><span className="sc-ceja">EL ECOSISTEMA</span><h2>Doce áreas, una conversación.</h2><div className="sc-areas">{areas.map(([n,d])=><article key={n}><h3>{n}</h3><p>{d}</p></article>)}</div></>:detalle==='unidades'?<><h2>Qué estás contratando</h2><p>Producción es crear la pieza. Difusión es programar sus apariciones. Un minuto de agente mide el tiempo conectado. Una hora de producción mide trabajo, no duración del máster.</p><p>4 apariciones diarias de 30 segundos durante 20 días suman 80 inserciones y 40 minutos. El número de piezas indica cuántos avisos distintos se producen. No multiplica las inserciones diarias totales.</p><p>Un programa de una hora puede contener entrevistas, música y continuidad. La audiencia y la escucha efectiva se reportan aparte.</p></>:detalle==='condiciones'?<><h2>Antes de reservar</h2><p>Definimos objetivo, público, materiales, canales, fechas y responsables. La propuesta confirma precios, moneda, impuestos, revisiones, derechos, pago, cancelación y forma de acreditar la entrega.</p><p>La aprobación de un contenido privado no autoriza su publicación. La emisión, RSS y los canales externos requieren confirmación operativa. No hay audiencia mínima ni resultados comerciales garantizados.</p></>:detalle && <><span className="sc-ceja">{detalle.area}</span><h2>{detalle.titulo}</h2><p>{detalle.descripcion}</p><ul>{detalle.incluye.map(t=><li key={t}>{t}</li>)}</ul><p>{detalle.limite}</p><button className="sc-principal" onClick={()=>{dialogo.current.close();agregar(detalle.id);}}>Configurar este servicio</button></>}
  </dialog>
 </section>;
}

