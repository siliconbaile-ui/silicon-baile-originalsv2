import { diaSantiago } from '@/lib/fechas';
import { ESTADO_LABEL } from '@/lib/control-estados';

const HITOS = ['verificado', 'Verificado en integración', 'Aprobado', 'Publicado'];
const BLOQUEADO = ['bloqueado', 'Bloqueado'];

// Turns one status change of an inventory component or a capability into a dated log entry.
export async function registrarCambioEstado(sr, { entity_name, entity_id, estado_anterior, estado_nuevo, campos = [] }) {
  const record = await sr.entities[entity_name].get(entity_id);
  const componente = entity_name === 'ComponenteSilicon';
  const label = value => (componente ? ESTADO_LABEL[value] : value) || 'sin estado';
  const tipo = BLOQUEADO.includes(estado_nuevo) ? 'bloqueo' : BLOQUEADO.includes(estado_anterior) ? 'desbloqueo' : HITOS.includes(estado_nuevo) ? 'hito' : 'avance';
  const detalle = [
    `Estado: **${label(estado_anterior)} → ${label(estado_nuevo)}**.`,
    tipo === 'bloqueo' && record.bloqueo ? `Motivo del bloqueo: ${record.bloqueo}` : '',
    campos.includes('evidencia') && record.evidencia ? `Evidencia: ${record.evidencia}` : '',
  ].filter(Boolean).join('\n\n');
  return sr.entities.BitacoraEntrada.create({
    fecha: diaSantiago(), momento: new Date().toISOString(), tipo, procedencia: 'registro_automatico', origen: 'automatico',
    proyecto: 'siliconbaile-originals', titulo: componente ? record.nombre : `${record.modulo} · ${record.requisito}`, detalle,
    referencia: record.codigo, entidad: entity_name, estado_anterior: estado_anterior ?? '', estado_nuevo,
    siguiente_accion: componente ? record.condicion || '' : record.criterio || '',
  });
}