import { useCallback, useEffect, useRef, useState } from 'react';
import { useAudio } from '@/lib/audio-engine';
import { useAgentCall } from '@/lib/agent-call';
import { dos, etapaDe, etapas, leerPosicion, parlamentos } from '@/lib/bitacora';

// El reloj del capítulo es el del archivo que se escucha. Sólo el paseo silencioso usa un intervalo.
export default function useTravesia(clave, panel, local) {
  const radio = useAudio();
  const llamada = useAgentCall();
  const [turno, situar] = useState(() => {
    try { return leerPosicion(sessionStorage.getItem(clave)); } catch { return 0; }
  });
  const [activo, sonar] = useState(false);
  const [pausa, fijar] = useState(turno !== 0);
  const [completo, terminar] = useState(false);
  const [error, avisar] = useState('');
  const [porcentaje, avanzar] = useState(0);
  const [reducido, reducir] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  const medio = useRef(null);
  const fila = useRef(0);
  const espera = useRef(null);
  const originales = useRef([]);
  const [cargados, cargar] = useState(false);
  const indice = etapaDe(turno);
  const quieto = pausa || reducido || !!panel || llamada.activa;
  const parar = useCallback(() => {
    fila.current++;
    clearTimeout(espera.current);
    medio.current?.pause();
    sonar(false);
    fijar(true);
  }, []);

  useEffect(() => {
    const m = matchMedia('(prefers-reduced-motion: reduce)');
    const cambio = () => reducir(m.matches);
    m.addEventListener('change', cambio);
    return () => {
      m.removeEventListener('change', cambio);
      fila.current++;
      clearTimeout(espera.current);
      medio.current?.pause();
      originales.current.forEach(url => URL.revokeObjectURL(url));
    };
  }, []);

  useEffect(() => {
    try { sessionStorage.setItem(clave, String(turno)); } catch { /* La lectura sigue disponible sin almacenamiento. */ }
  }, [turno, clave]);

  useEffect(() => {
    const interrumpir = () => { if (document.hidden) parar(); };
    document.addEventListener('visibilitychange', interrumpir);
    return () => document.removeEventListener('visibilitychange', interrumpir);
  }, [parar]);

  useEffect(() => {
    if (llamada.activa || ['playing', 'loading', 'buffering'].includes(radio.status)) parar();
  }, [llamada.activa, radio.status, parar]);

  useEffect(() => {
    if (quieto || activo) return;
    const timer = setTimeout(() => {
      medio.current?.pause();
      medio.current = null;
      avanzar(0);
      terminar(false);
      situar(etapas[(indice + 1) % etapas.length].entrada);
    }, 25000);
    return () => clearTimeout(timer);
  }, [quieto, activo, indice]);

  function reproducir(n, continuar = false) {
    if (llamada.activa) return;
    if (radio.status === 'playing') radio.toggle();
    const id = ++fila.current;
    clearTimeout(espera.current);
    medio.current?.pause();
    avisar('');
    terminar(false);
    const url = originales.current[n] || (local && '/_maqueta/' + dos(n + 1) + '.mp3');
    if (!url) {
      avisar('Abre el guion para cargar los once audios de prueba.');
      return;
    }
    if (!continuar || !medio.current || medio.current.ended) {
      medio.current = new Audio(url);
      avanzar(0);
    }
    const audio = medio.current;
    const fallo = () => {
      if (fila.current !== id) return;
      parar();
      medio.current = null;
      avisar('El turno ' + dos(n + 1) + ' está sin audio. Puedes leerlo o reintentar.');
    };
    audio.ontimeupdate = () => {
      if (id === fila.current && audio.duration) avanzar(audio.currentTime / audio.duration);
    };
    audio.onerror = fallo;
    audio.onended = () => {
      if (id !== fila.current) return;
      if (n === parlamentos.length - 1) {
        parar();
        terminar(true);
        avanzar(1);
      } else {
        espera.current = setTimeout(() => {
          if (fila.current === id) reproducir(n + 1);
        }, parlamentos[n].pausa);
      }
    };
    situar(n);
    sonar(true);
    fijar(false);
    audio.play().catch(fallo);
  }

  function ir(n) {
    if (activo) return reproducir(n);
    parar();
    medio.current = null;
    terminar(false);
    avanzar(0);
    avisar('');
    situar(n);
  }

  function abrir(files) {
    if (!files.length) return;
    const lista = parlamentos.map((_, i) => files.find(f => f.name === dos(i + 1) + '.mp3'));
    if (lista.some(f => !f?.size || f.size > 16 * 1024 * 1024)) {
      avisar('Selecciona juntos los once MP3, 01.mp3 a 11.mp3, de hasta 16 MiB por archivo.');
      return;
    }
    parar();
    medio.current = null;
    originales.current.forEach(url => URL.revokeObjectURL(url));
    originales.current = lista.map(f => URL.createObjectURL(f));
    cargar(true);
    avisar('');
    terminar(false);
    avanzar(0);
  }

  return { turno, indice, activo, pausa, quieto, reducido, porcentaje, error, completo, parar, ir, abrir, cargados,
    disponible: local || cargados,
    escuchar: () => activo ? parar() : reproducir(completo ? 0 : turno, !completo),
    paseo: () => { if (activo || !pausa) parar(); else fijar(false); } };
}
