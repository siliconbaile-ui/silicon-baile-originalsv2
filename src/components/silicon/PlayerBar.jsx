import { useEffect, useRef } from 'react';
import { Link } from '@tanstack/react-router';
import { Radio, RotateCcw, TvMinimal } from 'lucide-react';
import { useAudio } from '@/lib/audio-engine';
import VinylScene from '@/components/silicon/VinylScene';
import Timeline from '@/components/silicon/player/Timeline';
import Transport from '@/components/silicon/Transport';
import Volume from '@/components/silicon/Volume';
import ElevenLabsLogo from '@/components/silicon/elevenlabs/ElevenLabsLogo';

function Pulse({node, running}) {
  const ref=useRef(null);
  useEffect(()=>{
    const bars=ref.current.children;
    if(!node || !running || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const data=new Uint8Array(node.frequencyBinCount);
    let frame;
    function draw(){
      node.getByteFrequencyData(data);
      for(let i=0;i<5;i++){
        const start=(1<<i)*2;
        let peak=0;
        for(let k=start;k<2*start;k++) peak=Math.max(peak,data[k]||0);
        bars[i].style.transform='scaleY('+(.12+.88*peak/255)+')';
      }
      frame=requestAnimationFrame(draw);
    }
    draw();
    return ()=>cancelAnimationFrame(frame);
  },[node,running]);
  return <span ref={ref} aria-hidden="true" className="astra-meter"><i/><i/><i/><i/><i/></span>;
}

export default function PlayerBar({ openMix, room = false, station = false }) {
  const { current, status, error, reintentar, locucion, dj, analyser } = useAudio();
  const mezcla=station && dj && openMix;
  const siguiente=dj && (dj.lista[dj.indice+1] || (dj.bucle && dj.lista[0]));
  const estado=status==='ended'?'Fin de la lista':status==='paused'?'En pausa':status!=='playing'?'Cargando':dj?.cruce?'Fundido':dj?.protegeVoz?'Voz sin solapar':'Mezclando';
  const linea = status === 'error' ? error : locucion ? `Locución · ${locucion}` : current ? [current.titulo, current.autoria].filter(Boolean).join(' · ') : station?.catalogo?.length ? 'Listo para escuchar' : station ? 'Sin audio disponible' : 'Sin audio en reproducción';
  return <footer className="sb-player" data-seekable={station && !!current && current.kind !== 'senal'} aria-label="Reproductor de SiliconBaile Originals">
    <div className="sb-now">{mezcla ? <button type="button" className="astra-dock" aria-label="Abrir mi sesión DJ" title={siguiente?'Después · '+siguiente.titulo:'Abrir mi sesión DJ'} onClick={openMix}>
      <Pulse node={analyser()} running={status==='playing'}/><span><strong>{current.titulo}</strong><small>DJ Astroturista · {status==='error'?'Error de audio':estado}</small></span>
    </button> : <><VinylScene /><div className="min-w-0"><strong title={current?.titulo}>{current?.titulo || 'Silicon Baile Originals'}</strong>
      <small aria-live="polite" className={status === 'error' ? '!text-destructive' : ''}>{current && !locucion && status !== 'error' ? current.autoria || (current.kind==='senal'?'Orbital Radio':'A la carta') : linea}</small>
      {status === 'error' && <button type="button" className="sb-ctl-link inline-flex items-center gap-1" onClick={reintentar}><RotateCcw className="h-3 w-3" />Reintentar</button>}
    </div></>}{mezcla && status==='error' && <button onClick={reintentar} aria-label="Reintentar mezcla"><RotateCcw/></button>}</div>
    <div className="sb-player-middle"><Transport station={station} /><div className="sb-bar-wave content-center"><Timeline /></div></div>
    <div className="sb-player-tools">
      <Volume />
      <span className="sb-el-player"><span className="sb-el-plate" aria-hidden="true"><ElevenLabsLogo variant="symbol" /></span>
        <span><ElevenLabsLogo /><small>Voz y música</small></span>
      </span>
    </div>
    {room && <div className="sb-mode-links"><Link to="/orbital-radio" className="sb-primary sb-small-btn"><Radio />Orbital Radio</Link><Link to="/a-la-carta" className="sb-small-btn"><TvMinimal />A la carta</Link></div>}
  </footer>;
}
