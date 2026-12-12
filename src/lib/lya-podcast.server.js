import { z } from 'zod';
import { abrirFichaLya, firmarFichaLya } from './lya-podcast-firma.server.js';
import { prepararGuionLya, validarGuionLya } from './lya-podcast-guion.js';
import { huellaPodcast } from './podcast-bloques.js';

const ORIGEN = 'Lya · guion de investigación · ';
const MAX_ABIERTOS = 3;
// Un turno por cuenta en esta instancia. Solo se comparte la señal de fin, nunca el resultado.
const turnos = new Map();

function presentar(c) {
  return { id: c.id, titulo: c.titulo, guion: c.guion, updated_date: c.updated_date, fuentes: c.fuentes || '',
    archivo_id: '', notas_produccion: c.notas_produccion || '' };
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
  return { capitulos: lista.filter(c => editable(c, usuario)).map(presentar), voces: catalogo,
    passport: Boolean(acceso.passport), disponibles: acceso.disponibles };
}

function puedeCrear({ passport, disponibles }) {
  if (!passport) throw new Error('Crea primero tu Startup Passport.');
  if (!disponibles) throw new Error('Ya tienes tres capítulos en curso. Puedes retomar uno de tus borradores.');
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
  puedeCrear(await permisos(e, usuario));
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
  return { ...ficha, propuesta: await firmarFichaLya('guion', ficha, usuario, clave) };
}

export async function guardarGuionLya(contexto, data) {
  if (data.aceptado !== true) throw new Error('Confirma que quieres guardar el guion.');
  const { usuario } = contexto;
  const anterior = turnos.get(usuario);
  const turno = Promise.withResolvers();
  turnos.set(usuario, turno.promise);
  try {
    if (anterior) await anterior;
    return await guardarEnTurno(contexto, data.propuesta);
  } finally {
    if (turnos.get(usuario) === turno.promise) turnos.delete(usuario);
    turno.resolve();
  }
}

async function guardarEnTurno({ e, usuario, clave }, propuesta) {
  const ficha = await abrirFichaLya('guion', propuesta, usuario, clave);
  // La misma propuesta no puede sustituir una corrección manual al reenviarse.
  const mensajes = ORIGEN + await huellaPodcast([usuario, ficha.titulo, ficha.guion, ficha.fuentes]);
  const [previo] = await e.CapituloPodcast.filter({ owner_id: usuario, mensajes }, '-created_date', 1);
  if (previo) {
    if (!editable(previo, usuario)) throw new Error('Este capítulo ya entró en revisión. Consúltalo en Podcast Factory.');
    return { capitulo: presentar(previo), reutilizado: true };
  }
  const acceso = await permisos(e, usuario);
  puedeCrear(acceso);
  const fuentes = ficha.fuentes.map((f, i) => '[' + (i + 1) + '] ' + f.titulo + ' · ' + f.url).join('\n');
  const creado = await e.CapituloPodcast.create({
    owner_id: usuario, passport_id: acceso.passport.id, startup_nombre: acceso.passport.nombre,
    titulo: ficha.titulo, guion: ficha.guion, mensajes, fuentes,
    objetivo: 'Podcast de investigación con Lya. Revisar el guion y los permisos de cada canal antes de distribuir.',
    estado: 'en_produccion', version: 0, archivo_id: '', notas_produccion: '',
  });
  return { capitulo: presentar(creado), reutilizado: false };
}
