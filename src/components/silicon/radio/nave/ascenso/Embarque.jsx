import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Armchair, ChevronsRight, Compass, MapPin, Pause, Play, Volume2, VolumeX } from 'lucide-react';
import { useAudio } from '@/lib/audio-engine';
import { useAgentCall } from '@/lib/agent-call';
import { cabinSound } from './cabinSound';
import { avance, destinos, etapas, flightSeconds, itinerary } from './boardingIntent';
import puerto from './valparaiso.png?no-inline';
import './embarque.css';

const reducir = '(prefers-reduced-motion: reduce)';
const cabinas = [
  ['red', 'Roja', 'Recepción', Compass],
  ['blue', 'Azul', 'Cowork', Armchair],
];

export default function Embarque({ alLlegar }) {
  const [ruta, elegir] = useState('');
  const [directo, omitir] = useState(() => matchMedia(reducir).matches);
  const [pausado, pausar] = useState(false);
  const [estado, indicar] = useState('cargando');
  const [intento, reintentar] = useState(0);
  const [fx, activar] = useState(false);
  const [sinEfectos, fallar] = useState(false);
  const [tramo, mostrar] = useState(0);
  const [oculto, ocultar] = useState(document.hidden);
  const lienzo = useRef(null), barra = useRef(null), halo = useRef(null), cota = useRef(null);
  const motor = useRef(null), sonido = useRef(null), tiempo = useRef(0);
  const entrada = useRef(null), salto = useRef(null), accion = useRef(alLlegar);
  const { status } = useAudio();
  const llamada = useAgentCall();
  const ocupado = llamada.activa || ['playing','loading','buffering'].includes(status);
  const parado = pausado || oculto || estado !== 'listo';
  const destino = cabinas.find(c => c[0] === ruta)?.[2];

  useEffect(() => { accion.current = alLlegar; }, [alLlegar]);
  useEffect(() => {
    const preferencia = matchMedia(reducir);
    const actualizar = () => { omitir(preferencia.matches); if (preferencia.matches) pausar(true); };
    const ocultarPagina = () => ocultar(document.hidden);
    document.addEventListener('visibilitychange', ocultarPagina);
    preferencia.addEventListener('change', actualizar);
    return () => {
      document.removeEventListener('visibilitychange', ocultarPagina);
      preferencia.removeEventListener('change', actualizar);
    };
  }, []);

  useEffect(() => {
    if (!ruta) {
      entrada.current?.focus({ preventScroll:true });
      return;
    }
    const canvas = lienzo.current;
    salto.current?.focus({ preventScroll:true });
    let vigente = true;
    const aviso = setTimeout(() => { if (vigente) indicar('demora'); }, 8000);
    const perder = () => {
      if (!vigente) return;
      vigente = false;
      clearTimeout(aviso);
      indicar('fallo');
    };
    canvas.addEventListener('webglcontextlost', perder);
    import('./lift').then(({ flight }) => {
      if (!vigente) return;
      const escena = flight(canvas, ruta, perder);
      motor.current = escena;
      escena.draw(tiempo.current);
      clearTimeout(aviso);
      if (vigente) indicar('listo');
    }).catch(perder);
    return () => {
      vigente = false;
      clearTimeout(aviso);
      canvas.removeEventListener('webglcontextlost', perder);
      motor.current?.dispose();
      motor.current = null;
      sonido.current?.close();
      sonido.current = null;
    };
  }, [ruta, intento]);

  useEffect(() => {
    if (!fx || ocupado || parado) sonido.current?.pause();
    else sonido.current?.resume();
    if (ocupado) activar(false);
  }, [fx, ocupado, parado]);

  useEffect(() => {
    if (!ruta || parado) return;
    let id, anterior, fase = itinerary(tiempo.current).leg;
    function dibujar(ahora) {
      if (!motor.current) return;
      if (document.hidden) {
        anterior = undefined;
        id = requestAnimationFrame(dibujar);
        return;
      }
      const deltaMs = ahora - (anterior ?? ahora);
      const p = avance(ruta, tiempo.current, deltaMs);
      anterior = ahora;
      const { leg, second, fade } = itinerary(p);
      try {
        const altura = motor.current.draw(p, deltaMs);
        tiempo.current = p;
        if (fase !== leg) { fase = leg; mostrar(leg); }
        cota.current.textContent = second ? 'En órbita' : Math.round(altura) + ' m';
        barra.current.style.transform = 'scaleX(' + p + ')';
        halo.current.style.opacity = fade;
        if (fx && !ocupado) sonido.current?.update(p, leg);
      } catch { indicar('fallo'); return; }
      if (p >= 1) accion.current(destinos[ruta]);
      else id = requestAnimationFrame(dibujar);
    }
    id = requestAnimationFrame(dibujar);
    return () => cancelAnimationFrame(id);
  }, [ruta, parado, fx, ocupado]);

  // Aprovechar el tramo en órbita para descargar el destino sin montar un
  // segundo contexto WebGL. Ahorrar datos si el dispositivo lo solicita.
  useEffect(()=>{
    if(tramo!==3 || parado || navigator.connection?.saveData)return;
    void import('../SalonOrbital').catch(()=>{});
    void import('../salon-3d').catch(()=>{});
  },[tramo,parado]);

  function efectos() {
    if (ocupado) return;
    try {
      sonido.current ??= cabinSound();
      if (!sonido.current) return fallar(true);
      activar(!fx);
    } catch { fallar(true); }
  }
  return <section className="sb-ascenso" aria-label="Embarque orbital" data-ruta={ruta} data-estado={estado} data-tramo={tramo+1} data-pausa={parado}>
    <img className="sb-puerto" src={puerto} alt="" fetchPriority="high" />
    <header>
      <a href="#radio" aria-label="Volver a Orbital Radio"><ArrowLeft/>Radio</a>
      <span><MapPin/>{ruta ? 'Destino · ' + destino : 'Valparaíso · CL'}</span>
      <a href="#salon-orbital">Salón 3D<ArrowRight/></a>
    </header>
    {!ruta ? <div className="sb-terminal">
      <small>Terminal del Pacífico</small>
      <h1 ref={entrada} tabIndex={-1}>Elige tu cápsula</h1>
      <div className="sb-capsulas">{cabinas.map(([id, color, nombre, Icono],i) =>
        <button key={id} data-color={id} onClick={() => directo ? alLlegar(destinos[id]) : elegir(id)}>
          <span className="sb-ampolla" aria-hidden="true">0{i+1}</span>
          <span><small><Icono/>{color} · {flightSeconds[id]} s</small><strong>{nombre}</strong></span>
          <ArrowRight/>
        </button>)}</div>
      <label><input type="checkbox" checked={directo} onChange={e=>omitir(e.target.checked)}/>Entrar sin animación</label>
    </div> : <>
      <canvas key={intento} ref={lienzo} aria-hidden="true"/>
      <div className="sb-halo" ref={halo}/>
      <div className="sb-panel-vuelo">
        <div className="sb-telemetria"><small>0{tramo+1} / 05 · {etapas[tramo][0]}</small><span ref={cota}/></div>
        <h1 aria-live="polite">{estado === 'fallo' ? 'Vuelo 3D interrumpido' : estado === 'demora' ? 'El vuelo aún está cargando…' : estado === 'listo' ? etapas[tramo][1] : 'Preparando el vuelo…'}</h1>
        <div className="sb-traza"><i ref={barra}/></div>
        <div className="sb-mandos-vuelo">
          {(estado === 'fallo' || estado === 'demora') && <button onClick={() => {
            indicar('cargando');
            activar(false);
            reintentar(n => n + 1);
          }}>Reintentar vuelo</button>}
          {estado === 'listo' && <>
            <button onClick={()=>pausar(!pausado)} aria-label={pausado?'Reanudar vuelo':'Pausar vuelo'}>{pausado?<Play/>:<Pause/>}{pausado?'Reanudar':'Pausa'}</button>
            {!ocupado && !sinEfectos && <button onClick={efectos} aria-label="Sonido de vuelo" title="Sonido de vuelo" aria-pressed={fx}>{fx?<Volume2/>:<VolumeX/>}</button>}
          </>}
          <button ref={salto} onClick={()=>alLlegar(destinos[ruta])}>{estado === 'fallo' ? 'Ir a '+destino : 'Saltar viaje'}<ChevronsRight/></button>
        </div>
      </div>
    </>}
  </section>;
}
