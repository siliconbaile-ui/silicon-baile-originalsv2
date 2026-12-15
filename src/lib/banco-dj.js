export const coleccionDj='DJ Astroturista · Ensayo privado V6';

export function pistaEnsayo(a,rol,dev) {
  return Boolean(dev && rol==='admin' && a?.coleccion===coleccionDj &&
    a.en_catalogo===false && ['sin_verificar','autorizado'].includes(a.derechos) &&
    a.file_uri?.startsWith('mp/') && /^[a-f0-9]{64}$/.test(a.sha256));
}
