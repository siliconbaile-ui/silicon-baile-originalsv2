const API_VERSION = 'v2';
const PROBE_QUERY = "OPTIONAL MATCH (f:KnowledgeFact {estado: 'aprobado', visibilidad: 'publica', vigente: true}) RETURN 1 AS conectado, f IS NOT NULL AS hayHechos LIMIT 1";
const FACTS_QUERY = "MATCH (f:KnowledgeFact {estado: 'aprobado', visibilidad: 'publica', vigente: true}) WHERE f.texto IS NOT NULL AND trim(f.texto) <> '' AND f.fuente IS NOT NULL AND trim(f.fuente) <> '' RETURN f.texto AS texto, f.fuente AS fuente ORDER BY f.actualizado_en DESC LIMIT $limite";

function queryUrl(uri, database) {
  const match = /^neo4j\+s?:\/\/([a-z0-9.-]+)(?::\d+)?\/?$/i.exec((uri || '').trim());
  const host = match?.[1];
  if (!host || !host.endsWith('.databases.neo4j.io')) return null;
  if (!/^[a-z0-9_-]{1,64}$/i.test(database || '')) return null;
  return `https://${host}/db/${encodeURIComponent(database)}/query/${API_VERSION}`;
}

async function queryAura(credentials, statement, parameters = {}, timeoutMs = 8000, maxExecutionTime = 5) {
  const { uri, database, username, password } = credentials || {};
  if (![uri, database, username, password].every(value => typeof value === 'string' && value.trim())) return null;
  const url = queryUrl(uri, database);
  if (!url) return null;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        authorization: `Basic ${btoa(`${username}:${password}`)}`,
        accept: 'application/json',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ statement, parameters, maxExecutionTime, txMetadata: { appName: 'SiliconBaile' } }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const payload = await response.json().catch(() => null);
    if (response.status !== 202 || payload?.queryType !== 'r' || payload?.errors?.length) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function probarConexionAura(credentials) {
  const payload = await queryAura(credentials, PROBE_QUERY);
  const fields = payload?.data?.fields || [];
  const row = payload?.data?.values?.[0] || [];
  const conectado = fields.includes('conectado') && row[fields.indexOf('conectado')] === 1;
  const valorHechos = row[fields.indexOf('hayHechos')];
  return {
    conectada: conectado,
    hayHechos: conectado && typeof valorHechos === 'boolean' ? valorHechos : null,
  };
}

// Lya receives only curated public facts. The graph itself is never written here.
export async function leerHechosPublicosAura(credentials) {
  const payload = await queryAura(credentials, FACTS_QUERY, { limite: 6 }, 2500, 2);
  const fields = payload?.data?.fields || [];
  const rows = payload?.data?.values;
  if (!Array.isArray(rows)) return [];
  const textoIndex = fields.indexOf('texto');
  const fuenteIndex = fields.indexOf('fuente');
  if (textoIndex < 0 || fuenteIndex < 0) return [];
  return rows.map(row => ({
    texto: typeof row[textoIndex] === 'string' ? row[textoIndex].replace(/\s+/g, ' ').trim().slice(0, 500) : '',
    fuente: typeof row[fuenteIndex] === 'string' ? row[fuenteIndex].replace(/\s+/g, ' ').trim().slice(0, 120) : '',
  })).filter(fact => fact.texto && fact.fuente).slice(0, 6);
}
