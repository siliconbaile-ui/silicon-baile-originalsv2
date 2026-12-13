import { useState } from 'react';
import { ArrowLeft, ArrowUpRight, BookOpen, ChevronLeft, ChevronRight, FilePenLine, MessageCircle, Orbit, Pause, Play, RotateCcw, Sparkles, Users } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/lib/AuthContext';
import { useAgentCall } from '@/lib/agent-call';
import { dos, etapaDe, etapas, parlamentos } from '@/lib/bitacora';
import Panorama from './Panorama';
import useTravesia from './useTravesia';
import Sala from './Sala';
import './nave.css';

const destinos = ['Lya', 'Alfi', 'Ambos', 'Equipo'];
const local = () => location.hostname === '127.0.0.1' && location.port === '8797';

export default function VistaOrbital() {
  const { user, isLoadingAuth } = useAuth();
  if (isLoadingAuth) return <p role="status">Preparando la ventana…</p>;
  const clave = 'sb:bitacora:01:' + (user?.id || 'visitante');
  return <Viaje key={clave} clave={clave} user={user} />;
}

function Viaje({ clave, user }) {
  const [panel, mostrar] = useState('');
  const [destino, elegir] = useState('Ambos');
  const llamada = useAgentCall();
  const qa = local();
  const viaje = useTravesia(clave, panel, qa);
  const { indice, turno, activo, pausa, reducido, completo, porcentaje, ir, error } = viaje;
  const actual = etapas[indice];
  const frase = parlamentos[turno];
  const iniciar = () => viaje.disponible ? viaje.escuchar() : mostrar('guion');
  const conversar = nombre => { viaje.parar(); elegir(nombre); mostrar('sala'); };
  const titulo = panel === 'guion' ? 'Guion y fuentes' : panel === 'notas' ? 'Borrador editorial' : 'Intercomunicador';
  const texto = activo ? 'Pausar' : completo ? 'Repetir' : porcentaje > 0 ? 'Reanudar' : viaje.disponible ? 'Escuchar' : 'Abrir guion';
  return <section className="nb" aria-label="Vista Orbital" data-escena={actual.id}>
    <div className="nb-window">
      <Panorama escena={actual.id} pausado={viaje.quieto} />
      <div className="nb-veil" />
      <header className="nb-head">
        <a href="#radio" aria-label="Volver a Orbital Radio"><ArrowLeft /> <span>Orbital Radio</span></a>
        <div className="nb-space"><Orbit /> Vista Orbital</div>
        {!reducido && <button onClick={viaje.paseo} disabled={llamada.activa}
          aria-label={pausa ? 'Reanudar vistas' : 'Pausar vistas'}>
          {pausa ? <Play /> : <Pause />}<span>{pausa ? 'Reanudar vistas' : 'Pausar vistas'}</span>
        </button>}
        {reducido && <span className="nb-static">Vista fija</span>}
        <button onClick={() => mostrar('guion')} aria-label="Guion y fuentes"><BookOpen /><span>Guion</span></button>
        <button aria-label="Borrador editorial" onClick={() => mostrar('notas')}><FilePenLine /></button>
      </header>

      <div className="nb-scene">
        <div className="nb-kicker"><i /> Bitácora 01 <span>/</span> {actual.nombre}</div>
        <h1>{actual.titulo}</h1>
        <p className="nb-by">Silicon Baile Originals <span>·</span> B2Bytes</p>
      </div>

      <div className="nb-console">
        <div className="nb-caption" data-voz={frase.papel}>
          <div className="nb-actor"><span>{frase.papel}</span><div className="nb-bars" data-play={activo}>{[8,15,11,19,12,8].map((h,i) =>
            <i key={i} style={{ height: h, animationDelay: i * -.13 + 's' }} />)}</div>
            <small>{dos(turno + 1)} / 11</small></div>
          <p lang="es-CL">{frase.texto}</p>
        </div>
        <div className="nb-row">
          <button className="nb-play" onClick={iniciar} disabled={llamada.activa}>
            {activo ? <Pause /> : completo ? <RotateCcw /> : viaje.disponible ? <Play /> : <BookOpen />} {texto}
          </button>
          <button aria-label="Turno anterior" onClick={() => ir(turno - 1)} disabled={turno === 0}><ChevronLeft /></button>
          <button aria-label="Turno siguiente" onClick={() => ir(turno + 1)} disabled={turno === 10}><ChevronRight /></button>
          <span className="nb-mode">{llamada.activa ? 'Llamada activa' : viaje.cargados ? 'MP3 locales' : qa ? 'Voces de prueba' : 'Solo lectura'}</span>
          <div className="nb-talk">
            {destinos.map((d,i) => <button key={d} onClick={() => conversar(d)} aria-label={i === 3 ? 'Pedir hablar con una persona' : 'Conversar con ' + d}>
              {i === 2 ? <MessageCircle /> : i === 3 ? <Users /> : <b>{d[0]}</b>}<span>{d}</span>
            </button>)}
          </div>
        </div>
        {error && !panel && <p className="nb-error" role="alert">{error}</p>}
      </div>
    </div>
    <nav className="nb-route" aria-label="Escenas del piloto">
      {etapas.map((e,i) => <button key={e.id} aria-current={i === indice ? 'step' : undefined}
        onClick={() => ir(e.entrada)}>
        <small>{dos(i+1)}</small><strong>{e.nombre}</strong>
        <i style={{ width: (i < indice ? 100 : i === indice ? 100 * (turno - e.entrada + porcentaje) / ((etapas[i+1]?.entrada || 11) - e.entrada) : 0) + '%' }} />
      </button>)}
    </nav>

    <Dialog open={!!panel} onOpenChange={v => { if (!v) mostrar(''); }}>
      <DialogContent className="nb-dialog">
        <DialogTitle>{titulo}</DialogTitle>
        <DialogDescription>Bitácora 01 · La Tierra por la ventana</DialogDescription>
        <div className="nb-scroll">
          {panel === 'guion' && <Guion viaje={viaje} cerrar={() => mostrar('')} />}
          {!!panel && panel !== 'guion' && <Sala {...{ clave, panel, mostrar, destino, elegir, destinos, actual, user, qa, llamada }} />}
        </div>
      </DialogContent>
    </Dialog>
  </section>;
}

function Guion({ viaje, cerrar }) {
  return <>
    <p>Relato de ficción con Lya, agente de a bordo, y Alfi, DJ Astroturista. Las ilustraciones son recreaciones. Las pistas son indicaciones para edición y no suenan en la maqueta.</p>
    <p className="nb-info">Astra 6.3 Ultra · Nombre indicado en el encargo editorial.</p>
    <label className="nb-files">Audios de prueba · 01.mp3 a 11.mp3
      <input type="file" multiple accept=".mp3" onChange={e => { viaje.abrir(Array.from(e.target.files)); e.target.value = ''; }} />
      <small>{viaje.cargados ? 'Once audios en esta ventana.' : 'Solo se abren en este dispositivo.'}</small>
    </label>
    {viaje.error && <p role="alert">{viaje.error}</p>}
    {etapas.map((e,i) => <article key={e.id}>
      <h3>{dos(i+1)} · {e.nombre}</h3>
      <p className="nb-info"><Sparkles />{e.pista}</p>
      {parlamentos.map((f,n) => etapaDe(n) === i && <button key={n} className="nb-line"
        aria-current={n === viaje.turno ? 'true' : undefined} onClick={() => { viaje.ir(n); cerrar(); }}>
        <strong>{f.papel}</strong> {f.texto}
      </button>)}
      <p>{e.nota}</p>
      {e.fuentes.map(f => <a key={f.url} href={f.url} target="_blank" rel="noreferrer">{f.titulo} <ArrowUpRight /></a>)}
    </article>)}
  </>;
}
