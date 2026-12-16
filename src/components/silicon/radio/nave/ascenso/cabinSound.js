// Adaptado del vuelo de B2Bytes Originals · 4a93553, con autorización del proyecto.
// Entirely local and explicitly opt-in. No microphone or network access.
export function cabinSound() {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return null;
  const context = new Audio();
  const mix = context.createGain(),
    lowpass = context.createBiquadFilter();
  mix.gain.value = 0;
  lowpass.type = 'lowpass';
  lowpass.frequency.value = 220;
  lowpass.connect(mix);
  mix.connect(context.destination);
  const engines = [55, 82.407, 110.3, 164.814, 220, 329.63].map((hz, i) => {
    const osc = context.createOscillator(),
      level = context.createGain();
    osc.type = i < 2 ? 'triangle' : 'sine';
    osc.frequency.value = hz;
    level.gain.value = [0.27, 0.17, 0.13, 0.08, 0.045, 0.025][i];
    osc.connect(level);
    level.connect(lowpass);
    osc.start();
    return osc;
  });
  let last = -1;
  function update(t, leg) {
    if (context.state === 'closed') return;
    const now = context.currentTime;
    const swell = Math.sin(Math.PI * t) ** 2;
    mix.gain.setTargetAtTime(0.23 * Math.min(1, (1 - t) * 12), now, 0.09);
    lowpass.frequency.setTargetAtTime(280 + 640 * swell, now, 0.25);
    engines.forEach((osc, i) =>
      osc.detune.setTargetAtTime((i + 1) * (1.6 * Math.sin(t * 27 + i) + swell * 2.1), now, 0.13),
    );
    if (last !== leg) {
      last = leg;
      const tone = context.createOscillator(),
        chime = context.createGain();
      tone.frequency.value = [330, 440, 659, 494, 880][leg];
      chime.gain.setValueAtTime(0, now);
      chime.gain.linearRampToValueAtTime(0.095, now + 0.075);
      chime.gain.exponentialRampToValueAtTime(0.0001, now + 1.35);
      tone.connect(chime);
      chime.connect(mix);
      tone.start();
      tone.stop(now + 1.4);
    }
  }
  return {
    update,
    pause: () => context.suspend().catch(() => {}),
    resume: () => context.resume().catch(() => {}),
    close: () => context.close().catch(() => {}),
  };
}
