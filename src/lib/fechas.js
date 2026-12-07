const asDate = value => new Date(/(Z|[+-]\d\d:?\d\d)$/.test(value) ? value : `${value}Z`);
const TZ = 'America/Santiago';

export const fechaCorta = value => new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'short', timeZone: TZ }).format(asDate(value));
export const horaSantiago = value => new Intl.DateTimeFormat('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: TZ }).format(asDate(value));
export const diaLargo = fecha => new Intl.DateTimeFormat('es-CL', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${fecha}T12:00:00Z`));
export const diaSantiago = (date = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);