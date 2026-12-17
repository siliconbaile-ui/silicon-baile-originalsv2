import {useEffect, useState} from 'react';
import cabina from './cabina.webp';
import luna from './luna.webp';
import saturno from './saturno.webp';
import voyager from './voyager.webp';
import './panorama.css';

// Ilustraciones procedurales del piloto. El sombreado de los planetas y las
// nebulosas se calculó fuera del navegador para que el audio tenga prioridad.
const vistas = { cabina, luna, saturno, voyager };

export default function Panorama({ escena, pausado }) {
  const actual = Object.hasOwn(vistas, escena) ? escena : 'cabina';
  const [visible,mostrar]=useState(null);
  const [fallo,marcarFallo]=useState(null);
  const [intento,reintentar]=useState(0);
  useEffect(()=>{
    if(visible?.id===actual)return;
    let vigente=true;
    const imagen=new Image();
    const src=vistas[actual]+(intento?'?intento='+intento:'');
    const error=()=>{if(vigente)marcarFallo(actual);};
    const limite=setTimeout(error,10000);
    imagen.onload=()=>{
      if(!vigente)return;
      clearTimeout(limite);
      mostrar({id:actual,src});
      marcarFallo(null);
    };
    imagen.onerror=error;
    imagen.fetchPriority='high';
    imagen.src=src;
    return ()=>{
      vigente=false;
      clearTimeout(limite);
      imagen.onload=imagen.onerror=null;
    };
  },[actual,intento,visible]);
  return (<>
    <div className="sb-panorama" data-pausa={pausado} aria-hidden="true">
      {visible && <img key={visible.id} src={visible.src} alt="" data-vista={visible.id}
        fetchPriority="high" decoding="async" />}
    </div>
    {actual!==visible?.id && <div className="sb-panorama-estado" role="status">
      {fallo===actual ? <button type="button" onClick={()=>{marcarFallo(null);reintentar(n=>n+1);}}>Reintentar imagen</button> : 'Cargando vista…'}
    </div>}
    </>
  );
}
