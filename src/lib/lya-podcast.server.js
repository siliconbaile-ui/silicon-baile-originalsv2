import { z } from 'zod';
import { abrirFichaLya, firmarFichaLya } from './lya-podcast-firma.server.js';
import { prepararGuionLya, validarGuionLya } from './lya-podcast-guion.js';
import { huellaPodcast, separarGuion } from './podcast-bloques.js';
import { esPiloto, fichaPiloto, MARCA_PILOTO } from './bitacora.js';
import { entradaBitacora, esPassportPiloto } from './bitacora-piloto.server.js';
import { aplicarRevisionPodcast } from './podcast-editorial.js';

const ORIGEN = 'Lya · guion de investigación · ';
const MAX_ABIERTOS = 3;
// Un turno por cuenta en esta instancia. Solo se comparte la señal de fin, nunca el resultado.
const turnos = new Map();

function presentar(c) {
  return { id: c.id, titulo: c.titulo, guion: c.guion, updated_date: c.updated_date, fuentes: c.fuentes || '',
    archivo_id: '', notas_produccion: c.notas_produccion || '', ...(esPiloto(c) && { objetivo: c.objetivo }) };
}

const editable = (c, usuario) => c.owner_id === usuario && c.estado === 'en_produccion' && c.version === 0
  && !c.archivo_id && c.guion && c.mensajes?.startsWith(ORIGEN);

async function permisos(e, usuario) {
  const [[passport], abiertos] = await Promise.all([
    e.StartupPassport.filter({ created_by_id: usuario }, '-created_date', 1),
    e.CapituloPodcast.count({ owner_id: usuario, estado: { $ne: 'publicado' } }),
  ]);
  if (!Number.isInteger(abiertos) || abiertos < 0) throw new Error('No se pudo verificar el número de borradores.');
  return { passport, disponibles: Math.max(0, MAX_ABIERTOS - abiertos) };
}

export async function panelLya({ e, usuario, voces }) {
  const [lista, acceso, catalogo] = await Promise.all([
    e.CapituloPodcast.filter({ owner_id: usuario, estado: 'en_produccion' }, '-updated_date', 50),
    permisos(e, usuario), voces(),
  ]);
  const propios = lista.filter(c => editable(c, usuario) && (!esPiloto(c)
    || (esPassportPiloto(acceso.passport, usuario) && acceso.passport.id === c.passport_id)));
  return { capitulos: propios.map(presentar), voces: catalogo,
    passport: Boolean(acceso.passport), disponibles: acceso.disponibles };
}

function puedeCrear({ passport, disponibles }) {
  if (!passport) throw new Error('Crea primero tu Startup Passport.');
  if (!disponibles) throw new Error('Ya tienes tres capítulos en curso. Puedes retomar uno de tus borradores.');
}

const cambio = () => new Error('El capítulo cambió o ya no se puede ampliar. Revisa la versión en tu cuenta.');

async function destinoAmpliacion(e, usuario, { id, revision }) {
  if (!id || !revision) throw cambio();
  const [[c], [passport]] = await Promise.all([
    e.CapituloPodcast.filter({ id, owner_id: usuario }, '-updated_date', 1),
    e.StartupPassport.filter({ created_by_id: usuario }, '-created_date', 1),
  ]);
  if (!passport?.id || passport.created_by_id !== usuario || passport.id !== c?.passport_id
    || (esPiloto(c) && !esPassportPiloto(passport, usuario))) {
    throw new Error('Comprueba tu Startup Passport y la titularidad del capítulo.');
  }
  if (c.id !== id || !editable(c, usuario) || c.updated_date !== revision) throw cambio();
  const frases = separarGuion(c.guion);
  if (!frases.length || frases.some(f => !f.texto || f.texto.length > 2000)) throw cambio();
  return { c, frases };
}

function sumarFuentes(anteriores = '', nuevas) {
  const lineas = anteriores ? anteriores.split(/\r?\n/) : [];
  const urls = new Set(lineas.map(linea => linea.split(' · ').at(-1).trim()));
  for (const f of nuevas) {
    if (urls.has(f.url)) continue;
    urls.add(f.url);
    lineas.push('[' + (lineas.length + 1) + '] ' + f.titulo + ' · ' + f.url);
  }
  const fuentes = lineas.join('\n');
  if (fuentes.length > 1500) throw new Error('Las fuentes superan los 1.500 caracteres. Reduce las referencias.');
  return fuentes;
}

function contenidoAmpliado({ c, frases }, ficha) {
  const { titulo, anteriores } = ficha.ampliar;
  if (titulo !== c.titulo || anteriores !== frases.length) throw cambio();
  const guion = c.guion + (c.guion.endsWith('\n') ? '' : '\n') + ficha.guion;
  if (guion.length > 20000 || separarGuion(guion).length > 200) {
    throw new Error('El capítulo admite hasta 200 frases y 20.000 caracteres. Acorta el guion antes de ampliar.');
  }
  return { guion, fuentes: sumarFuentes(c.fuentes || '', ficha.fuentes) };
}

// La respuesta de create puede traer más precisión temporal que el registro que usa el plan.
async function confirmarEscritura(e, usuario, id, esperado) {
  const [c] = id ? await e.CapituloPodcast.filter({ id, owner_id: usuario }, '-updated_date', 1) : [];
  if (!c || c.id !== id || !editable(c, usuario) || !c.updated_date || c.passport_id !== esperado.passport_id
    || c.titulo !== esperado.titulo || c.guion !== esperado.guion || c.mensajes !== esperado.mensajes
    || c.objetivo !== esperado.objetivo
    || c.fuentes !== esperado.fuentes || (c.notas_produccion || '') !== (esperado.notas_produccion || '')) {
    throw new Error('No se pudo confirmar la versión guardada. Reabre el capítulo antes de continuar.');
  }
  return presentar(c);
}

export async function generarGuionLya({ e, usuario, clave, invocar }, data) {
  if (data.aceptado !== true || !!data.lectura === !!data.investigacion_id) throw new Error('Selecciona una lectura y autoriza el guion.');
  let investigacion;
  if (data.lectura) {
    investigacion = { ...await abrirFichaLya('lectura', data.lectura, usuario, clave), estado: 'completada' };
  } else {
    const [registro] = await e.InvestigacionLya.filter({ id: data.investigacion_id, user_id: usuario, entorno: 'dev', estado: 'completada' }, '-created_date', 1);
    if (!registro || registro.user_id !== usuario || registro.entorno !== 'dev') throw new Error('No se encontró la investigación en esta cuenta.');
    investigacion = registro;
  }
  const { extension, indicaciones } = data;
  const { prompt, schema, fuentes } = prepararGuionLya({ investigacion, indicaciones, extension });
  const destino = data.ampliar ? await destinoAmpliacion(e, usuario, data.ampliar) : null;
  if (!destino) puedeCrear(await permisos(e, usuario));
  else if (destino.frases.length + (extension === 'normal' ? 6 : 3) > 200 || destino.c.guion.length >= 20000) {
    throw new Error('El capítulo admite hasta 200 frases y 20.000 caracteres. Acorta el guion antes de ampliar.');
  }
  const formato = z.toJSONSchema(schema, { target: 'draft-7' });
  delete formato.$schema;
  let respuesta;
  try {
    respuesta = await invocar({ prompt, response_json_schema: formato });
  } catch {
    throw new Error('La IA de Base44 no pudo redactar el guion. El capítulo aún no se ha guardado.');
  }
  const propuesta = validarGuionLya({ respuesta, fuentes, extension });
  const usados = [...new Set(propuesta.referencias.map(r => r.fuente))];
  const ficha = { ...propuesta, fuentes: usados.map(i => ({ titulo: fuentes[i - 1].titulo, url: fuentes[i - 1].url })),
    referencias: propuesta.referencias.map(r => ({ ...r, fuente: usados.indexOf(r.fuente) + 1 })) };
  if (destino) {
    const { c, frases } = destino;
    ficha.ampliar = { id: c.id, revision: c.updated_date, titulo: c.titulo, anteriores: frases.length };
    if (frases.at(-1).voz === 'A') ficha.guion = ficha.guion.replace(/^[AB](?=:)/gm, voz => voz === 'A' ? 'B' : 'A');
    contenidoAmpliado(destino, ficha);
  } else sumarFuentes('', ficha.fuentes);
  return { ...ficha, propuesta: await firmarFichaLya('guion', ficha, usuario, clave) };
}

export async function guardarGuionLya(contexto, data) {
  if (data.aceptado !== true) throw new Error('Confirma que quieres guardar el guion.');
  return enTurno(contexto.usuario, () => guardarEnTurno(contexto, data));
}

async function enTurno(usuario, guardar) {
  const anterior = turnos.get(usuario);
  const turno = Promise.withResolvers();
  turnos.set(usuario, turno.promise);
  try {
    if (anterior) await anterior;
    return await guardar();
  } finally {
    if (turnos.get(usuario) === turno.promise) turnos.delete(usuario);
    turno.resolve();
  }
}

// La ficha del piloto vive en el servidor. No se aceptan guiones, identidades ni estados del cliente.
export async function guardarPilotoLya({ e, usuario }, entrada) {
  const { notas } = entradaBitacora.parse(entrada);
  return enTurno(usuario, async () => {
    const destino = await destinoPiloto(e, usuario);
    const anterior = await destino.unico();
    if (anterior) {
      const capitulo = presentar(anterior);
      const aviso = capitulo.notas_produccion === notas ? '' : 'Se retomó el borrador sin reemplazar sus notas.';
      return { capitulo, reutilizado: true, aviso };
    }
    const capitulo = await destino.crear(notas);
    return { capitulo, reutilizado: false, aviso: '' };
  });
}

// Una sola definición de titularidad, plantilla y límites para Vista Orbital y el salón.
async function destinoPiloto(e, usuario) {
  const acceso = await permisos(e, usuario);
  const { passport } = acceso;
  if (!esPassportPiloto(passport, usuario)) throw new Error('Se necesita tu Startup Passport de B2Bytes.');
  const filtro = { owner_id: usuario, objetivo: MARCA_PILOTO };
  const mensajes = ORIGEN + await huellaPodcast([usuario, MARCA_PILOTO]);
  async function unico() {
    const filas = await e.CapituloPodcast.filter(filtro, '-created_date', 2);
    const [c] = filas;
    if (filas.length > 1 || (c && (!c.id || !c.updated_date || c.passport_id !== passport.id
      || !esPiloto(c) || !editable(c, usuario) || c.mensajes !== mensajes))) {
      throw new Error('No se pudo confirmar un único borrador de B2Bytes. Revisa Podcast Factory.');
    }
    return c;
  }
  async function crear(notas) {
    puedeCrear(acceso);
    const datos = {
      ...filtro, passport_id: passport.id, startup_nombre: passport.nombre, mensajes,
      titulo: fichaPiloto.titulo, guion: fichaPiloto.guion, fuentes: sumarFuentes('', fichaPiloto.fuentes),
      estado: 'en_produccion', version: 0, archivo_id: '', notas_produccion: notas,
    };
    const creado = await e.CapituloPodcast.create(datos);
    if (!creado?.id || (await unico())?.id !== creado.id) throw new Error('Reabre Podcast Factory para confirmar el piloto.');
    return confirmarEscritura(e, usuario, creado.id, datos);
  }
  return { acceso, unico, crear };
}

export const solicitudSalon = z.discriminatedUnion('accion', [
  z.strictObject({ accion: z.literal('consultar') }),
  z.strictObject({ accion: z.literal('evidencia'), revision: z.string().regex(/^[a-f0-9]{64}$/) }),
  z.strictObject({ accion: z.literal('guardar'), aceptado: z.literal(true),
    revision: z.string().regex(/^[a-f0-9]{64}$/), texto: z.string().trim().min(1).max(320) }),
]);

// La versión cubre también la plantilla editorial y la empresa. Jamás se acepta
// el guion del navegador como prueba de lo que efectivamente reside en Base44.
const versionSalon = (usuario, destino, c) => huellaPodcast([
  'salon:dev:v2', usuario, destino.acceso.passport.id, c?.id, c?.updated_date,
  c?.titulo ?? fichaPiloto.titulo, c?.guion ?? fichaPiloto.guion,
  c?.fuentes ?? fichaPiloto.fuentes, c?.notas_produccion ?? '',
]);

async function comprobarBorrador(e, usuario, c, revision) {
  if (!c || !c.guion?.trim() || !c.fuentes?.trim() || !c.notas_produccion?.trim()
    || !Number.isFinite(Date.parse(c.updated_date))) return { estado: 'incompleto' };
  const actual = await destinoPiloto(e, usuario);
  const copia = await actual.unico();
  if (!copia || revision !== await versionSalon(usuario, actual, copia)) return { estado: 'cambio' };
  const evidencia = await huellaPodcast(['brie:base44:borrador:1', revision, c.updated_date]);
  return { estado: 'verificado', informe: {
    tipo: 'BRIE · Integridad del borrador de prueba',
    revision: c.updated_date, input_version: revision, evidencia,
    status: 'awaiting_approval', coste_externo: 0,
    comprobaciones: ['titular', 'empresa', 'version', 'guion_presente', 'referencias_presentes', 'notas_presentes'],
    pendientes: ['revisor_independiente', 'contenido', 'derechos', 'audio'],
    publicar: false, consolidar: false, aprendizaje: false,
  } };
}

export async function borradorSalon({ e, usuario }, entrada) {
  const datos = solicitudSalon.parse(entrada);
  return enTurno(usuario, async () => {
    const destino = await destinoPiloto(e, usuario);
    const c = await destino.unico();
    const notas = c?.notas_produccion || '';
    const revision = await versionSalon(usuario, destino, c);
    if (datos.accion === 'evidencia') {
      if (revision !== datos.revision) return { estado: 'cambio' };
      return comprobarBorrador(e, usuario, c, revision);
    }
    if (datos.accion === 'consultar') {
      if (!c && !destino.acceso.disponibles) return { estado: 'limite' };
      return { estado: c ? 'existente' : 'nuevo', titulo: c?.titulo || fichaPiloto.titulo, notas, revision };
    }
    const linea = datos.texto.replace(/\s+/gu, ' ');
    if (notas.split(/\r?\n/).includes(linea)) return { estado: 'incluida', revision };
    if (datos.revision !== revision) return { estado: 'cambio' };
    const siguientes = notas + (notas && !notas.endsWith('\n') ? '\n' : '') + linea;
    if (siguientes.length > 1200) return { estado: 'lleno' };
    let resultado;
    if (!c) {
      resultado = await destino.crear(siguientes);
    } else {
      const escrito = await aplicarRevisionPodcast(e.CapituloPodcast, c, { notas_produccion: siguientes });
      if (!escrito) return { estado: 'cambio' };
      resultado = await destino.unico();
      if (resultado?.id !== c.id || resultado.notas_produccion !== siguientes) return { estado: 'cambio' };
    }
    return { estado: 'guardado', revision: await versionSalon(usuario, destino, resultado) };
  });
}

async function guardarEnTurno({ e, usuario, clave }, { propuesta, confirmarAmpliacion }) {
  const ficha = await abrirFichaLya('guion', propuesta, usuario, clave);
  if (ficha.ampliar) {
    if (confirmarAmpliacion !== true) throw new Error('Confirma que quieres ampliar este capítulo.');
    const destino = await destinoAmpliacion(e, usuario, ficha.ampliar);
    const cambios = contenidoAmpliado(destino, ficha);
    const { c } = destino;
    const resultado = await e.CapituloPodcast.updateMany({
      id: c.id, owner_id: usuario, passport_id: c.passport_id, estado: c.estado, version: c.version,
      updated_date: c.updated_date, archivo_id: c.archivo_id,
      ...(esPiloto(c) && { objetivo: MARCA_PILOTO }),
    }, { $set: cambios });
    if (resultado.updated !== 1) throw cambio();
    const capitulo = await confirmarEscritura(e, usuario, c.id, { ...c, ...cambios });
    return { capitulo, ampliado: true, reutilizado: false };
  }
  if (confirmarAmpliacion) throw new Error('La propuesta no corresponde a una ampliación.');
  // La misma propuesta no puede sustituir una corrección manual al reenviarse.
  const mensajes = ORIGEN + await huellaPodcast([usuario, ficha.titulo, ficha.guion, ficha.fuentes]);
  const [previo] = await e.CapituloPodcast.filter({ owner_id: usuario, mensajes }, '-created_date', 1);
  if (previo) {
    if (!editable(previo, usuario)) throw new Error('Este capítulo ya entró en revisión. Consúltalo en Podcast Factory.');
    return { capitulo: presentar(previo), reutilizado: true };
  }
  const acceso = await permisos(e, usuario);
  puedeCrear(acceso);
  const fuentes = sumarFuentes('', ficha.fuentes);
  const datos = {
    owner_id: usuario, passport_id: acceso.passport.id, startup_nombre: acceso.passport.nombre,
    titulo: ficha.titulo, guion: ficha.guion, mensajes, fuentes,
    objetivo: 'Podcast de investigación con Lya. Revisar el guion y los permisos de cada canal antes de distribuir.',
    estado: 'en_produccion', version: 0, archivo_id: '', notas_produccion: '',
  };
  const creado = await e.CapituloPodcast.create(datos);
  return { capitulo: await confirmarEscritura(e, usuario, creado.id, datos), reutilizado: false };
}
