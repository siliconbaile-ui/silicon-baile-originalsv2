import { coleccionDj } from './banco-dj.js';

export function tipoOriginal(nombre, mime) {
  if (mime?.startsWith('video/')) return 'video';
  if (/referencia|piloto|candidate|candidata|preview|silencio|SB001_|ALFI_\d|LYA_\d|inversi[oó]n|inversion/i.test(nombre)) return 'referencia';
  if (/podcast|p[oó]dcast|entre[_ ]dos|between[_ ]two/i.test(nombre)) return 'podcast';
  if (/urban.reverie|suene.bajito|voice.of.the.future|voz.del.futuro|silicon.?baile|deep.ear|astroturista|fuera.del.aire|mensajes.breves|club.imperial|archivo.no.se.acuerda|audio.composition/i.test(nombre)) return 'musica';
  return 'referencia';
}

export async function recorrerOriginales(pagina) {
  const items = new Map(); const cursores = new Set(); let cursor;
  for (let n = 0; n < 100; n++) {
    const r = await pagina(cursor);
    for (const a of r.assets || []) if (/^(audio|video)\//.test(a.mime_type)) items.set(a.asset_id, {
      id: a.asset_id, nombre: a.name, mime: a.mime_type, creado: a.created_at_unix,
      url: a.content_url, tipo: tipoOriginal(a.name || '', a.mime_type),
    });
    if (!r.has_more && !r.next_cursor) return { items: [...items.values()] };
    if (!r.next_cursor || cursores.has(r.next_cursor)) throw Error('ElevenLabs no entregó un cursor nuevo. Inventario incompleto.');
    cursores.add(r.next_cursor); cursor = r.next_cursor;
  }
  throw Error('Inventario demasiado extenso; no se ha completado.');
}

export async function importarOriginal({ asset, tabla, descargar, subir, actor }) {
  const [porOrigen] = await tabla.filter({ eleven_asset_ids: { $in: [asset.id] } }, '-created_date', 1);
  if (porOrigen) return { id: porOrigen.id, titulo: porOrigen.titulo, duplicado: true };
  if (!asset.url) throw Error('El proveedor no ofrece el archivo original para descargar.');
  const res = await descargar(asset.url);
  if (!res.ok) throw Error(`Descarga HTTP ${res.status}.`);
  const mime = (res.headers.get('content-type') || asset.mime).split(';')[0];
  if (mime !== 'application/octet-stream' && mime.split('/')[0] !== asset.mime.split('/')[0]) throw Error('El proveedor devolvió un tipo de archivo distinto.');
  const buffer = await res.arrayBuffer();
  if (!buffer.byteLength) throw Error('El original está vacío.');
  const sha256 = [...new Uint8Array(await crypto.subtle.digest('SHA-256', buffer))].map(b => b.toString(16).padStart(2, '0')).join('');
  const [igual] = await tabla.filter({ sha256 }, '-created_date', 1);
  if (igual) {
    const patch = { eleven_asset_ids: [...new Set([...(igual.eleven_asset_ids || []), asset.id])] };
    if (['musica', 'podcast'].includes(asset.tipo) && !igual.en_catalogo) patch.coleccion = coleccionDj;
    await tabla.update(igual.id, patch);
    return { id: igual.id, titulo: igual.titulo, duplicado: true };
  }
  const { file_uri } = await subir(new File([buffer], asset.nombre, { type: asset.mime }));
  if (!file_uri?.startsWith('mp/')) throw Error('Base44 no confirmó un archivo privado.');
  const record = await tabla.create({
    titulo: asset.nombre.replace(/\.[^.]+$/, '').replace(/_/g, ' ').slice(0, 120),
    nombre_original: asset.nombre, mime: asset.mime, tamano_bytes: buffer.byteLength, sha256, file_uri,
    eleven_asset_ids: [asset.id], tipo_original: asset.tipo,
    autoria: 'Alfi · ElevenLabs · original importado',
    descripcion: `Original ElevenLabs ${asset.id}; sin regenerar ni transcodificar.`,
    coleccion: ['musica', 'podcast'].includes(asset.tipo) ? coleccionDj : 'Alfi · Referencias privadas',
    derechos: 'sin_verificar', en_catalogo: false, importado_por: actor,
    evidencia_derechos: 'Importación privada solicitada por Diego. La licencia no se infiere del plan actual.',
  });
  return { id: record.id, titulo: record.titulo, duplicado: false };
}

