const ID = /^[A-Za-z0-9_-]{6,64}$/;
const NO_CACHE = { 'cache-control': 'private, no-store' };

function errorPublico(status) {
  const retryable = status === 503 || status === 429;
  return Response.json({
    code: status === 429 ? 'RATE_LIMITED' : retryable ? 'UNAVAILABLE' : 'NOT_FOUND',
    message: retryable ? 'Reintenta en unos momentos.' : 'No disponible.',
    correlationId: crypto.randomUUID(),
    retryable,
  }, { status, headers: NO_CACHE });
}

export function estadoOrbital() {
  // P2 must supply a certified station clock and independent evidence before enabling a stream.
  return { stationId: 'orbital', state: 'off_air', mode: 'none', programId: null,
    assetVersionId: null, sessionId: null, observedAt: null, programStartAt: null,
    mediaPositionMs: null, publicStreamUrl: null, reason: 'uncertified' };
}
export function respuestaEstado(stationId) {
  return stationId === 'orbital' ? Response.json(estadoOrbital(), { headers: NO_CACHE }) : errorPublico(404);
}

async function porId(tabla, id) {
  if (!ID.test(id)) return null;
  try { return await tabla.get(id); }
  catch (e) { if (e.status === 404) return null; throw e; }
}

export async function archivoParaRevision(e, usuario, id) {
  if (!usuario?.id) return null;
  const archivo = await porId(e.ArchivoAudio, id);
  if (archivo?.derechos !== 'autorizado') return null;
  if (usuario.role === 'admin') return archivo;
  const [propio] = await e.CapituloPodcast.filter({ owner_id: usuario.id, archivo_id: id }, '-updated_date', 1);
  return propio ? archivo : null;
}

const versionDe = (cap, a) => String(cap.version) + '-' + a.sha256;

export function tieneFichaPublica(cap, a) {
  return cap?.estado === 'publicado' && a?.derechos === 'autorizado' && a.mime === 'audio/mpeg'
    && Number.isSafeInteger(a.tamano_bytes) && a.tamano_bytes > 0 && Number.isFinite(a.duracion_seg)
    && Math.round(a.duracion_seg * 1000) > 0 && /^[a-f0-9]{64}$/.test(a.sha256)
    && Number.isSafeInteger(cap.version) && cap.version > 0 && Number.isFinite(Date.parse(cap.publicado_en));
}

// Scan a bounded number of batches. Advance past ineligible rows even when the public page is short.
export async function paginaEpisodios(e, { cursor = null, limit = 25 } = {}) {
  const items = [];
  for (let batch = 0; batch < 5; batch += 1) {
    const filtro = { estado: 'publicado', ...(cursor && { id: { $lt: cursor } }) };
    const caps = await e.CapituloPodcast.filter(filtro, '-id', 101, 0,
      ['id', 'titulo', 'estado', 'archivo_id', 'version', 'publicado_en']);
    const lote = caps.slice(0, 100);
    const ids = [...new Set(lote.map(c => c.archivo_id).filter(Boolean))];
    const archivos = ids.length
      ? await e.ArchivoAudio.filter({ id: { $in: ids }, derechos: 'autorizado' }, null, ids.length, 0,
        ['id', 'derechos', 'mime', 'tamano_bytes', 'duracion_seg', 'sha256'])
      : [];
    const porId = new Map(archivos.map(a => [a.id, a]));
    for (const [index, cap] of lote.entries()) {
      if (!tieneFichaPublica(cap, porId.get(cap.archivo_id))) continue;
      items.push({ id: cap.id, title: cap.titulo, slug: cap.id });
      if (items.length === limit) {
        return { items, nextCursor: index + 1 < caps.length ? cap.id : null };
      }
    }
    if (caps.length <= 100) return { items, nextCursor: null };
    cursor = lote.at(-1).id;
  }
  return { items, nextCursor: cursor };
}

export async function respuestaListaEpisodios(e, params) {
  const cursor = params.get('cursor');
  const limit = params.get('limit') ?? '25';
  if ((cursor !== null && !ID.test(cursor)) || !/^(?:[1-9][0-9]?|100)$/.test(limit)) return errorPublico(404);
  try {
    return Response.json(await paginaEpisodios(e, { cursor, limit: Number(limit) }), { headers: NO_CACHE });
  } catch (e) { return errorPublico(e.status === 429 ? 429 : 503); }
}

export async function respuestaEpisodio(e, slug, origen) {
  try {
    const cap = await porId(e.CapituloPodcast, slug);
    if (cap?.estado !== 'publicado') return errorPublico(404);
    const a = await porId(e.ArchivoAudio, cap.archivo_id);
    if (!tieneFichaPublica(cap, a)) return errorPublico(404);
    const url = new URL('/api/audio/' + a.id, origen);
    url.searchParams.set('episodio', cap.id);
    url.searchParams.set('version', versionDe(cap, a));
    return Response.json({
      slug: cap.id, versionId: versionDe(cap, a), title: cap.titulo,
      summary: a.en_catalogo === true ? a.descripcion || '' : '', language: a.transcripcion_idioma || 'und',
      durationMs: Math.round(a.duracion_seg * 1000), publishedAt: new Date(cap.publicado_en).toISOString(),
      enclosureUrl: url.href, mime: a.mime, byteSize: a.tamano_bytes,
    }, { headers: NO_CACHE });
  } catch { return errorPublico(503); }
}

async function visible(e, archivo, url) {
  if (url.searchParams.has('episodio') || url.searchParams.has('version')) {
    const cap = await porId(e.CapituloPodcast, url.searchParams.get('episodio') || '');
    return cap?.estado === 'publicado' && cap.archivo_id === archivo.id && versionDe(cap, archivo) === url.searchParams.get('version');
  }
  if (archivo.en_catalogo === true) return true;
  const [cap] = await e.CapituloPodcast.filter({ estado: 'publicado', archivo_id: archivo.id }, '-publicado_en', 1);
  return Boolean(cap);
}

const MEDIA_HEADERS = ['content-type', 'content-length', 'content-range', 'accept-ranges', 'etag', 'last-modified'];

export async function servirAudioPublico(sr, id, request, cargar = fetch) {
  try {
    const archivo = await porId(sr.entities.ArchivoAudio, id);
    if (archivo?.derechos !== 'autorizado' || !await visible(sr.entities, archivo, new URL(request.url))) return errorPublico(404);
    const { signed_url } = await sr.integrations.Core.CreateFileSignedUrl({ file_uri: archivo.file_uri, expires_in: 120 });
    const range = request.headers.get('range');
    const origen = await cargar(signed_url, { headers: range ? { range } : {}, signal: request.signal });
    if (origen.status === 416) {
      const headers = new Headers(NO_CACHE);
      const contentRange = origen.headers.get('content-range');
      if (contentRange) headers.set('content-range', contentRange);
      return new Response(null, { status: 416, headers });
    }
    if (!origen.ok) return errorPublico(503);
    const headers = new Headers({ ...NO_CACHE, 'x-content-type-options': 'nosniff', 'accept-ranges': 'bytes' });
    for (const nombre of MEDIA_HEADERS) {
      const valor = origen.headers.get(nombre);
      if (valor) headers.set(nombre, valor);
    }
    if (!headers.get('content-type')?.startsWith('audio/')) headers.set('content-type', archivo.mime || 'audio/mpeg');
    return new Response(origen.body, { status: origen.status, headers });
  } catch { return errorPublico(503); }
}
