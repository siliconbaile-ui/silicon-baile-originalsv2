import { DIA_KEYS } from './radio-constantes.js';

export const ZONA_ORBITAL = 'America/Santiago';
const DIA = 86_400_000;
const MINUTO = 60_000;
const reloj = new Intl.DateTimeFormat('en-GB', {
  timeZone: ZONA_ORBITAL, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
});
const horaValida = /^([01]\d|2[0-3]):[0-5]\d$/;

function relojCivil(utc) {
  const p = Object.fromEntries(reloj.formatToParts(utc).map(part => [part.type, Number(part.value)]));
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute);
}

function resolverLimite(civil, offsets) {
  const candidatos = offsets.map(offset => civil - offset).sort((a, b) => a - b);
  const exacto = candidatos.find(utc => relojCivil(utc) === civil);
  if (exacto !== undefined) return exacto;
  // Los minutos inexistentes terminan en el primer minuto representable del día.
  // El mismo límite se usa al cerrar y abrir bloques consecutivos.
  for (let t = candidatos[0]; t <= candidatos.at(-1); t += MINUTO) {
    if (relojCivil(t) >= civil) return t;
  }
  return candidatos.at(-1);
}

export function construirParrilla(programas, ahora = new Date(), dias = 7) {
  const fecha = new Date(relojCivil(ahora));
  const hoy = Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), fecha.getUTCDate());
  const slots = [];
  for (let d = -1; d < dias; d += 1) {
    const civil = hoy + d * DIA;
    const dia = DIA_KEYS[(new Date(civil).getUTCDay() + 6) % 7];
    const offsets = [...new Set([-DIA, 0, DIA, 2 * DIA].map(delta => relojCivil(civil + delta) - civil - delta))];
    for (const p of programas) {
      if (!p.dias?.includes(dia) || !horaValida.test(p.hora_inicio)
        || !(horaValida.test(p.hora_fin) || p.hora_fin === '24:00') || p.hora_inicio === p.hora_fin) continue;
      const [ih, im] = p.hora_inicio.split(':').map(Number);
      const [fh, fm] = p.hora_fin.split(':').map(Number);
      const ini = (ih * 60 + im) * MINUTO;
      const fin = (fh * 60 + fm) * MINUTO;
      const start = resolverLimite(civil + ini, offsets);
      const end = resolverLimite(civil + fin + (fin < ini ? DIA : 0), offsets);
      if (end <= start || (d < 0 && end <= resolverLimite(hoy, offsets))) continue;
      slots.push({ slotId: p.id + '-' + start, programId: p.id, title: p.nombre,
        startsAt: new Date(start).toISOString(), endsAt: new Date(end).toISOString() });
    }
  }
  slots.sort((a, b) => a.startsAt.localeCompare(b.startsAt) || a.programId.localeCompare(b.programId));
  const sinCruces = [];
  for (const slot of slots) {
    if (!sinCruces.length || sinCruces.at(-1).endsAt <= slot.startsAt) sinCruces.push(slot);
  }
  return sinCruces;
}
