const ORIGIN = 'https://api.parallel.ai';
const MAX_RESULTADOS = 5;
const MAX_FRAGMENTO = 650;

function fuentePublica(valor) {
  try {
    const url = new URL(valor);
    const dominio = url.hostname;
    if (url.protocol !== 'https:' || url.username || url.password || url.port
      || !/^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]+$/i.test(dominio)
      || /\.(?:localhost|local|internal|invalid|example|test|onion)$/i.test(dominio)) return null;
    url.hash = '';
    return url;
  } catch { return null; }
}

const fragmento = (item, limite) => Array.isArray(item.excerpts)
  ? item.excerpts.filter(parte => typeof parte === 'string').join('\n').trim().slice(0, limite)
  : '';

async function pedirParallel(clave, recurso, datos, espera, fetcher) {
  const response = await fetcher(ORIGIN + '/v1/' + recurso, {
    method: 'POST',
    headers: { 'x-api-key': clave, 'content-type': 'application/json' },
    body: JSON.stringify(datos),
    redirect: 'manual',
    signal: AbortSignal.timeout(espera),
  });
  if (!response.ok) throw Object.assign(new Error('Parallel rechazó la consulta.'), { status: response.status });
  const { results } = await response.json();
  return Array.isArray(results) ? results : [];
}

export async function investigarParallelLya(consulta, clave, fetcher = (url, init) => fetch(url, init)) {
  if (!clave) return { ok: false, estado: 'sin_clave' };
  if (typeof clave !== 'string' || !/^[\x21-\x7e]+$/.test(clave.trim())) {
    return { ok: false, estado: 'clave_invalida' };
  }
  clave = clave.trim();
  const objective = `Encuentra fuentes públicas primarias y pasajes verificables sobre ${consulta}. Incluye organismos oficiales, documentos originales y referencias con fecha cuando estén disponibles.`;
  let resultados;
  try {
    resultados = await pedirParallel(clave, 'search', {
      objective,
      search_queries: [consulta],
      mode: 'fast',
      max_chars_total: 3600,
      advanced_settings: { max_results: MAX_RESULTADOS },
    }, 7800, fetcher);
  } catch (error) {
    const codigo = error.cause?.code;
    const red = ['ENOTFOUND', 'EAI_AGAIN', 'ETIMEDOUT', 'ECONNREFUSED', 'ECONNRESET', 'UND_ERR_CONNECT_TIMEOUT', 'CERT_HAS_EXPIRED'].includes(codigo)
      ? codigo
      : /blocked|not (?:allowed|permitted)|policy/i.test(error.message) ? 'salida_restringida' : 'sin_conexion';
    const estado = Number.isInteger(error.status) ? `HTTP ${error.status}`
      : error.name === 'TimeoutError' || error.name === 'AbortError' ? 'tiempo_agotado'
        : error instanceof SyntaxError ? 'respuesta_invalida' : red;
    return { ok: false, estado };
  }
  const fuentes = [];
  const vistas = new Set();
  for (const item of resultados.slice(0, MAX_RESULTADOS)) {
    if (!item || typeof item.title !== 'string' || !item.title.trim()) continue;
    const url = fuentePublica(item.url);
    if (!url || vistas.has(url.href)) continue;
    vistas.add(url.href);
    const fecha = typeof item.publish_date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(item.publish_date) ? item.publish_date : null;
    const extracto = fragmento(item, MAX_FRAGMENTO);
    fuentes.push({ titulo: item.title.trim().slice(0, 220), url: url.href, fuente: url.hostname,
      fecha, tipo: 'referencia', ...(extracto && { extracto }) });
  }
  if (!fuentes.length) return { ok: false, estado: 'sin_fuentes' };

  const candidatas = fuentes.filter(f => !new URL(f.url).search);
  const pdf = candidatas.find(f => /\.pdf$/i.test(new URL(f.url).pathname));
  const documental = /\b(?:pdf|documento|informe|manual|estudio|memoria|reglamento|fuente original)\b/i.test(consulta);
  const documento = documental ? pdf ?? candidatas[0] : null;
  if (documento) {
    const [extraido] = await pedirParallel(clave, 'extract', {
      urls: [documento.url],
      objective,
      advanced_settings: { excerpt_settings: { max_chars_per_result: 1600 } },
    }, 4600, fetcher).catch(() => []);
    const url = fuentePublica(extraido?.url);
    const extracto = url?.href === documento.url && fragmento(extraido, 1600);
    if (extracto) {
      documento.extracto = extracto;
      documento.tipo = 'documento';
    }
  }
  return {
    ok: true,
    proveedor: 'Parallel',
    fuentes,
    alcance: fuentes.some(f => f.tipo === 'documento')
      ? 'La búsqueda incluye un pasaje extraído de una fuente pública. Cita su enlace y distingue los demás fragmentos de búsqueda.'
      : 'La búsqueda devuelve fragmentos públicos. Cita el enlace y confirma en la fuente los datos que no figuren en el fragmento.',
  };
}
