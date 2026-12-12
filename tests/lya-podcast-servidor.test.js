import { test } from 'node:test';
import assert from 'node:assert/strict';
import { abrirFichaLya, adjuntarLecturaLya, firmarFichaLya } from '../src/lib/lya-podcast-firma.server.js';
import { generarGuionLya, guardarGuionLya, panelLya } from '../src/lib/lya-podcast.server.js';

const usuario = 'titular-qa';
const clave = 'solo-fixture-qa';
const consulta = 'Observación del cielo en Atacama';
const fuentes = [
  { titulo: 'Paisaje', url: 'https://example.org/paisaje', extracto: 'En el desierto hay montañas.' },
  { titulo: 'Ciencia', url: 'https://example.org/ciencia', extracto: 'El observatorio de Atacama investiga el universo.' },
];
const registro = { id: 'investigacion-qa', estado: 'completada', entorno: 'dev', user_id: usuario,
  consulta, fuentes, memoria_id: 'memoria-privada', resumen: 'comentario confidencial' };
const entrada = { investigacion_id: registro.id, indicaciones: '', extension: 'breve', aceptado: true };
const respuesta = { titulo: 'El cielo de Atacama', frases: [
  { voz: 'A', texto: '¿Qué se observa en Atacama?', fuente: 2 },
  { voz: 'B', texto: 'Desde el observatorio se estudia el universo.', fuente: 2 },
  { voz: 'A', texto: 'Una mirada al cielo desde Atacama.', fuente: 2 },
] };
const alterar = texto => (texto[0] === 'A' ? 'B' : 'A') + texto.slice(1);

function taller() {
  const llamadas = [], capitulos = [], investigaciones = [structuredClone(registro)];
  const pasaportes = [{ created_by_id: usuario, id: 'passport-qa', nombre: 'Radio QA' }];
  const filtrar = filas => async (filtro, orden, limite) => structuredClone(filas.filter(f =>
    Object.entries(filtro).every(([k, v]) => v?.$ne !== undefined ? f[k] !== v.$ne : f[k] === v)
  ).slice(0, limite));
  const e = {
    InvestigacionLya: { filter: filtrar(investigaciones) },
    StartupPassport: { filter: filtrar(pasaportes) },
    CapituloPodcast: {
      filter: filtrar(capitulos),
      count: async filtro => (await filtrar(capitulos)(filtro)).length,
      create: async datos => {
        const fila = { ...datos, id: 'cap-' + capitulos.length, updated_date: '2026-12-12T10:00:00.123000' };
        capitulos.push(fila);
        // La fecha de creación puede tener más precisión que la versión persistida en Base44.
        return structuredClone({ ...fila, updated_date: '2026-12-12T10:00:00.123456' });
      },
      updateMany: async (filtro, { $set }) => {
        const filas = await filtrar(capitulos)(filtro);
        for (const c of filas) Object.assign(capitulos.find(f => f.id === c.id), $set, { updated_date: '2026-12-12T10:00:01.234000' });
        return { updated: filas.length };
      },
    },
  };
  const ctx = { e, usuario, clave, voces: async () => [{ id: 'A' }, { id: 'B' }],
    invocar: async datos => { llamadas.push(datos); return structuredClone(respuesta); } };
  return { ctx, llamadas, capitulos, investigaciones, pasaportes };
}

test('QA-57 · la lectura firmada solo conserva pasajes y exige la misma cuenta, propósito, clave y vigencia', async () => {
  const ahora = 12345678;
  const datos = { consulta, fuentes };
  const lectura = await firmarFichaLya('lectura', datos, usuario, clave, ahora);
  const abrir = (cambios = {}) => {
    const a = { tipo: 'lectura', ficha: lectura, usuario, clave, momento: ahora, ...cambios };
    return abrirFichaLya(a.tipo, a.ficha, a.usuario, a.clave, a.momento);
  };
  assert.deepEqual(await abrir({ momento: ahora + 3599999 }), datos);
  const [cuerpo, firma] = lectura.split('.');
  for (const caso of [{ tipo: 'guion' }, { usuario: 'otra-cuenta' }, { clave: 'otra-clave' }, { clave: '' },
    { momento: ahora + 3600000 }, { ficha: alterar(lectura) }, { ficha: cuerpo + '.' + alterar(firma) },
    { ficha: lectura + '.extra' }, { ficha: 'x'.repeat(65001) }]) {
    await assert.rejects(abrir(caso), /caducó|cuenta/);
  }
  for (const resultado of [{ ok: false, fuentes }, { ok: true, fuentes: [{ titulo: 'Sin pasaje' }] }]) {
    assert.equal((await adjuntarLecturaLya(resultado, consulta, usuario, clave)).lecturaPodcast, undefined);
  }
  const web = { ok: true, fuentes: [{ ...fuentes[0], extracto: 'x'.repeat(700), extra: 'descartar' }, { titulo: 'Solo enlace' }] };
  const { lecturaPodcast } = await adjuntarLecturaLya(web, consulta, usuario, clave);
  const ficha = await abrirFichaLya('lectura', lecturaPodcast, usuario, clave);
  assert.deepEqual(ficha, { consulta, fuentes: [{ ...fuentes[0], extracto: 'x'.repeat(500), tipo: '' }] });
});

test('QA-56/57 · una sola fuente de entrada y autorización previa, sin persistir ni llamar a IA ante rechazo', async () => {
  const { ctx, llamadas, capitulos } = taller();
  const { lecturaPodcast: lectura } = await adjuntarLecturaLya({ ok: true, fuentes }, consulta, usuario, clave);
  const conLectura = { ...entrada, investigacion_id: undefined, lectura };
  for (const invalida of [{ ...entrada, aceptado: false }, { ...entrada, aceptado: undefined }, { ...entrada, lectura },
    { ...conLectura, lectura: undefined }, { ...conLectura, lectura: alterar(lectura) }]) {
    await assert.rejects(generarGuionLya(ctx, invalida));
  }
  await assert.rejects(generarGuionLya({ ...ctx, usuario: 'otra-cuenta' }, conLectura), /cuenta/);
  assert.equal(llamadas.length, 0);
  const resultado = await generarGuionLya(ctx, conLectura);
  assert.equal(llamadas.length, 1);
  assert.ok(!llamadas[0].prompt.includes(lectura));
  assert.deepEqual(resultado.fuentes, [{ titulo: fuentes[1].titulo, url: fuentes[1].url }]);
  assert.deepEqual(resultado.referencias, [0, 1, 2].map(indice => ({ indice, fuente: 1 })));
  assert.equal(capitulos.length, 0);
  for (const invalida of [{ propuesta: resultado.propuesta, aceptado: false }, { propuesta: resultado.propuesta },
    { propuesta: lectura, aceptado: true }, { propuesta: alterar(resultado.propuesta), aceptado: true }]) {
    await assert.rejects(guardarGuionLya(ctx, invalida));
  }
  await assert.rejects(guardarGuionLya({ ...ctx, usuario: 'otra-cuenta' }, { propuesta: resultado.propuesta, aceptado: true }), /cuenta/);
  assert.equal(capitulos.length, 0);
});

test('QA-57 · el servidor limita la investigación a la cuenta en pruebas y filtra entradas privadas antes de la IA', async () => {
  const { ctx, llamadas, investigaciones } = taller();
  for (const cambio of [{ user_id: 'otro' }, { entorno: 'prod' }, { estado: 'en_curso' }]) {
    investigaciones[0] = { ...registro, ...cambio };
    await assert.rejects(generarGuionLya(ctx, entrada));
  }
  investigaciones[0] = registro;
  for (const indicaciones of ['Usa mi correo qa@example.org', 'Consulta codex://threads/solo-prueba',
    'Lee file:///Users/qa/nota', 'Agrega +56 9 1234 5678', 'Revisa conv_aaaaaaaaaaaaaa', 'x'.repeat(1201)]) {
    await assert.rejects(generarGuionLya(ctx, { ...entrada, indicaciones }));
  }
  assert.equal(llamadas.length, 0);
  await generarGuionLya(ctx, entrada);
  assert.equal(llamadas.length, 1);
  const [{ prompt, response_json_schema: schema }] = llamadas;
  assert.doesNotMatch(prompt, /titular-qa|investigacion-qa|memoria-privada|comentario confidencial/);
  assert.ok(prompt.includes(fuentes[1].extracto));
  assert.equal(schema.properties.frases.maxItems, 4);
});

test('QA-56 · rechaza una salida sin respaldo, una orden de publicar o un fallo de IA sin crear el capítulo', async () => {
  const { ctx, capitulos } = taller();
  for (const cambio of [{ titulo: 'Atacama en 2039' }, { publicar: true },
    { frases: respuesta.frases.map(f => ({ ...f, fuente: 3 })) }, { frases: [] }]) {
    await assert.rejects(generarGuionLya({ ...ctx, invocar: async () => ({ ...respuesta, ...cambio }) }, entrada));
  }
  await assert.rejects(generarGuionLya({ ...ctx, invocar: async () => { throw new Error('Detalle interno'); } }, entrada),
    error => /no pudo redactar/.test(error.message) && !/Detalle interno/.test(error.message));
  assert.equal(capitulos.length, 0);
});

test('QA-56 · revalida el Passport y el cupo al guardar, incluso si ya estaban autorizados al redactar', async () => {
  for (const limite of ['passport', 'cupo']) {
    const { ctx, capitulos, llamadas, pasaportes } = taller();
    const { propuesta } = await generarGuionLya(ctx, entrada);
    if (limite === 'passport') pasaportes[0].created_by_id = 'otro';
    else for (const estado of ['brief', 'en_produccion', 'en_revision']) capitulos.push({ owner_id: usuario, estado });
    const error = limite === 'passport' ? /Passport/ : /tres capítulos/;
    const anteriores = structuredClone(capitulos);
    await assert.rejects(guardarGuionLya(ctx, { propuesta, aceptado: true }), error);
    await assert.rejects(generarGuionLya(ctx, entrada), error);
    assert.equal(llamadas.length, 1);
    assert.deepEqual(capitulos, anteriores);
  }
});

test('QA-56 · reabrir la misma propuesta mantiene la corrección manual y respeta un envío posterior a revisión', async () => {
  const { ctx, capitulos } = taller();
  const { propuesta, guion } = await generarGuionLya(ctx, entrada);
  const permiso = { propuesta, aceptado: true };
  const primero = await guardarGuionLya(ctx, permiso);
  assert.equal(primero.reutilizado, false);
  assert.equal(capitulos.length, 1);
  const [fila] = capitulos;
  assert.equal(fila.owner_id, usuario);
  assert.equal(fila.passport_id, 'passport-qa');
  assert.equal(fila.estado, 'en_produccion');
  assert.equal(fila.archivo_id, '');
  assert.equal(fila.version, 0);
  assert.equal(fila.guion, guion);
  assert.ok(fila.fuentes.includes(fuentes[1].url));
  assert.ok(!JSON.stringify(fila).includes(propuesta));
  fila.guion = fila.guion.replace('Una mirada', 'Otra mirada');
  const segundo = await guardarGuionLya(ctx, permiso);
  assert.equal(segundo.reutilizado, true);
  assert.equal(segundo.capitulo.id, primero.capitulo.id);
  assert.notEqual(segundo.capitulo.guion, guion);
  assert.equal(segundo.capitulo.guion, fila.guion);
  fila.estado = 'en_revision';
  await assert.rejects(guardarGuionLya(ctx, permiso), /revisión/);
  assert.equal(capitulos.length, 1);
});

test('QA-56 · dos guardados simultáneos de la misma cuenta crean un solo borrador sin bloquear otras cuentas', { timeout: 5000 }, async () => {
  const { ctx, capitulos, pasaportes } = taller();
  const { propuesta } = await generarGuionLya(ctx, entrada);
  const permiso = { propuesta, aceptado: true };
  const otra = { ...ctx, usuario: 'otra-cuenta' };
  pasaportes.push({ created_by_id: otra.usuario, id: 'otro-passport', nombre: 'Otra radio' });
  const ficha = await abrirFichaLya('guion', propuesta, usuario, clave);
  const otroGuion = await firmarFichaLya('guion', ficha, otra.usuario, clave);
  const enAlta = Promise.withResolvers();
  const terminar = Promise.withResolvers();
  const crear = ctx.e.CapituloPodcast.create;
  let altas = 0;
  ctx.e.CapituloPodcast.create = async datos => {
    if (datos.owner_id === usuario) {
      altas++;
      enAlta.resolve();
      await terminar.promise;
    }
    return crear(datos);
  };
  const primero = guardarGuionLya(ctx, permiso);
  await enAlta.promise;
  const segundo = guardarGuionLya(ctx, permiso);
  try {
    const independiente = await guardarGuionLya(otra, { propuesta: otroGuion, aceptado: true });
    assert.equal(independiente.reutilizado, false);
    assert.equal(capitulos[0].owner_id, otra.usuario);
  } finally {
    terminar.resolve();
  }
  const [nuevo, repetido] = await Promise.all([primero, segundo]);
  assert.equal(altas, 1);
  assert.equal(capitulos.length, 2);
  assert.equal(nuevo.reutilizado, false);
  assert.equal(repetido.reutilizado, true);
  assert.deepEqual(repetido.capitulo, nuevo.capitulo);
});

test('QA-56 · un fallo al guardar libera el turno y dos propuestas distintas no consumen el último cupo dos veces', async () => {
  const { ctx, capitulos } = taller();
  const { propuesta } = await generarGuionLya(ctx, entrada);
  const ficha = await abrirFichaLya('guion', propuesta, usuario, clave);
  const distinta = await firmarFichaLya('guion', { ...ficha, titulo: 'Atacama desde el cielo' }, usuario, clave);
  for (const estado of ['brief', 'en_revision']) capitulos.push({ owner_id: usuario, estado });
  const crear = ctx.e.CapituloPodcast.create;
  ctx.e.CapituloPodcast.create = async () => { throw new Error('Alta interrumpida'); };
  await assert.rejects(guardarGuionLya(ctx, { propuesta, aceptado: true }), /Alta interrumpida/);
  ctx.e.CapituloPodcast.create = crear;
  const resultados = await Promise.allSettled([propuesta, distinta].map(p => guardarGuionLya(ctx, { propuesta: p, aceptado: true })));
  assert.equal(resultados.filter(r => r.status === 'fulfilled').length, 1);
  assert.match(resultados.find(r => r.status === 'rejected').reason.message, /tres capítulos/);
  assert.equal(capitulos.length, 3);
});

test('QA-56 · el panel solo retoma borradores propios de Lya sin original, versión aprobada ni revisión', async () => {
  const { ctx, capitulos } = taller();
  const { propuesta } = await generarGuionLya(ctx, entrada);
  const { capitulo } = await guardarGuionLya(ctx, { propuesta, aceptado: true });
  const [fila] = capitulos;
  capitulos.push({ ...fila, id: 'otro', owner_id: 'otro' }, { ...fila, id: 'publicado', estado: 'publicado' });
  const panel = await panelLya(ctx);
  assert.equal(panel.disponibles, 2);
  assert.equal(panel.passport, true);
  assert.deepEqual(panel.capitulos, [capitulo]);
  assert.equal('owner_id' in capitulo, false);
  assert.equal('mensajes' in capitulo, false);
  for (const cambio of [{ archivo_id: 'master' }, { estado: 'en_revision' }, { version: 1 }, { mensajes: 'Brief manual' }, { guion: '' }]) {
    capitulos.push({ ...fila, id: 'omitido-' + capitulos.length, ...cambio });
  }
  const final = await panelLya(ctx);
  assert.equal(final.disponibles, 0);
  assert.deepEqual(final.capitulos, [capitulo]);
});

async function conCapitulo() {
  const datos = taller();
  const { ctx, capitulos, llamadas } = datos;
  const { propuesta } = await generarGuionLya(ctx, entrada);
  const { capitulo } = await guardarGuionLya(ctx, { aceptado: true, propuesta });
  const [fila] = capitulos;
  assert.equal(capitulo.updated_date, fila.updated_date, 'La fecha canónica permite calcular el plan al crear');
  fila.titulo = 'Título editorial privado';
  fila.notas_produccion = 'Nota interna del editor';
  fila.guion = 'A: Apertura privada.\nB: Corrección privada.\nA: Transición privada.';
  llamadas.length = 0;
  ctx.invocar = async datos => {
    llamadas.push(datos);
    const texto = structuredClone(respuesta);
    texto.frases[1] = { voz: 'B', texto: 'Las montañas rodean el paisaje.', fuente: 1 };
    return texto;
  };
  const ampliar = { id: fila.id, revision: fila.updated_date };
  return { ...datos, fila, peticion: { ...entrada, ampliar } };
}

test('QA-56/57 · con cupo completo amplía el borrador sin revelar su texto y enlaza las voces entre secciones', async () => {
  const { ctx, fila, capitulos, llamadas, peticion } = await conCapitulo();
  capitulos.push({ owner_id: usuario, estado: 'brief' }, { owner_id: usuario, estado: 'en_revision' });
  const previo = structuredClone(fila);
  await assert.rejects(generarGuionLya(ctx, entrada), /tres capítulos/);
  const seccion = await generarGuionLya(ctx, peticion);
  assert.equal(llamadas.length, 1);
  assert.doesNotMatch(llamadas[0].prompt, /Apertura privada|Corrección privada|Transición privada|Nota interna|Título editorial privado/);
  assert.deepEqual(seccion.ampliar, { ...peticion.ampliar, titulo: fila.titulo, anteriores: 3 });
  assert.deepEqual(seccion.guion.split('\n').map(f => f[0]), ['B', 'A', 'B']);
  assert.deepEqual(seccion.referencias.map(f => f.fuente), [1, 2, 1]);
  const firmado = await abrirFichaLya('guion', seccion.propuesta, usuario, clave);
  assert.deepEqual(firmado.ampliar, seccion.ampliar);
  assert.equal(firmado.guion, seccion.guion);
  const permiso = { propuesta: seccion.propuesta, aceptado: true };
  await assert.rejects(guardarGuionLya(ctx, permiso));
  await assert.rejects(guardarGuionLya(ctx, { ...permiso, aceptado: false, confirmarAmpliacion: true }));
  assert.deepEqual(fila, previo);
  const guardar = { ...permiso, confirmarAmpliacion: true };
  const { capitulo, ampliado } = await guardarGuionLya(ctx, guardar);
  assert.equal(ampliado, true);
  assert.equal(capitulos.length, 3);
  assert.equal(capitulo.guion, previo.guion + '\n' + seccion.guion);
  assert.equal(capitulo.guion, fila.guion);
  assert.equal(capitulo.updated_date, fila.updated_date);
  assert.notEqual(capitulo.updated_date, previo.updated_date);
  for (const campo of ['id', 'titulo', 'notas_produccion', 'mensajes', 'estado', 'version', 'archivo_id']) assert.equal(fila[campo], previo[campo]);
  for (const f of fuentes) assert.equal(fila.fuentes.split(f.url).length, 2, 'Una sola mención de cada fuente');
  await assert.rejects(guardarGuionLya(ctx, guardar));
  assert.equal(fila.guion, capitulo.guion);
});

test('QA-56 · comprueba permisos, tipo de capítulo y revisión antes de redactar una sección y al guardarla', async () => {
  for (const cambio of [{ owner_id: 'otra' }, { passport_id: 'viejo' }, { mensajes: 'Brief manual' }, { estado: 'en_revision' },
    { version: 1 }, { archivo_id: 'original' }, { updated_date: '2026-12-12T10:02:00.000000' }]) {
    const { ctx, fila, llamadas, peticion } = await conCapitulo();
    const { propuesta } = await generarGuionLya(ctx, peticion);
    Object.assign(fila, cambio);
    const protegido = structuredClone(fila);
    await assert.rejects(generarGuionLya(ctx, peticion));
    await assert.rejects(guardarGuionLya(ctx, { propuesta, aceptado: true, confirmarAmpliacion: true }));
    assert.equal(llamadas.length, 1);
    assert.deepEqual(fila, protegido);
  }
});

test('QA-56 · la escritura condicional conserva una edición concurrente y solo modifica guion y fuentes', async () => {
  const { ctx, fila, peticion } = await conCapitulo();
  const { propuesta } = await generarGuionLya(ctx, peticion);
  const actualizar = ctx.e.CapituloPodcast.updateMany;
  let condiciones, campos;
  ctx.e.CapituloPodcast.updateMany = async (filtro, cambio) => {
    condiciones = filtro;
    campos = Object.keys(cambio.$set).sort();
    fila.guion = 'A: Otra edición.\nB: Sigue aquí.';
    fila.updated_date = '2026-12-12T10:03:00.000000';
    return actualizar(filtro, cambio);
  };
  await assert.rejects(guardarGuionLya(ctx, { propuesta, aceptado: true, confirmarAmpliacion: true }));
  assert.deepEqual(campos, ['fuentes', 'guion']);
  for (const campo of ['id', 'owner_id', 'passport_id', 'estado', 'version', 'archivo_id']) assert.equal(condiciones[campo], fila[campo]);
  assert.equal(condiciones.updated_date, peticion.ampliar.revision);
  assert.equal(fila.guion, 'A: Otra edición.\nB: Sigue aquí.');
});

test('QA-56 · rechaza secciones que superen 200 frases, 20.000 caracteres o 1.500 caracteres de fuentes sin truncar', async () => {
  const lineas = (n, texto) => Array.from({ length: n }, (_, i) => (i % 2 ? 'B: ' : 'A: ') + texto).join('\n');
  for (const limite of [{ guion: lineas(198, 'Atacama.') }, { guion: lineas(20, 'a'.repeat(995)) },
    { fuentes: '[1] Paisaje · https://example.org/' + 'x'.repeat(1450) }]) {
    const { ctx, fila, peticion } = await conCapitulo();
    Object.assign(fila, limite);
    const original = structuredClone(fila);
    await assert.rejects(async () => {
      const { propuesta } = await generarGuionLya(ctx, peticion);
      await guardarGuionLya(ctx, { propuesta, aceptado: true, confirmarAmpliacion: true });
    });
    assert.deepEqual(fila, original);
  }
});
