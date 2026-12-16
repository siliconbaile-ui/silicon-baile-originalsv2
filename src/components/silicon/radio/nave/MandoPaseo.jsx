import { useRef } from 'react';
import { ArrowDown, ArrowUp, Move, Orbit, Footprints, ChevronRight } from 'lucide-react';

const cercania = {esclusa:'Bailar', mesa:'Mezclar', puente:'Entrar al estudio', mando:'Ver mirador'};

export default function MandoPaseo({ motor, cerca, flota, bailando, entrar, volver, ocupado }) {
  const puntero=useRef(null);
  function desplazar(e) {
    if (puntero.current !== e.pointerId) return;
    const nodo=e.currentTarget;
    const {x,y,width:w}=nodo.getBoundingClientRect();
    const dx=e.clientX-x-w/2, dy=e.clientY-y-w/2;
    const r=Math.max(w*.3,Math.hypot(dx,dy));
    nodo.firstElementChild.style.transform='translate('+dx/r*w*.26+'px,'+dy/r*w*.26+'px)';
    motor.current?.caminar(dx/r,-dy/r);
  }
  function parar(e) {
    if(e.pointerId!==puntero.current)return;
    puntero.current=null;
    e.currentTarget.firstElementChild.style.transform='';
    motor.current?.caminar(0,0);
  }
  return <div className="sb-pilotaje">
    <div className="sb-palanca" role="group" aria-label="Mando de movimiento. Arrastra o usa las flechas."
      onPointerDown={e=>{
        if(puntero.current!==null || e.button!==0)return;
        e.currentTarget.setPointerCapture(e.pointerId);
        puntero.current=e.pointerId;
        desplazar(e);
      }} onPointerMove={desplazar} onPointerUp={parar} onPointerCancel={parar} onLostPointerCapture={parar}>
      <i><Move/></i>
    </div>
    <div className="sb-pasos-paseo">
      <div className="sb-instruccion">
        <span><kbd>WASD</kbd> Camina · Arrastra para mirar · <kbd>G</kbd> Flota{flota?' · X/Z Altura · F Freno':''}</span>
        <small>Mueve el mando y arrastra la vista</small>
      </div>
      <div className="sb-acciones-paseo">
        <button onClick={volver}>Ver salón</button>
        {cerca && <button className="sbo-primary" disabled={cerca==='mesa' && ocupado} onClick={entrar}>
          <kbd>E</kbd>{cerca==='esclusa' && bailando?'Parar':cercania[cerca]}<ChevronRight/>
        </button>}
      </div>
    </div>
    <div className="sb-gravedad">
      {flota && <div>{[1,-1].map(n=>
        <button key={n} aria-label={n===1?'Subir flotando':'Bajar flotando'}
          onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);motor.current?.altura(n);}}
          onLostPointerCapture={()=>motor.current?.altura(0)}
          onKeyDown={e=>{if([' ','Enter'].includes(e.key))motor.current?.altura(n);}}
          onKeyUp={()=>motor.current?.altura(0)} onBlur={()=>motor.current?.altura(0)}>
          {n===1?<ArrowUp/>:<ArrowDown/>}
        </button>)}</div>}
      <button onClick={()=>motor.current?.flotar()} aria-pressed={flota}>
        {flota?<Footprints/>:<Orbit/>}{flota?'Aterrizar':'Flotar'}
      </button>
    </div>
  </div>;
}
