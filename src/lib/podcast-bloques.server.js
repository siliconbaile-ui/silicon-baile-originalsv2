import { TOPE_CARACTERES_MES } from './elevenlabs-constantes.js';
import { editaPodcast } from './podcast-editorial.js';
import { capitulosVisibles, verificarEdicionPiloto } from './bitacora-piloto.server.js';
import { analizarMp3, medirMp3 } from './podcast-master.js';
import { diaSantiago } from './fechas.js';
import { ensamblarPodcast, estadoPlanPodcast, FORMATO_BLOQUE, huellaPodcast, MAX_MP3, MODELO_BLOQUE, prepararPlanPodcast } from './podcast-bloques.js';

const coleccion = 'Podcast Factory · Ensayo privado P4';
const referencia = huella => 'podcast-p4-' + huella;
const nombre = huella => referencia(huella) + '.mp3';
const restantes = async sr => Math.max(0, TOPE_CARACTERES_MES - await sr.uso());
const sinRevision = () => new Error('El guion cambió o entró en revisión. Vuelve a calcular las frases.');
const revisionPendiente = () => new Error('Hay audio pendiente de conciliación. Verifica el historial antes de continuar.');

async function verificarCapitulo({ entities: e, usuario }, datos) {
  const c = await e.CapituloPodcast.get(datos.id);
  if (!editaPodcast(c) || c.updated_date !== datos.revision) throw sinRevision();
  await verificarEdicionPiloto(e, usuario, c);
  return c;
}

export async function estudioPodcast(sr) {
  const e = sr.entities;
  const [voces, saldo, lista] = await Promise.all([
    sr.voces(), restantes(sr), e.CapituloPodcast.list('-updated_date', 200),
  ]);
  const visibles = await capitulosVisibles(e, sr.usuario, lista);
  return {
    habilitado: true, voces, restantes: saldo,
    capitulos: visibles.filter(editaPodcast).map(c => ({ id: c.id, titulo: c.titulo, guion: c.guion || '', revision: c.updated_date })),
  };
}

function valido(a, huella) {
  return a?.coleccion === coleccion && a.nombre_original === nombre(huella)
    && a.derechos === 'sin_verificar' && a.en_catalogo === false && a.mime === 'audio/mpeg'
    && a.file_uri && /^[a-f0-9]{64}$/.test(a.sha256) && a.duracion_seg > 0
    && Number.isSafeInteger(a.tamano_bytes) && a.tamano_bytes > 0 && a.tamano_bytes <= MAX_MP3;
}

async function buscarEstados(e, bloques) {
  const huellas = [...new Set(bloques.map(b => b.huella))];
  const estados = new Map();
  for (let i = 0; i < huellas.length; i += 40) {
    const lote = huellas.slice(i, i + 40);
    const registros = await e.ConsumoProveedor.filter({ producto: 'voz', referencia: { $in: lote.map(referencia) } }, '-created_date', lote.length + 1);
    if (registros.length > lote.length) throw revisionPendiente();
    const ids = registros.map(r => r.archivo_id).filter(Boolean);
    const audios = ids.length ? await e.ArchivoAudio.filter({ id: { $in: ids } }, '-created_date', ids.length) : [];
    for (const r of registros) {
      const huella = r.referencia.slice('podcast-p4-'.length);
      const audio = audios.find(a => a.id === r.archivo_id);
      estados.set(huella, !estados.has(huella) && valido(audio, huella)
        ? { estado: 'listo', audio } : { estado: 'revisar' });
    }
  }
  return estados;
}

async function resolverPlan(sr, datos, comprobarVoces = true) {
  const c = await verificarCapitulo(sr, datos);
  const plan = await prepararPlanPodcast(c, datos.voces);
  if (datos.plan && datos.plan !== plan.plan) throw sinRevision();
  if (comprobarVoces) {
    const catalogo = await sr.voces();
    if (!datos.voces.every(id => catalogo.some(v => v.id === id))) throw new Error('Selecciona dos voces disponibles en ElevenLabs.');
  }
  return { c, plan };
}

export async function cotizarPodcast(sr, datos) {
  const e = sr.entities;
  const { plan } = await resolverPlan(sr, datos);
  const [estados, saldo] = await Promise.all([buscarEstados(e, plan.bloques), restantes(sr)]);
  return estadoPlanPodcast(plan, estados, saldo);
}

async function almacenar(sr, c, huella, bytes, actor, detalle) {
  const duracion_seg = medirMp3(bytes);
  const sha256 = await huellaPodcast(bytes);
  const file = new File([bytes], nombre(huella), { type: 'audio/mpeg' });
  const { file_uri } = await sr.integrations.Core.UploadPrivateFile({ file });
  if (!file_uri) throw new Error('No se pudo guardar el audio privado.');
  return sr.entities.ArchivoAudio.create({
    titulo: c.titulo + ' · ' + detalle, autoria: c.startup_nombre + ' · ElevenLabs', coleccion,
    descripcion: 'Ensayo privado. Requiere revisión de audio y derechos.', file_uri, nombre_original: file.name,
    sha256, duracion_seg, mime: file.type, tamano_bytes: file.size, derechos: 'sin_verificar', en_catalogo: false, importado_por: actor,
  });
}

async function sintetizar(texto, voz, clave) {
  const res = await fetch('https://api.elevenlabs.io/v1/text-to-speech/' + encodeURIComponent(voz) + '?output_format=' + FORMATO_BLOQUE, {
    method: 'POST', redirect: 'manual', signal: AbortSignal.timeout(30000),
    headers: { 'xi-api-key': clave, 'content-type': 'application/json', accept: 'audio/mpeg' },
    body: JSON.stringify({ text: texto, model_id: MODELO_BLOQUE, language_code: 'es' }),
  });
  const requestId = res.headers.get('request-id') || res.headers.get('x-request-id') || '';
  if (!res.ok) throw Object.assign(new Error('ElevenLabs rechazó la solicitud.'), { statusProveedor: res.status, requestId });
  return { bytes: new Uint8Array(await res.arrayBuffer()), requestId };
}

export async function generarFrase(sr, datos, actor) {
  const e = sr.entities;
  const { c, plan } = await resolverPlan(sr, datos);
  const b = plan.bloques[datos.indice];
  if (!b || datos.aceptado !== true) throw new Error('Confirma la generación de la frase seleccionada.');
  const { huella } = b;
  const revisar = { estado: 'revisar', huella, sha256: null, reutilizado: false };
  const previo = (await buscarEstados(e, [b])).get(huella);
  if (previo) return previo.audio ? { estado: 'listo', huella, sha256: previo.audio.sha256, reutilizado: true } : revisar;
  if (await restantes(sr) < b.texto.length) throw new Error('La frase supera el saldo mensual de caracteres.');

  const tabla = e.ConsumoProveedor;
  const ref = referencia(huella);
  const momento = new Date().toISOString();
  // La reserva incluye el coste máximo. Upsert nunca escribe detalle ni archivo_id.
  await tabla.upsert([{ producto: 'voz', proveedor: 'elevenlabs', modelo: MODELO_BLOQUE,
    unidades: b.texto.length, mes: diaSantiago().slice(0, 7), referencia: ref, momento }], { key: 'referencia' });
  const registros = await tabla.filter({ referencia: ref }, '-created_date', 2);
  // Upsert no garantiza exclusión entre dos altas concurrentes. Exigir un registro único y reclamarlo condicionalmente.
  const [reserva] = registros;
  if (registros.length !== 1 || !reserva.updated_date || reserva.detalle || reserva.archivo_id) return revisar;
  const detalle = 'P4 · ' + c.id + ' · ' + b.voz + ' · ' + (b.indice + 1);
  const lock = await tabla.updateMany({ id: reserva.id, updated_date: reserva.updated_date, referencia: ref },
    { $set: { detalle: detalle + ' · reservado', actor } });
  if (lock.updated !== 1) return revisar;
  let requestId = '', fase = 'cupo';
  try {
    if (await sr.uso() > TOPE_CARACTERES_MES) throw new Error('Cupo agotado.');
    await verificarCapitulo(sr, datos);
    fase = 'síntesis';
    const respuesta = await sintetizar(b.texto, datos.voces[b.voz === 'A' ? 0 : 1], sr.clave());
    requestId = respuesta.requestId;
    fase = 'formato';
    const { audio } = analizarMp3(respuesta.bytes, true);
    fase = 'almacenamiento';
    const archivo = await almacenar(sr, c, huella, audio, actor, 'Frase ' + (b.indice + 1) + ' · ' + b.voz);
    fase = 'confirmación';
    await tabla.update(reserva.id, { archivo_id: archivo.id, detalle: detalle + ' · listo · ' + requestId });
    return { estado: 'listo', huella, sha256: archivo.sha256, reutilizado: false };
  } catch (error) {
    // El proveedor pudo cobrar aunque la respuesta no llegara. No liberar ni repetir automáticamente.
    const solicitud = requestId || error.requestId;
    await tabla.update(reserva.id, { detalle: [detalle, 'revisar', fase, error.statusProveedor, solicitud && 'solicitud=' + solicitud].filter(Boolean).join(' · ') }).catch(() => {});
    return { ...revisar, fase, codigo: error.statusProveedor || null };
  }
}

async function firmar(sr, archivo) {
  const { signed_url } = await sr.integrations.Core.CreateFileSignedUrl({ file_uri: archivo.file_uri, expires_in: 300 });
  if (!signed_url?.startsWith('https://')) throw new Error('No se pudo crear un enlace de escucha privado.');
  return signed_url;
}

export async function escucharFrase(sr, datos) {
  const { plan } = await resolverPlan(sr, datos, false);
  const b = plan.bloques[datos.indice];
  if (!b) throw sinRevision();
  const archivo = (await buscarEstados(sr.entities, [b])).get(b.huella)?.audio;
  if (!archivo) throw revisionPendiente();
  await verificarCapitulo(sr, datos);
  return { url: await firmar(sr, archivo), sha256: archivo.sha256, duracion_seg: archivo.duracion_seg };
}

async function descargar(sr, archivo) {
  const res = await fetch(await firmar(sr, archivo), { signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw revisionPendiente();
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.length !== archivo.tamano_bytes || await huellaPodcast(bytes) !== archivo.sha256) throw revisionPendiente();
  return bytes;
}

export async function montarFrases(sr, datos, actor) {
  const e = sr.entities;
  const { c, plan } = await resolverPlan(sr, datos, false);
  const estados = await buscarEstados(e, plan.bloques);
  const archivos = plan.bloques.map(b => estados.get(b.huella)?.audio);
  if (archivos.some(a => !a)) throw revisionPendiente();
  if (archivos.reduce((n, a) => n + a.tamano_bytes, 0) > MAX_MP3) throw new Error('El montaje supera 40 MiB.');
  const huella = await huellaPodcast(['montaje-p4', c.id, archivos.map(a => [a.id, a.sha256])]);
  const previos = await e.ArchivoAudio.filter({ nombre_original: nombre(huella), coleccion }, '-created_date', 2);
  let [master] = previos;
  if (master && (previos.length !== 1 || !valido(master, huella))) throw revisionPendiente();
  if (!master) {
    const cache = new Map();
    const partes = [];
    for (const archivo of archivos) {
      if (!cache.has(archivo.id)) cache.set(archivo.id, await descargar(sr, archivo));
      partes.push(cache.get(archivo.id));
    }
    const bytes = ensamblarPodcast(partes);
    await verificarCapitulo(sr, datos);
    master = await almacenar(sr, c, huella, bytes, actor, 'Montaje privado');
  }
  await verificarCapitulo(sr, datos);
  return { archivo_id: master.id, duracion_seg: master.duracion_seg, sha256: master.sha256, url: await firmar(sr, master) };
}

// Reconcilia una reserva de este capítulo sin realizar otra síntesis. Nunca devuelve el historial.
export async function recuperarFrase(sr, datos, actor) {
  const e = sr.entities;
  const { c, plan } = await resolverPlan(sr, datos);
  const b = plan.bloques[datos.indice];
  if (!b) throw sinRevision();
  const tabla = e.ConsumoProveedor;
  const ref = referencia(b.huella);
  const filas = await tabla.filter({ producto: 'voz', referencia: ref }, '-created_date', 2);
  const [r] = filas;
  if (filas.length !== 1 || !r.detalle?.includes(' · revisar') || r.archivo_id) throw revisionPendiente();
  if (r.detalle.includes(' · revisar · cupo')) throw revisionPendiente();
  const solicitud = r.detalle.split(' · solicitud=')[1];
  const fecha = Date.parse(/(Z|[+-]\d\d:?\d\d)$/.test(r.momento) ? r.momento : r.momento + 'Z');
  if (!Number.isFinite(fecha) || r.unidades !== b.texto.length || r.modelo !== MODELO_BLOQUE) throw revisionPendiente();
  const voz = datos.voces[b.voz === 'A' ? 0 : 1];
  const headers = { 'xi-api-key': sr.clave() };
  const base = 'https://api.elevenlabs.io/v1/history';
  const res = await fetch(base + '?' + new URLSearchParams({ voice_id: voz, model_id: MODELO_BLOQUE, page_size: '100' }),
    { headers, signal: AbortSignal.timeout(10000), redirect: 'manual' });
  if (!res.ok) return { estado: 'revisar', fase: 'historial', codigo: res.status };
  const lista = (await res.json()).history || [];
  const coincidencias = lista.filter(h => h.voice_id === voz && h.model_id === MODELO_BLOQUE && h.text === b.texto
    && (!solicitud || h.request_id === solicitud)
    && /^[a-zA-Z0-9_-]+$/.test(h.history_item_id || '') && Math.abs(h.date_unix * 1000 - fecha) < 120000);
  if (coincidencias.length !== 1) return { estado: 'revisar', fase: coincidencias.length ? 'ambiguo' : 'sin_coincidencia' };
  const [item] = coincidencias;
  const descarga = await fetch(base + '/' + item.history_item_id + '/audio', { headers, signal: AbortSignal.timeout(12000), redirect: 'manual' });
  if (!descarga.ok) return { estado: 'revisar', fase: 'descarga', codigo: descarga.status };
  const bytes = new Uint8Array(await descarga.arrayBuffer());
  const { audio } = analizarMp3(bytes, true);
  await verificarCapitulo(sr, datos);
  const existentes = await e.ArchivoAudio.filter({ nombre_original: nombre(b.huella), coleccion }, '-created_date', 2);
  if (existentes.length && (existentes.length !== 1 || !valido(existentes[0], b.huella) || existentes[0].sha256 !== await huellaPodcast(audio))) throw revisionPendiente();
  const archivo = existentes[0] || await almacenar(sr, c, b.huella, audio, actor, 'Frase recuperada ' + (b.indice + 1));
  const cambio = await tabla.updateMany({ id: r.id, updated_date: r.updated_date, referencia: ref, detalle: r.detalle },
    { $set: { archivo_id: archivo.id, detalle: 'P4 · ' + c.id + ' · ' + b.voz + ' · ' + (b.indice + 1) + ' · recuperado · ' + (item.request_id || '') } });
  if (cambio.updated !== 1) throw revisionPendiente();
  return { estado: 'listo', huella: b.huella, sha256: archivo.sha256, reutilizado: true };
}
