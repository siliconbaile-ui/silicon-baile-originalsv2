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
  return (
    <div className="sb-panorama" data-pausa={pausado} aria-hidden="true">
      {Object.entries(vistas).map(([clave, src]) => (
        <img key={clave} src={src} alt="" data-vista={clave} data-visible={actual === clave}
          fetchPriority={actual === clave ? 'high' : 'low'} decoding="async" />
      ))}
    </div>
  );
}
