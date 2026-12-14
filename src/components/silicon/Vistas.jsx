import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const TOLERANCIA_DESPLAZAMIENTO = 2;

// Paginar el mismo árbol conserva el estado de formularios, sesiones y audio.
// Sin JS, el contenido conserva su desplazamiento nativo.
export default function Vistas({ as: Element = 'div', ruta = '', children, ...atributos }) {
  const marco = useRef(null);
  const [pasos, dividir] = useState([0]);
  const [indice, ubicar] = useState(0);
  const puntos = useRef([0]);
  useEffect(() => {
    const nodo = marco.current;
    nodo.scrollTop = 0;
    let turno;
    const leer = () => {
      const desplazamiento = Math.ceil(nodo.scrollTop);
      let i = 0;
      while (i+1 < puntos.current.length && puntos.current[i+1] <= desplazamiento+TOLERANCIA_DESPLAZAMIENTO) i++;
      ubicar(i);
    };
    const medir = () => {
      const alto = nodo.clientHeight;
      if (!alto) return;
      const barra = nodo.nextElementSibling?.offsetHeight || 0;
      const tope = nodo.scrollHeight-alto;
      const siguientes = [0];
      if (tope > barra+2) {
        const origen = nodo.getBoundingClientRect().top - nodo.scrollTop;
        const piezas = Array.from(nodo.querySelectorAll('h1,h2,h3,li,p,button,summary,label,input,select,textarea,a,article,section'))
          .map(e=>e.getBoundingClientRect())
          .filter(r=>r.height>0 && r.height<alto*.6)
          .map(r=>({inicio:Math.floor(r.top-origen)-6, fin:r.bottom-origen+5}));
        let pos = 0;
        while (pos < tope) {
          const borde = pos + alto;
          const corte = piezas.reduce((menor,p)=>p.inicio>pos+alto*.54 && p.inicio<borde && p.fin>borde
            ? Math.min(menor,p.inicio) : menor, borde-Math.min(25,Math.floor(alto*.12)));
          pos = Math.min(tope,Math.max(pos+1,corte));
          siguientes.push(pos);
        }
      }
      // Si estamos en el inicio de una vista, conservarla aunque la consulta
      // añada contenido y mueva su punto de inicio. El foco por teclado puede
      // dejar una posición intermedia que conviene conservar.
      const vistaAlineada = puntos.current.findLastIndex(
        punto => Math.abs(punto - nodo.scrollTop) <= TOLERANCIA_DESPLAZAMIENTO,
      );
      puntos.current = siguientes;
      if (vistaAlineada > 0) {
        const destino = siguientes[Math.min(vistaAlineada, siguientes.length - 1)];
        if (Math.abs(destino - nodo.scrollTop) > TOLERANCIA_DESPLAZAMIENTO) nodo.scrollTop = destino;
      }
      dividir(prev => prev.length===siguientes.length && prev.every((v,i)=>v===siguientes[i]) ? prev : siguientes);
      leer();
    };
    const pedir = () => {
      cancelAnimationFrame(turno);
      turno = requestAnimationFrame(medir);
    };
    const tamano = new ResizeObserver(pedir);
    const seguir = () => {
      tamano.disconnect();
      tamano.observe(nodo);
      for (const hijo of nodo.children) tamano.observe(hijo);
      pedir();
    };
    const cambios = new MutationObserver(ms=>{
      if (ms.some(m=>m.target===nodo)) seguir();
      else pedir();
    });
    cambios.observe(nodo,{subtree:true,childList:true,attributes:true,attributeFilter:['hidden','open']});
    seguir();
    medir();
    nodo.addEventListener('scroll', leer, {passive:true});
    return () => {
      cancelAnimationFrame(turno);
      nodo.removeEventListener('scroll', leer);
      tamano.disconnect();
      cambios.disconnect();
    };
  }, [ruta]);
  function ir(i) {
    const nodo = marco.current;
    nodo.focus({preventScroll:true});
    nodo.scrollTop = puntos.current[i] ?? pasos[i];
    ubicar(i);
  }
  return <div className="sb-vistas" data-varias={pasos.length>1}>
    <Element {...atributos} tabIndex={-1} ref={marco}>{children}</Element>
    {pasos.length>1 && <nav className="sb-pasos" aria-label="Páginas de contenido">
      <button type="button" aria-label="Vista anterior" disabled={indice===0} onClick={()=>ir(indice-1)}><ChevronLeft/>Anterior</button>
      <span aria-live="polite" aria-atomic="true">{indice+1} / {pasos.length}</span>
      <button type="button" aria-label="Siguiente vista" disabled={indice>=pasos.length-1} onClick={()=>ir(indice+1)}>Siguiente<ChevronRight/></button>
    </nav>}
  </div>;
}
