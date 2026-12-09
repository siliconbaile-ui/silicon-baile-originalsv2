const API_VERSION = 'v2';
const PROBE_QUERY = 'RETURN 1 AS conectado';

function queryUrl(uri, database) {
  const match = /^neo4j\+s?:\/\/([a-z0-9.-]+)(?::\d+)?\/?$/i.exec((uri || '').trim());
  const host = match?.[1];
  if (!host || !host.endsWith('.databases.neo4j.io')) return null;
  if (!/^[a-z0-9_-]{1,64}$/i.test(database || '')) return null;
  return `https://${host}/db/${encodeURIComponent(database)}/query/${API_VERSION}`;
}

export async function probarConexionAura({ uri, database, username, password }) {
  if (![uri, database, username, password].every(value => typeof value === 'string' && value.trim())) return false;
  const url = queryUrl(uri, database);
  if (!url) return false;

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        authorization: `Basic ${btoa(`${username}:${password}`)}`,
        accept: 'application/json',
        'content-type': 'application/json',
      },
      body: JSON.stringify({ statement: PROBE_QUERY, parameters: {}, maxExecutionTime: 5, txMetadata: { appName: 'SiliconBaile' } }),
      signal: AbortSignal.timeout(8000),
    });
    const payload = await response.json().catch(() => null);
    return response.status === 202 && payload?.queryType === 'r' && payload?.data?.fields?.[0] === 'conectado' && payload?.data?.values?.[0]?.[0] === 1;
  } catch {
    return false;
  }
}
