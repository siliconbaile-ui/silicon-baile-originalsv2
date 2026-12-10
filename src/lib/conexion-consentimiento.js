export function contactoCompartido(conexion, uid) {
  if (conexion.estado !== 'aceptada') return '';
  if (uid === conexion.de_user_id) return conexion.para_email || '';
  if (uid === conexion.para_user_id) return conexion.de_email || '';
  return '';
}

export function cambioSolicitud(conexion, uid, decision) {
  if (!conexion) return null;
  const emisor = conexion.de_user_id === uid;
  const receptor = conexion.para_user_id === uid;
  if (decision === 'revocar' && conexion.estado === 'aceptada' && (emisor || receptor)) {
    return { condicion: 'aceptada', estado: 'retirada' };
  }
  if (conexion.estado !== 'pendiente') return null;
  if ((decision === 'retirada' && emisor) || (['aceptada', 'rechazada'].includes(decision) && receptor)) {
    return { condicion: 'pendiente', estado: decision };
  }
  return null;
}

export async function actualizarSolicitud(tabla, conexion, usuario, decision, cuando) {
  const cambio = cambioSolicitud(conexion, usuario.id, decision);
  if (!cambio) return null;
  const resultado = await tabla.updateMany({ id: conexion.id, estado: cambio.condicion }, { $set: {
    estado: cambio.estado,
    respondida_en: cuando,
    ...(decision === 'aceptada' ? { para_email: usuario.email } : { de_email: '', para_email: '' }),
  } });
  return resultado.updated === 1 ? { id: conexion.id, estado: cambio.estado } : null;
}
