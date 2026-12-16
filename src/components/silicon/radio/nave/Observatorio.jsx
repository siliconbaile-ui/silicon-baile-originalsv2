import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Orbit, Pause, Play } from 'lucide-react';
import Panorama from './Panorama';
import './observatorio.css';

// La ventana pública no importa el guion, las notas ni la sala de ensayo.
const estaciones = [
  { id: 'cabina', nombre: 'Tierra', titulo: 'Primera luz', texto: 'A un lado, las ciudades siguen encendidas. Al otro, ya amanece.' },
  { id: 'luna', nombre: 'Luna', titulo: 'Mirar atrás', texto: 'Por un instante, todo lo que llamamos casa cabe en la ventanilla.' },
  { id: 'saturno', nombre: 'Saturno', titulo: 'Anillos de hielo', texto: 'En la cabina se hace silencio. Los anillos pasan como surcos de un vinilo.' },
  { id: 'voyager', nombre: 'Más allá', titulo: 'Mar abierto', texto: 'La última señal de casa viaja con nosotros. ¿Qué sonido te llevarías?' },
];
const reducir = '(prefers-reduced-motion: reduce)';
const siguiente = i => (i + 1) % estaciones.length;
const rumbos = ['la Luna', 'Saturno', 'las estrellas', 'la Tierra'];

export default function Observatorio({ ensayo, enlaceAnterior }) {
  const [indice, ir] = useState(0);
  const [pausa, pausar] = useState(false);
  const [fija, fijar] = useState(() => window.matchMedia(reducir).matches);
  const [oculta, ocultar] = useState(() => document.hidden);
  const quieto = pausa || fija || oculta;
  const sitio = estaciones[indice];
  const regreso = useRef(null);
  const restante = useRef(25000);

  useEffect(() => {
    regreso.current?.focus({ preventScroll: true });
    const media = window.matchMedia(reducir);
    const preferencia = () => fijar(media.matches);
    const visibilidad = () => ocultar(document.hidden);
    media.addEventListener('change', preferencia);
    document.addEventListener('visibilitychange', visibilidad);
    return () => {
      media.removeEventListener('change', preferencia);
      document.removeEventListener('visibilitychange', visibilidad);
    };
  }, []);

  useEffect(() => { restante.current = 25000; }, [indice]);

  useEffect(() => {
    if (quieto) return;
    const inicio = performance.now();
    const reloj = setTimeout(() => ir(siguiente), restante.current);
    return () => {
      clearTimeout(reloj);
      restante.current = Math.max(0, restante.current - (performance.now() - inicio));
    };
  }, [indice, quieto]);

  return <section className="sb-mirador" aria-label="Observatorio orbital" data-escena={sitio.id} data-pausa={quieto}>
    <Panorama escena={sitio.id} pausado={quieto} />
    <div className="sb-mirador-luz" aria-hidden="true" />
    <header>
      <a href="#radio" aria-label="Volver a Orbital Radio"><ArrowLeft />Radio</a>
      <a href="#salon-orbital" className="sb-salon-puerta" aria-label="Entrar al salón de Silicon Baile"><Orbit /> Salón 3D</a>
      {fija ? <small>Vista fija</small> : <button onClick={() => pausar(p => !p)}
        aria-label={pausa ? 'Reanudar viaje' : 'Pausar viaje'}>
        {pausa ? <Play /> : <Pause />}<span>{pausa ? 'Reanudar' : 'Pausar'}</span>
      </button>}
    </header>
    <div className="sb-mirador-relato" aria-live={quieto ? 'polite' : 'off'}>
      <div className="sb-mirador-id"><i /> 0{indice + 1} / 04 <b /> {sitio.nombre}</div>
      <h1 ref={regreso} tabIndex={-1}>{sitio.titulo}</h1>
      <p>{sitio.texto}</p>
      <div className="sb-mirador-acciones">
        <button onClick={() => ir(siguiente)}>Rumbo a {rumbos[indice]} <ArrowRight /></button>
        {ensayo && <a href="#vista-orbital">Abrir Bitácora 01</a>}
      </div>
    </div>
    {enlaceAnterior && <p className="sb-mirador-nota" role="status">El piloto privado requiere una rama con datos de ensayo.</p>}
    <nav aria-label="Destinos de la nave">
      {estaciones.map((e, i) => <button key={e.id} aria-current={i === indice ? 'step' : undefined} onClick={() => ir(i)}>
        <span aria-hidden="true" data-astro={e.id} />{e.nombre}
      </button>)}
    </nav>
  </section>;
}
