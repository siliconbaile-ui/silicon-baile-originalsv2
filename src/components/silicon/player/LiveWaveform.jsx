import { useEffect, useRef } from 'react';
import { useAudio } from '@/lib/audio-engine';

const BARRAS = 32;

// Same drawing as the approved wave, but every bar reads the analyser of the audio that is actually playing.
export default function LiveWaveform({ className }) {
  const { analyser } = useAudio();
  const node = analyser();
  const lines = useRef([]);
  useEffect(() => {

    if (!node || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const datos = new Uint8Array(node.frequencyBinCount);
    const util = Math.floor(datos.length * 0.72);
    let frame;
    const dibujar = () => {
      node.getByteFrequencyData(datos);
      lines.current.forEach((line, i) => {
        if (!line) return;
        const bin = Math.min(util - 1, Math.floor((i / BARRAS) ** 1.6 * util));
        const h = 1.2 + (datos[bin] / 255) * 27 * (1 - (0.5 * i) / BARRAS);
        line.setAttribute('y1', String(30 - h));
        line.setAttribute('y2', String(30 + h));
      });
      frame = requestAnimationFrame(dibujar);
    };
    dibujar();
    return () => cancelAnimationFrame(frame);
  }, [node]);
  return <svg viewBox="0 0 362 60" preserveAspectRatio="none" aria-hidden="true" focusable="false" className={className} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
    {Array.from({ length: BARRAS }, (_, i) => <line key={i} ref={node => { lines.current[i] = node; }} x1={2 + i * 358/(BARRAS-1)} x2={2 + i * 358/(BARRAS-1)} y1={29} y2={31} />)}
  </svg>;
}
