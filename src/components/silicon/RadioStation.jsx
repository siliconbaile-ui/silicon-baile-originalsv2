import { Component, lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { enlaceInterno, esVista, marcarVista, recuperarVista } from './radio/nave/ruta-nave';
import { Link } from '@tanstack/react-router';
import { AudioLines, CalendarDays, Disc3, LibraryBig, Mic, Pause, Play, Radio, TvMinimal } from 'lucide-react';
import { useAudio } from '@/lib/audio-engine';
import VinylScene from '@/components/silicon/VinylScene';
import RadioPrograms from '@/components/silicon/RadioPrograms';
import RadioSidebar from '@/components/silicon/RadioSidebar';
import StackFooter from '@/components/silicon/StackFooter';
import TrackQueue from '@/components/silicon/TrackQueue';
import { ahoraChile, programaEn } from '@/lib/radio-constantes';
import { MoveUpRight, Orbit } from 'lucide-react';
import tripulacion from './art/tripulacion.webp?no-inline';
import Vistas from './Vistas';

const Embarque = lazy(() => import('./radio/nave/ascenso/Embarque'));
const Observatorio = lazy(() => import('./radio/nave/Observatorio'));
const SalonOrbital = lazy(() => import('./radio/nave/SalonOrbital'));
const VistaOrbital = lazy(() => import('./radio/nave/VistaOrbital'));
const ProgramSchedule = lazy(() => import('./ProgramSchedule'));
const EnsayoOrbital = lazy(() => import('./radio/EnsayoOrbital'));
const DjBooth = lazy(() => import('./DjBooth'));

const modos = [
  { id: 'radio', label: 'Radio', Icon: Radio },
  { id: 'originales', label: 'Originales', Icon: LibraryBig },
  { id: 'parrilla', label: 'Parrilla', Icon: CalendarDays },
  { id: 'cabina', label: 'Cabina', Icon: Disc3 },
];
const ensayo = { id: 'ensayo', label: 'Ensayo', Icon: AudioLines };

class EntradaNave extends Component {
  state = { error: false };
  static getDerivedStateFromError() { return { error: true }; }
  render() {
    if (this.state.error) return <div role="alert" className="sb-fallo-nave">
      <p>No se pudo abrir la nave. La radio sigue disponible.</p>
      <a className="sb-btn" href="#radio">Volver a Orbital Radio</a>
      <button className="sb-btn" onClick={() => window.location.reload()}>Recargar la página</button>
    </div>;
    return <Suspense fallback={<p role="status">Abriendo la cabina…</p>}>{this.props.children}</Suspense>;
  }
}

export default function RadioStation({ data }) {
  const [pestanas, setPestanas] = useState({ actual: 'radio', visitadas: ['radio'] });
  const [llegada, situar] = useState(null);
  const [viaje, setViaje] = useState('');
  const { escucharSenal, current, status, toggle } = useAudio();
  const programaActual = programaEn(data.programas, ahoraChile().minuto);
  const opciones = data.ensayoOrbital ? [...modos, ensayo] : modos;
  const activo = opciones.some(modo => modo.id === pestanas.actual) ? pestanas.actual : 'radio';
  const ocupado = ['playing', 'loading', 'buffering'].includes(status);
  const escuchaActiva = !!current && (ocupado || status === 'paused');
  const emision = data.senal.state === 'live' && data.senal.disponible;
  const disponible = data.senal.disponible || data.catalogo.length>0;
  const tituloBoton = escuchaActiva ? (ocupado ? 'Pausar' : 'Reanudar')
    : data.senal.disponible ? 'Escuchar señal' : disponible ? 'Escuchar originales' : 'Ver parrilla';
  const accion = () => {
    if (escuchaActiva) return toggle();
    if (disponible) return escucharSenal(data.senal);
    setPanel('parrilla');
    document.getElementById('orbital-tab-parrilla')?.focus();
  };

  function setPanel(id) {
    setPestanas(anterior => anterior.actual === id ? anterior : {
      actual: id,
      visitadas: anterior.visitadas.includes(id) ? anterior.visitadas : [...anterior.visitadas, id],
    });
  }

  const cambiarVista = useCallback((hash, puerta) => {
    if (!esVista(hash)) return;
    if (hash !== '#salon-orbital') situar(null);
    else if (puerta !== undefined) situar(puerta);
    setViaje(hash);
    if (hash === '#cabina-dj') setPanel('cabina');
    if (hash === '#radio') setPanel('radio');
    marcarVista(window,hash,puerta);
  }, []);

  useEffect(() => {
    const marco = window.self !== window.top;
    const hash = window.location.hash;
    const previa = !hash && recuperarVista(window);
    if (previa) cambiarVista(previa.sala,previa.llegada);
    else if (hash) cambiarVista(hash);

    function leerEnlace() {
      const destino = window.location.hash;
      if (!destino && marco) return;
      cambiarVista(destino || '#radio');
    }
    // El evento ya pasó por la confirmación de salida de la toma privada.
    function abrirEnMarco(evento) {
      const destino = enlaceInterno(evento);
      if (!destino) return;
      evento.preventDefault();
      cambiarVista(destino, null);
    }
    if (marco) document.addEventListener('click', abrirEnMarco);
    window.addEventListener('hashchange', leerEnlace);
    return () => {
      document.removeEventListener('click', abrirEnMarco);
      window.removeEventListener('hashchange', leerEnlace);
    };
  }, [cambiarVista]);

  function navegar(event) {
    const indice = opciones.findIndex(modo => modo.id === activo);
    const posiciones = {
      ArrowLeft: (indice + opciones.length - 1) % opciones.length,
      ArrowRight: (indice + 1) % opciones.length,
      Home: 0,
      End: opciones.length - 1,
    };
    const siguiente = posiciones[event.key];
    if (siguiente === undefined) return;
    event.preventDefault();
    setPanel(opciones[siguiente].id);
    event.currentTarget.querySelectorAll('[role="tab"]')[siguiente]?.focus();
  }

  const piloto = viaje === '#vista-orbital';
  if (viaje === '#ascenso') return <EntradaNave key={viaje}>
    <Embarque alLlegar={destino => {
      if (window.self !== window.top) cambiarVista('#salon-orbital',destino);
      else {
        situar(destino);
        window.location.hash = 'salon-orbital';
      }
    }} />
  </EntradaNave>;
  if (viaje === '#salon-orbital' || viaje === '#hablar') return <EntradaNave key={viaje}>
    <SalonOrbital llegada={llegada} catalogo={data.catalogo} entradaVoz={viaje === '#hablar'} />
  </EntradaNave>;
  if (piloto || viaje === '#observatorio') return <EntradaNave key={viaje}>
    {piloto && data.ensayoOrbital ? <VistaOrbital />
      : <Observatorio ensayo={data.ensayoOrbital} enlaceAnterior={piloto} />}
  </EntradaNave>;

  return <section className="sb-orbital" data-panel={activo} aria-labelledby="orbital-titulo">
    <header className="sb-orbital-head">
      <h1 id="orbital-titulo" className="sb-h1">Orbital Radio</h1>
      {data.ensayoOrbital && <a className="sb-vista-entrada" href="#vista-orbital"><Orbit size={17} />Vista Orbital</a>}
      <div className="sb-orbital-status">
        <span className="sb-orbital-broadcast" data-live={emision}><i className="sb-dot" aria-hidden="true" />{emision ? 'Señal común' : 'Fuera del aire'}</span>
        {!emision && <span className="sb-orbital-catalog">{data.senal.disponible ? 'Señal de respaldo' : data.catalogo.length ? 'A la carta disponible' : 'Sin audio disponible'}</span>}
      </div>
    </header>

    <div className="sb-orbital-layout">
      <div className="sb-orbital-stage" aria-label="Portada de Orbital Radio">
        <div className="sb-orbital-cover" data-playing={status === 'playing'}>
          <VinylScene large />
          <div className="sb-oyendo">
            <small>{escuchaActiva ? (ocupado?'En tu reproductor':'En pausa') : emision?'En directo':data.senal.disponible?'Señal de respaldo':disponible?'A la carta':'Programación'}</small>
            <strong>{escuchaActiva ? current.titulo : data.senal.disponible ? 'Orbital Radio' : disponible ? 'Originales de la estación' : 'Aún no hay audio disponible'}</strong>
          </div>
          <div className="sb-orbital-cover-actions">
            <button type="button" className="sb-orbital-listen sb-primary" onClick={accion}>
              {ocupado && escuchaActiva ? <Pause aria-hidden="true" /> : !disponible && !escuchaActiva ? <CalendarDays aria-hidden="true"/> : <Play aria-hidden="true" />}{tituloBoton}
            </button>
            <Link to="/a-la-carta" className="sb-orbital-on-demand sb-btn"><TvMinimal aria-hidden="true" />A la carta</Link>
          </div>
        </div>
        <RadioPrograms programas={data.programas} slots={data.slots} />
      </div>

      {activo==='radio' && <section className="sb-embarcar" aria-label="Nave de Silicon Baile">
        <img src={tripulacion} alt="Lya y Alfi, agentes de la nave" width="1254" height="1254" fetchPriority="high" />
        <a className="sb-vuelo" href="#ascenso" aria-label="Embarcar desde Valparaíso"><Orbit/>Embarcar</a>
        <div>
          <small><Orbit aria-hidden="true"/> A bordo</small>
          <h2>Lya y Alfi</h2>
          <a className="sb-embarcar-voz" href="#hablar"><Mic aria-hidden="true" />Hablar con Lya y Alfi</a>
          <div className="sb-embarcar-rutas">
            <a href="#observatorio">Entrar a la nave<MoveUpRight aria-hidden="true" /></a>
            <a href="#salon-orbital">Salón 3D<MoveUpRight aria-hidden="true" /></a>
          </div>
        </div>
      </section>}

      <div className="sb-orbital-tabs" role="tablist" aria-label="Modos de Orbital Radio" onKeyDown={navegar}>
        {opciones.map(({ id, label, Icon }) => <button key={id} type="button" id={'orbital-tab-' + id} role="tab"
          aria-selected={id === activo} aria-controls={'orbital-panel-' + id}
          tabIndex={id === activo ? 0 : -1} onClick={() => setPanel(id)}>
          <Icon aria-hidden="true" /><span>{label}</span>
        </button>)}
      </div>

      <div className="sb-orbital-panels">
        {opciones.map(({ id, label }) => <section key={id} id={'orbital-panel-' + id} role="tabpanel"
          className="sb-orbital-panel" tabIndex={id === 'radio' ? undefined : 0}
          aria-labelledby={'orbital-tab-' + id} hidden={activo !== id}>
          {pestanas.visitadas.includes(id) && <Suspense fallback={<p role="status">Abriendo {label.toLowerCase()}…</p>}>
          {id === 'radio' && <RadioSidebar data={data} abrirOriginales={() => { setPanel('originales'); document.getElementById('orbital-tab-originales')?.focus(); }} />}
          {id !== 'radio' && <Vistas ruta={id} className="sb-modo-pagina">
          {id === 'originales' && <div className="sb-orbital-library">
            <h2 className="sb-h3">Originales autorizados</h2>
            <TrackQueue catalogo={data.catalogo} />
          </div>}
          {id === 'parrilla' && <ProgramSchedule programas={data.programas} slots={data.slots} />}
          {id === 'cabina' && <DjBooth catalogo={data.catalogo} programaActual={programaActual} />}
          {id === 'ensayo' && <EnsayoOrbital />}
          </Vistas>}
          </Suspense>}
        </section>)}
      </div>

      <StackFooter orbital />
    </div>
  </section>;
}
