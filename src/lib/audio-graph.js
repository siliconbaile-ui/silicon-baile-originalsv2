// Routes the single <audio> element through an analyser (real waveform) and a gain node (volume, iOS included).
export function conectarAnalizador(audio, volumen) {
  const Ctx = typeof window === 'undefined' ? null : window.AudioContext || window.webkitAudioContext;
  if (!Ctx || !audio) return null;
  try {
    const ctx = new Ctx();
    const source = ctx.createMediaElementSource(audio);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.78;
    const gain = ctx.createGain();
    gain.gain.value = volumen;
    audio.volume = 1;
    source.connect(analyser);
    analyser.connect(gain);
    gain.connect(ctx.destination);
    return { ctx, analyser, gain };
  } catch {
    return null;
  }
}

export function segundosReproducidos(played) {
  let total = 0;
  for (let i = 0; i < played.length; i += 1) total += played.end(i) - played.start(i);
  return Math.round(total);
}
