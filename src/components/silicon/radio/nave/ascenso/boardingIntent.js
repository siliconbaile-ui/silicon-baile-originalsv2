// Adaptado del vuelo de B2Bytes Originals · 4a93553, con autorización del proyecto.
export const flightSeconds = { red: 17, blue: 13 };
export const transferAt = 0.515;

// The route is presentation only. No session, company or case travels in the timeline.
export function itinerary(value) {
  const n = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0));
  const second = n >= transferAt;
  const segment = second ? (n - transferAt) / (1 - transferAt) : n / transferAt;
  const leg = n < 0.135 ? 0 : n < 0.393 ? 1 : n < 0.59 ? 2 : n < 0.866 ? 3 : 4;
  const fade = Math.max(0, 1 - Math.abs(n - transferAt) / 0.037);
  return { second, segment, leg, fade: fade * fade * (3 - 2 * fade) };
}

export const destinos = { red: 'recepcion', blue: 'cowork' };
export const etapas = [
  ['Valparaíso', 'Despegue desde el puerto'],
  ['Pacífico', 'Ascenso sobre el mar'],
  ['Estación de enlace', 'Cambio a la lanzadera'],
  ['Órbita', 'Rumbo a la nave madre'],
  ['Nave madre', 'Maniobra de atraque'],
];

// Solo cuenta el tiempo visible de vuelo. No saltar etapas tras una pestaña inactiva.
export function avance(ruta, progreso, deltaMs) {
  if (!Object.hasOwn(flightSeconds, ruta)) return null;
  const dt = Number.isFinite(deltaMs) ? Math.max(0, Math.min(deltaMs, 250)) : 0;
  return Math.min(1, progreso + dt / (flightSeconds[ruta] * 1000));
}
