export const CAPITULO_ESTADO = {
  brief: 'Brief recibido',
  en_produccion: 'En producción',
  en_revision: 'Esperando tu revisión',
  cambios_pedidos: 'Cambios pedidos',
  aprobado: 'Aprobado por el titular',
  publicado: 'Publicado',
};
export const estadoCapitulo = estado => CAPITULO_ESTADO[estado] || estado;