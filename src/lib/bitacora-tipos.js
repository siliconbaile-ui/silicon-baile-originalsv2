export const TIPOS = [['decision', 'Decisión'], ['hito', 'Hito'], ['avance', 'Avance'], ['bloqueo', 'Bloqueo'], ['desbloqueo', 'Desbloqueo'], ['correccion', 'Corrección']];
export const TIPO_KEYS = TIPOS.map(([key]) => key);
export const TIPO_LABEL = Object.fromEntries(TIPOS);
export const TIPO_TONE = {
  decision: 'border-lilac/60 text-lilac', hito: 'border-mint/60 text-mint', avance: 'border-primary/50 text-primary',
  bloqueo: 'border-destructive/70 text-destructive', desbloqueo: 'border-amber/60 text-amber', correccion: 'border-chart-5/60 text-chart-5',
};
export const TIPO_DOT = { decision: 'bg-lilac', hito: 'bg-mint', avance: 'bg-primary', bloqueo: 'bg-destructive', desbloqueo: 'bg-amber', correccion: 'bg-chart-5' };
export const PROCEDENCIAS = [['instruccion_diego', 'Instrucción de Diego'], ['propuesta_agente', 'Propuesta de un agente'], ['implementacion_observada', 'Implementación observada'], ['prueba_realizada', 'Prueba realizada'], ['registro_automatico', 'Registro automático']];
export const PROCEDENCIAS_MANUALES = PROCEDENCIAS.filter(([key]) => key !== 'registro_automatico');
export const PROCEDENCIA_LABEL = Object.fromEntries(PROCEDENCIAS);