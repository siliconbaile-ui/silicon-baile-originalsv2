const bars = Array.from({ length: 103 }, (_, i) => {
  const x = i / 102;
  const peaks = .08 + .54 * Math.exp(-((x - .28) ** 2) / .007) + .21 * Math.exp(-((x - .6) ** 2) / .024) + .11 * Math.sin(x * 11) ** 2;
  const h = (2 + 47 * peaks * (.2 + Math.abs(Math.sin(i * 14.17) * Math.cos(i * 1.13)))) * (1 - .67 * x);
  return <line key={i} x1={2 + i * 3.5} x2={2 + i * 3.5} y1={30 - h} y2={30 + h} />;
});
export default function Waveform({ className = 'sb-wave' }) {
  return <svg viewBox="0 0 362 60" preserveAspectRatio="none" aria-hidden="true" focusable="false" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">{bars}</svg>;
}