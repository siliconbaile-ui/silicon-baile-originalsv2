const API_VERSION = 'v2';
const PROBE_QUERY = "OPTIONAL MATCH (f:KnowledgeFact {estado: 'aprobado', visibilidad: 'publica', vigente: true}) RETURN 1 AS conectado, f IS NOT NULL AS hayHechos LIMIT 1";
const FACTS_QUERY = "MATCH (f:KnowledgeFact {estado: 'aprobado', visibilidad: 'publica', vigente: true}) WHERE f.texto IS NOT NULL AND trim(f.texto) <> '' AND f.fuente IS NOT NULL AND trim(f.fuente) <> '' RETURN f.texto AS texto, f.fuente AS fuente ORDER BY f.actualizado_en DESC LIMIT $limite";
const RESEARCH_QUERY = "MATCH (f:KnowledgeFact {estado: 'aprobado', visibilidad: 'publica', vigente: true}) WHERE f.texto IS NOT NULL AND f.fuente STARTS WITH 'https://' WITH f, size([t IN $terminos WHERE toLower(f.texto) CONTAINS t]) AS afinidad WHERE afinidad > 0 RETURN f.texto AS texto, f.fuente AS fuente ORDER BY afinidad DESC, f.actualizado_en DESC LIMIT 6";

function queryUrl(uri, database) {
  const match = /^neo4j\+s?:\/\/([a-z0-9.-]+)(?::\d+)?\/?$/i.exec((uri || '').trim());
  const host = match?.[1];
  if (!host || !host.endsWith('.databases.neo4j.io')) return null;
  if (!/^[a-z0-9_-]{1,64}$/i.test(database || '')) return null;
  return `https://${host}/db/${encodeURIComponent(database)}/query/${API_VERSION}`;
}

async function queryAura(credentials, statement, parameters = {}, timeoutMs = 8000, maxExecutionTime = 5, allowedQueryTypes = ['r']) {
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
      body: JSON.stringify({ statement, parameters, maxExecutionTime, txMetadata: { appName: 'SiliconBaile' },
        ...(allowedQueryTypes.length === 1 && allowedQueryTypes[0] === 'r' ? { accessMode: 'Read' } : {}) }),
      signal: AbortSignal.timeout(timeoutMs),
    });
    const payload = await response.json().catch(() => null);
    if (response.status !== 202 || !allowedQueryTypes.includes(payload?.queryType) || payload?.errors?.length) return null;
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

// Public facts are curated; private-memory writes go through consent-gated handlers.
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

export async function leerReferenciasInvestigacionAura(credentials, tema) {
  const palabras = tema.toLowerCase().match(/[\p{L}\p{N}]{4,}/gu) || [];
  const terminos = [...new Set(palabras)].slice(0, 12);
  const payload = await queryAura(credentials, RESEARCH_QUERY, { terminos }, 3200, 2);
  if (!payload) return null;
  const fields = payload.data?.fields || [];
  const filas = payload.data?.values;
  const texto = fields.indexOf('texto');
  const fuente = fields.indexOf('fuente');
  if (!Array.isArray(filas) || texto < 0 || fuente < 0) return null;
  return filas.flatMap(fila => typeof fila[texto] === 'string' && typeof fila[fuente] === 'string' ? [{
    texto: fila[texto].replace(/\s+/g, ' ').trim().slice(0, 450),
    fuente: fila[fuente].slice(0, 400),
  }] : []);
}

const MEMORIAS_QUERY = 'MATCH (:UsuarioSilicon {user_id: $userId})-[:CONSERVA]->(m:MemoriaPersonal {estado: "activa"}) RETURN m.memoria_id AS id, m.categoria AS categoria, m.texto AS texto, m.creado_en AS momento ORDER BY m.creado_en DESC LIMIT $limite';
const CONTAR_MEMORIAS_QUERY = 'MATCH (:UsuarioSilicon {user_id: $userId})-[:CONSERVA]->(m:MemoriaPersonal {estado: "activa"}) RETURN count(m) AS total';
const CREAR_MEMORIA_QUERY = 'MERGE (u:UsuarioSilicon {user_id: $userId}) MERGE (u)-[:CONSERVA]->(m:MemoriaPersonal {memoria_id: $memoryId}) ON CREATE SET m.categoria = $categoria, m.texto = $texto, m.creado_en = $momento, m.estado = "activa", m.origen = $origen RETURN m.memoria_id AS id';
const BORRAR_MEMORIA_QUERY = 'MATCH (:UsuarioSilicon {user_id: $userId})-[r:CONSERVA]->(m:MemoriaPersonal {memoria_id: $memoryId}) DELETE r, m RETURN 1 AS borrada';
const BORRAR_MEMORIAS_USUARIO_QUERY = 'MATCH (:UsuarioSilicon {user_id: $userId})-[:CONSERVA]->(m:MemoriaPersonal) DETACH DELETE m';
const LIMPIAR_USUARIO_VACIO_QUERY = 'MATCH (u:UsuarioSilicon {user_id: $userId}) WHERE NOT (u)--() DELETE u';
const CREAR_MENSAJE_AGENT_CONNECT_QUERY = 'MERGE (s:SesionAgentConnect {session_id: $sessionId}) MERGE (u:UsuarioSilicon {user_id: $userId}) MERGE (p:StartupConnect {passport_id: $passportId}) ON CREATE SET p.nombre = $startup, p.sector = $sector, p.etapa = $etapa, p.busca = $interes ON MATCH SET p.nombre = $startup, p.sector = $sector, p.etapa = $etapa, p.busca = $interes CREATE (m:MensajeAgentConnect {mensaje_id: $messageId, session_id: $sessionId, passport_id: $passportId, startup: $startup, sector: $sector, interes: $interes, texto: $texto, creado_en: $momento, consentimiento_lya: true}) MERGE (u)-[:REPRESENTA]->(p) CREATE (u)-[:PUBLICA]->(m) CREATE (m)-[:EN_SESION]->(s) RETURN m.mensaje_id AS id';
const CONTAR_MENSAJES_AGENT_CONNECT_QUERY = 'MATCH (:SesionAgentConnect {session_id: $sessionId})<-[:EN_SESION]-(m:MensajeAgentConnect {consentimiento_lya: true}) RETURN count(m) AS total';
const LEER_MENSAJES_AGENT_CONNECT_QUERY = 'MATCH (u:UsuarioSilicon)-[:PUBLICA]->(m:MensajeAgentConnect {consentimiento_lya: true})-[:EN_SESION]->(:SesionAgentConnect {session_id: $sessionId}) RETURN m.mensaje_id AS id, u.user_id AS userId, m.startup AS startup, m.sector AS sector, m.interes AS interes, m.texto AS texto, m.creado_en AS momento ORDER BY m.creado_en DESC LIMIT $limite';
const BORRAR_MENSAJE_AGENT_CONNECT_QUERY = 'MATCH (u:UsuarioSilicon {user_id: $userId})-[:PUBLICA]->(m:MensajeAgentConnect {session_id: $sessionId, mensaje_id: $messageId}) DETACH DELETE m RETURN 1 AS borrado';

export async function leerMemoriasPersonalesAura(credentials, userId, limite = 12) {
  if (typeof userId !== 'string' || !userId.trim()) return null;
  const payload = await queryAura(credentials, MEMORIAS_QUERY, { userId, limite }, 3000, 3);
  if (!payload) return null;
  const fields = payload?.data?.fields || [];
  const rows = payload?.data?.values;
  if (!Array.isArray(rows)) return null;
  const index = name => fields.indexOf(name);
  if (['id', 'categoria', 'texto', 'momento'].some(name => index(name) < 0)) return null;
  return rows.slice(0, limite).map(row => ({
    id: typeof row[index('id')] === 'string' ? row[index('id')].slice(0, 64) : '',
    categoria: typeof row[index('categoria')] === 'string' ? row[index('categoria')].slice(0, 32) : '',
    texto: typeof row[index('texto')] === 'string' ? row[index('texto')].replace(/\s+/g, ' ').trim().slice(0, 500) : '',
    momento: typeof row[index('momento')] === 'string' ? row[index('momento')].slice(0, 40) : '',
  })).filter(memory => memory.id && memory.categoria && memory.texto);
}

export async function crearMemoriaPersonalAura(credentials, memory) {
  const count = await contarMemoriasPersonalesAura(credentials, memory.userId);
  if (count === null) return false;
  if (count >= 40) throw new Error('Alcanzaste el límite de 40 recuerdos personales.');
  const payload = await queryAura(credentials, CREAR_MEMORIA_QUERY, { origen: null, ...memory }, 5000, 4, ['rw', 'w']);
  const fields = payload?.data?.fields || [];
  const row = payload?.data?.values?.[0] || [];
  const idIndex = fields.indexOf('id');
  return idIndex >= 0 && row[idIndex] === memory.memoryId;
}

export async function contarMemoriasPersonalesAura(credentials, userId) {
  const payload = await queryAura(credentials, CONTAR_MEMORIAS_QUERY, { userId }, 3000, 3);
  const fields = payload?.data?.fields || [];
  const index = fields.indexOf('total');
  const count = index >= 0 ? Number(payload?.data?.values?.[0]?.[index]) : NaN;
  return Number.isFinite(count) ? count : null;
}

export async function borrarMemoriaPersonalAura(credentials, userId, memoryId) {
  const payload = await queryAura(credentials, BORRAR_MEMORIA_QUERY, { userId, memoryId }, 5000, 4, ['rw', 'w']);
  return Boolean(payload);
}

export async function borrarMemoriasPersonalesAura(credentials, userId) {
  const borradas = await queryAura(credentials, BORRAR_MEMORIAS_USUARIO_QUERY, { userId }, 7000, 5, ['w', 'rw']);
  if (!borradas) return false;
  const usuarioBorrado = await queryAura(credentials, LIMPIAR_USUARIO_VACIO_QUERY, { userId }, 5000, 4, ['w', 'rw']);
  return Boolean(usuarioBorrado);
}

export async function crearMensajeAgentConnectAura(credentials, message) {
  const payload = await queryAura(credentials, CREAR_MENSAJE_AGENT_CONNECT_QUERY, message, 5000, 4, ['rw', 'w']);
  const fields = payload?.data?.fields || [];
  const row = payload?.data?.values?.[0] || [];
  const index = fields.indexOf('id');
  return index >= 0 && row[index] === message.messageId;
}

export async function contarMensajesAgentConnectAura(credentials, sessionId) {
  const payload = await queryAura(credentials, CONTAR_MENSAJES_AGENT_CONNECT_QUERY, { sessionId }, 3000, 3);
  const fields = payload?.data?.fields || [];
  const index = fields.indexOf('total');
  const count = index >= 0 ? Number(payload?.data?.values?.[0]?.[index]) : NaN;
  return Number.isFinite(count) ? count : null;
}

export async function leerMensajesAgentConnectAura(credentials, sessionId, limite = 12) {
  const payload = await queryAura(credentials, LEER_MENSAJES_AGENT_CONNECT_QUERY, { sessionId, limite }, 3000, 3);
  if (!payload) return null;
  const fields = payload?.data?.fields || [];
  const rows = payload?.data?.values;
  if (!Array.isArray(rows)) return null;
  const index = name => fields.indexOf(name);
  if (['id', 'userId', 'startup', 'sector', 'interes', 'texto', 'momento'].some(name => index(name) < 0)) return null;
  return rows.slice(0, limite).map(row => ({
    id: typeof row[index('id')] === 'string' ? row[index('id')].slice(0, 64) : '',
    userId: typeof row[index('userId')] === 'string' ? row[index('userId')].slice(0, 128) : '',
    startup: typeof row[index('startup')] === 'string' ? row[index('startup')].slice(0, 120) : '',
    sector: typeof row[index('sector')] === 'string' ? row[index('sector')].slice(0, 80) : '',
    interes: typeof row[index('interes')] === 'string' ? row[index('interes')].replace(/\s+/g, ' ').trim().slice(0, 240) : '',
    texto: typeof row[index('texto')] === 'string' ? row[index('texto')].replace(/\s+/g, ' ').trim().slice(0, 500) : '',
    momento: typeof row[index('momento')] === 'string' ? row[index('momento')].slice(0, 40) : '',
  })).filter(message => message.id && message.userId && message.startup && message.texto);
}

export async function borrarMensajeAgentConnectAura(credentials, userId, sessionId, messageId) {
  const payload = await queryAura(credentials, BORRAR_MENSAJE_AGENT_CONNECT_QUERY, { userId, sessionId, messageId }, 5000, 4, ['rw', 'w']);
  return Boolean(payload);
}
