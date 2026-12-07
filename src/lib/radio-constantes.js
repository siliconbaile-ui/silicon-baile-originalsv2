export const DIAS = [['lun', 'Lunes'], ['mar', 'Martes'], ['mie', 'Miércoles'], ['jue', 'Jueves'], ['vie', 'Viernes'], ['sab', 'Sábado'], ['dom', 'Domingo']];
export const DIA_KEYS = DIAS.map(([key]) => key);
export const DIA_CORTO = { lun: 'Lun', mar: 'Mar', mie: 'Mié', jue: 'Jue', vie: 'Vie', sab: 'Sáb', dom: 'Dom' };
export const TONOS = [['deep', 'Noche profunda'], ['morning', 'Mañana'], ['founders', 'Founders'], ['sessions', 'Sesiones'], ['business', 'Negocios'], ['club', 'Club'], ['night', 'Cierre nocturno']];
export const TONO_KEYS = TONOS.map(([key]) => key);
export const MODALIDADES = [['musical', 'Musical'], ['editorial', 'Editorial'], ['conversacion', 'Conversación'], ['en_vivo', 'En vivo']];
export const MODALIDAD_KEYS = MODALIDADES.map(([key]) => key);
export const MODALIDAD_LABEL = Object.fromEntries(MODALIDADES);
export const PROGRAMA_ESTADOS = [['borrador', 'Borrador'], ['publicado', 'Publicado'], ['suspendido', 'Suspendido']];
export const PROGRAMA_ESTADO_LABEL = Object.fromEntries(PROGRAMA_ESTADOS);
export const PROGRAMA_DOT = { borrador: 'bg-muted-foreground text-muted-foreground', publicado: 'bg-mint text-mint', suspendido: 'bg-destructive text-destructive' };
export const DERECHOS = [['sin_verificar', 'Sin verificar'], ['autorizado', 'Autorizado'], ['denegado', 'Denegado']];
export const DERECHO_LABEL = Object.fromEntries(DERECHOS);
export const DERECHO_DOT = { sin_verificar: 'bg-amber text-amber', autorizado: 'bg-mint text-mint', denegado: 'bg-destructive text-destructive' };
export const SENAL_ESTADO = { sin_configurar: 'Sin configurar', configurada: 'Configurada, sin verificar', verificada: 'Verificada', sin_respuesta: 'Sin respuesta' };
export const SENAL_DOT = { sin_configurar: 'bg-muted-foreground text-muted-foreground', configurada: 'bg-amber text-amber', verificada: 'bg-mint text-mint', sin_respuesta: 'bg-destructive text-destructive' };
export const EVENTO_TIPOS = [['contingencia', 'Contingencia'], ['emision', 'Emisión'], ['verificacion', 'Verificación'], ['prueba_reproduccion', 'Prueba de reproducción'], ['mantenimiento', 'Mantenimiento']];
export const EVENTO_LABEL = Object.fromEntries(EVENTO_TIPOS);
export const SEVERIDADES = [['info', 'Informativa'], ['aviso', 'Aviso'], ['critica', 'Crítica']];
export const SEVERIDAD_DOT = { info: 'bg-muted-foreground text-muted-foreground', aviso: 'bg-amber text-amber', critica: 'bg-destructive text-destructive' };
export const REPRODUCTOR = { idle: 'Sin audio', loading: 'Cargando', buffering: 'Cargando', playing: 'Reproduciendo', paused: 'En pausa', ended: 'Terminado', error: 'Error' };
export const MAX_AUDIO_BYTES = 50 * 1024 * 1024;

const SEMANA = 7 * 1440;
export const minutos = hhmm => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
// Week segments [start, end) in minutes from Monday 00:00 (America/Santiago). An end before the start crosses midnight.
export function segmentos(p) {
  const ini = minutos(p.hora_inicio);
  const fin = minutos(p.hora_fin);
  const largo = fin > ini ? fin - ini : 1440 - ini + fin;
  return (p.dias || []).flatMap(dia => {
    const s = DIA_KEYS.indexOf(dia) * 1440 + ini;
    return s + largo <= SEMANA ? [[s, s + largo]] : [[s, SEMANA], [0, s + largo - SEMANA]];
  });
}
export const seSuperponen = (a, b) => segmentos(a).some(([s1, e1]) => segmentos(b).some(([s2, e2]) => s1 < e2 && s2 < e1));
export function ahoraChile(date = new Date()) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Santiago', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(date).map(p => [p.type, p.value]));
  const dia = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(parts.weekday);
  return { dia: DIA_KEYS[dia], minuto: dia * 1440 + Number(parts.hour) * 60 + Number(parts.minute) };
}
export const programaEn = (programas, minuto) => programas.find(p => segmentos(p).some(([s, e]) => minuto >= s && minuto < e)) ?? null;
export function siguientePrograma(programas, minuto) {
  let mejor = null;
  let espera = Infinity;
  for (const p of programas) for (const [s] of segmentos(p)) { const d = (s - minuto + SEMANA) % SEMANA; if (d > 0 && d < espera) { espera = d; mejor = p; } }
  return mejor;
}
export const duracion = s => {
  if (s == null || !Number.isFinite(s) || s < 0) return '--:--';
  const t = Math.floor(s); const h = Math.floor(t / 3600); const m = Math.floor((t % 3600) / 60); const r = String(t % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
};
export const megas = bytes => `${(bytes / 1048576).toFixed(1)} MB`;
export const diasTexto = dias => (dias?.length === 7 ? 'Todos los días' : (dias || []).map(d => DIA_CORTO[d]).join(', '));
export const fichaPrograma = p => ({
  kind: 'programa', programa: p, title: p.nombre, description: p.descripcion || 'Programa de Orbital Radio.',
  items: [`${diasTexto(p.dias)} · ${p.hora_inicio}–${p.hora_fin} (hora de Chile)`, `Modalidad: ${MODALIDAD_LABEL[p.modalidad] ?? 'sin indicar'}${p.conduccion ? ` · Conduce ${p.conduccion}` : ''}`, 'Bloque de la emisión continua: sus pistas autorizadas suenan en ese horario.'],
});