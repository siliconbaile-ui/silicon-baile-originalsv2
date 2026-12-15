import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MARCA_PILOTO, fichaPiloto, parlamentos } from '../src/lib/bitacora.js';
import { capitulosVisibles, esPassportPiloto, permisoBitacora } from '../src/lib/bitacora-piloto.server.js';
import { borradorSalon, guardarPilotoLya, panelLya } from '../src/lib/lya-podcast.server.js';
import { configuracionDuo } from '../src/lib/salon-voz.js';
import { prepararPlanPodcast } from '../src/lib/podcast-bloques.js';
import { cotizarPodcast } from '../src/lib/podcast-bloques.server.js';
import { aplicarRevisionPodcast, estadoPodcastPublicado, revisaPodcast } from '../src/lib/podcast-editorial.js';
import { respuestaEpisodio, tieneFichaPublica } from '../src/lib/escucha-publica.server.js';

const usuario = 'titular-qa';
const entrada = { aceptado: true, notas: '  Conservar la pausa de Saturno.  ' };
const solicitud = (env = 'dev', url = 'http://127.0.0.1') =>
  new Request(url, { headers: { 'X-Data-Env': env, 'base44-app-id': 'fixture-sdd-local' } });

function fabrica() {
  const capitulos = [];
  const passport = { id: 'passport-qa', nombre: 'B2Bytes.dev', created_by_id: usuario };
  const filtrar = async (filtro, orden, limite) => structuredClone(capitulos.filter(c =>
    Object.entries(filtro).every(([k, v]) => v?.$ne ? c[k] !== v.$ne : c[k] === v)
  ).slice(0, limite));
  const e = {
    StartupPassport: { filter: async () => [structuredClone(passport)] },
    CapituloPodcast: {
      filter: filtrar, get: async id => structuredClone(capitulos.find(c => c.id === id)),
      count: async filtro => (await filtrar(filtro)).length,
      create: async datos => {
        const fila = { ...datos, id: 'piloto-' + capitulos.length, updated_date: '2026-12-13T13:45:00.128000' };
        capitulos.push(fila);
        return { ...fila, updated_date: '2026-12-13T13:45:00.128456' };
      },
      updateMany: async (filtro, { $set }) => {
        const [c] = await filtrar(filtro);
        if (!c) return { updated: 0 };
        Object.assign(capitulos.find(fila => fila.id === c.id), $set, { updated_date: '2026-12-13T13:47:00.128000' });
        return { updated: 1 };
      },
    },
  };
  const context = { user: { id: usuario, role: 'admin' }, getBase44: () => ({ entities: e }) };
  const guardar = (datos = entrada) => guardarPilotoLya(permisoBitacora(context, solicitud()), datos);
  return { capitulos, passport, e, context, guardar };
}

test('SB-S3-02 · la consulta del salón nunca escribe ni acepta texto o destinos externos', async () => {
  const { e, passport, capitulos } = fabrica();
  const leer = () => borradorSalon({ e, usuario }, { accion: 'consultar' });
  const previa = await leer();
  assert.equal(previa.estado, 'nuevo');
  assert.deepEqual(Object.keys(previa).sort(), ['estado', 'notas', 'revision', 'titulo']);
  await assert.rejects(borradorSalon({ e, usuario }, { accion: 'consultar', texto: 'Privado' }));
  const datos = { accion: 'guardar', aceptado: true, revision: previa.revision, texto: 'Prueba' };
  for (const cambio of [{ aceptado: false }, { texto: ' ' }, { texto: 'x'.repeat(321) },
    { audio: 'audio' }, { owner_id: 'otro' }, { estado: 'publicado' }, { passport_id: 'otra' }]) {
    await assert.rejects(borradorSalon({ e, usuario }, { ...datos, ...cambio }));
  }
  passport.id = 'nuevo';
  assert.equal((await borradorSalon({ e, usuario }, datos)).estado, 'cambio');
  passport.created_by_id = 'otro';
  await assert.rejects(leer(), /Passport/);
  assert.deepEqual(capitulos, []);
});

test('SB-S3-03 · crear, releer y añadir una sola nota sin modificar guion ni publicar', async () => {
  const { e, capitulos } = fabrica();
  const leer = () => borradorSalon({ e, usuario }, { accion: 'consultar' });
  const guardar = (revision, texto) => borradorSalon({ e, usuario }, { accion: 'guardar', revision, texto, aceptado: true });
  const inicial = await leer();
  const primero = () => guardar(inicial.revision, 'Deja   una\npausa');
  assert.deepEqual((await Promise.all([primero(), primero()])).map(x => x.estado), ['guardado', 'incluida']);
  assert.equal(capitulos.length, 1);
  const previa = await leer();
  assert.equal(previa.notas, 'Deja una pausa');
  const copia = structuredClone(capitulos[0]);
  assert.equal((await guardar(previa.revision, 'Vuelve a la Tierra')).estado, 'guardado');
  assert.equal((await guardar(previa.revision, 'Vuelve a la Tierra')).estado, 'incluida');
  assert.equal((await guardar(previa.revision, 'Otro cambio')).estado, 'cambio');
  const notas = 'Deja una pausa\nVuelve a la Tierra';
  assert.equal((await leer()).notas, notas);
  assert.deepEqual(capitulos[0], { ...copia, notas_produccion: notas, updated_date: capitulos[0].updated_date });
});

test('SB-S3-03 · conflicto, límite, pérdida de la relectura y copia ambigua', async () => {
  const { e, guardar, capitulos } = fabrica();
  await guardar();
  const leer = () => borradorSalon({ e, usuario }, { accion: 'consultar' });
  const anexar = async () => borradorSalon({ e, usuario }, { accion: 'guardar', aceptado: true,
    revision: (await leer()).revision, texto: 'Otro turno' });
  const c = capitulos[0];
  c.notas_produccion = 'x'.repeat(1200);
  assert.equal((await anexar()).estado, 'lleno');
  c.notas_produccion = 'De otra pestaña';
  e.CapituloPodcast.updateMany = async () => ({ updated: 0 });
  assert.equal((await anexar()).estado, 'cambio');
  e.CapituloPodcast.updateMany = async () => ({ updated: 1 });
  assert.equal((await anexar()).estado, 'cambio');
  assert.equal(c.notas_produccion, 'De otra pestaña');
  capitulos.push({ ...c, id: 'copia' });
  await assert.rejects(leer(), /único/);
  capitulos.pop();
  c.estado = 'publicado';
  await assert.rejects(leer(), /único/);
});

test('SB-S3-04 · separar una configuración incompleta de una comprobación con el proveedor', () => {
  const base = { clave: true, esperada: 'equipo-qa', agente: 'agente-qa', version: 'version-qa', derechos: true };
  assert.deepEqual(configuracionDuo({}), {
    estado: 'clave',
    ajustes: ['ELEVENLABS_API_KEY', 'ELEVENLABS_GRANT_WORKSPACE_ID', 'SB_DUO_AGENT_ID', 'SB_DUO_VERSION_ID', 'SB_DUO_VERSION_AUTORIZADA'],
  });
  assert.deepEqual(configuracionDuo({ clave: true }), {
    estado: 'vinculo',
    ajustes: ['ELEVENLABS_GRANT_WORKSPACE_ID', 'SB_DUO_AGENT_ID', 'SB_DUO_VERSION_ID', 'SB_DUO_VERSION_AUTORIZADA'],
  });
  assert.deepEqual(configuracionDuo({ ...base, agente: 'valor privado', version: '' }), {
    estado: 'version', ajustes: ['SB_DUO_AGENT_ID', 'SB_DUO_VERSION_ID'],
  });
  assert.deepEqual(configuracionDuo({ ...base, derechos: false }), {
    estado: 'autorizacion', ajustes: ['SB_DUO_VERSION_AUTORIZADA'],
  });
  assert.equal(configuracionDuo(base), null);
});

test('SB-S4-05 · BRIE del borrador solo verifica la versión vigente y no copia contenido', async () => {
  const { e, capitulos, passport } = fabrica();
  const enviar = datos => borradorSalon({ e, usuario }, datos);
  const previa = await enviar({ accion:'consultar' });
  const nota = 'Contenido que debe quedar fuera de la descarga';
  const escrito = await enviar({ accion:'guardar', aceptado:true, revision:previa.revision, texto:nota });
  const solicitud = { accion:'evidencia', revision:escrito.revision };
  const r = await enviar(solicitud);
  assert.equal(r.estado, 'verificado');
  assert.deepEqual(r, await enviar(solicitud));
  assert.equal(r.informe.status,'awaiting_approval');
  assert.match(r.informe.evidencia,/^[a-f0-9]{64}$/);
  for(const campo of ['publicar','consolidar','aprendizaje']) assert.equal(r.informe[campo],false);
  for(const texto of [nota, usuario, passport.id, capitulos[0].titulo]) assert.ok(!JSON.stringify(r).includes(texto));
  await assert.rejects(enviar({ ...solicitud, texto:nota }));
  capitulos[0].guion += ' Otra línea';
  assert.equal((await enviar(solicitud)).estado,'cambio');
  const vigente = (await enviar({accion:'consultar'})).revision;
  const leer = e.CapituloPodcast.filter;
  let lecturas=0;
  e.CapituloPodcast.filter = async (...args)=>{
    if(++lecturas===2) capitulos[0].notas_produccion = 'Cambio en paralelo';
    return leer(...args);
  };
  assert.equal((await enviar({ ...solicitud, revision:vigente })).estado,'cambio');
  passport.created_by_id='otro';
  await assert.rejects(enviar(solicitud),/Passport/);
});

test('Bitácora · solo administración en la rama de prueba, con consentimiento y Passport de B2Bytes', async () => {
  let accesos = 0;
  const context = { user: { id: usuario, role: 'admin' }, getBase44: () => { accesos++; } };
  for (const user of [null, {}, { id: usuario, role: 'user' }]) {
    assert.throws(() => permisoBitacora({ ...context, user }, solicitud()), /administración/);
  }
  for (const req of [solicitud('prod'), solicitud('dev', 'https://siliconbaileoriginals.base44.app')]) {
    assert.throws(() => permisoBitacora(context, req), /Datos de prueba/);
  }
  assert.equal(accesos, 0);
  const { capitulos, passport, guardar } = fabrica();
  for (const nombre of ['B2Bytes', 'B2 Bytes', 'b2bytes.dev', 'B2-Bytes']) {
    assert.ok(esPassportPiloto({ ...passport, nombre }, usuario));
  }
  for (const invalida of [{ aceptado: false }, { notas: 'x'.repeat(1201) }, { notas: null },
    { guion: 'editar' }, { estado: 'publicado' }, { objetivo: '' }, { owner_id: 'otra' }]) {
    await assert.rejects(guardar({ ...entrada, ...invalida }));
  }
  for (const nombre of ['B2Bytes Club', 'Socio de B2Bytes', 'b2bytes.dev.otra.org', 'Otro']) {
    passport.nombre = nombre;
    await assert.rejects(guardar(), /Passport/);
  }
  Object.assign(passport, { nombre: 'B2Bytes', created_by_id: 'otra' });
  await assert.rejects(guardar(), /Passport/);
  assert.deepEqual(capitulos, []);
});

test('Bitácora · doble clic, relectura y corrección de un bloque sin sustituir las notas', async () => {
  const { capitulos, guardar, e } = fabrica();
  const [primero, segundo] = await Promise.all([guardar(), guardar()]);
  assert.equal(primero.reutilizado, false);
  assert.equal(segundo.reutilizado, true);
  assert.equal(capitulos.length, 1);
  const [fila] = capitulos;
  assert.equal(fila.objetivo, MARCA_PILOTO);
  assert.equal(fila.guion, fichaPiloto.guion);
  assert.equal(fila.estado, 'en_produccion');
  assert.equal(fila.version, 0);
  assert.equal(fila.archivo_id, '');
  assert.equal(primero.capitulo.updated_date, fila.updated_date);
  assert.equal(primero.capitulo.notas_produccion, entrada.notas.trim());
  for (const fuente of fichaPiloto.fuentes) assert.ok(fila.fuentes.includes(fuente.url));
  const panel = await panelLya({ e, usuario, voces: async () => [] });
  assert.deepEqual(panel.capitulos, [primero.capitulo]);
  const voces = ['voz-a', 'voz-b'];
  const original = await prepararPlanPodcast(fila, voces);
  assert.deepEqual(original.bloques.map(b => b.voz), parlamentos.map(p => p.papel === 'Lya' ? 'A' : 'B'));
  const guion = fila.guion.replace('La nave sigue', 'La nave mantiene');
  assert.ok(await aplicarRevisionPodcast(e.CapituloPodcast, fila, { guion, notas_produccion: 'Ajuste privado' }));
  const corregido = await prepararPlanPodcast(fila, voces);
  assert.equal(corregido.bloques.filter((b, i) => b.huella !== original.bloques[i].huella).length, 1);
  capitulos.push({ owner_id: usuario, estado: 'brief' }, { owner_id: usuario, estado: 'brief' });
  const reintento = await guardar({ aceptado: true, notas: '' });
  assert.equal(reintento.capitulo.id, primero.capitulo.id);
  assert.equal(reintento.capitulo.guion, guion);
  assert.equal(reintento.capitulo.notas_produccion, 'Ajuste privado');
  assert.match(reintento.aviso, /sin reemplazar/);
  assert.equal(capitulos.length, 3);
});

test('Bitácora · controla cupos, duplicados y relecturas incompletas sin reintentar escrituras', async () => {
  const { capitulos, guardar, e } = fabrica();
  for (const estado of ['brief', 'en_produccion', 'en_revision']) capitulos.push({ owner_id: usuario, estado });
  await assert.rejects(guardar(), /tres capítulos/);
  assert.equal(capitulos.length, 3);
  capitulos.pop();
  const alta = e.CapituloPodcast.create;
  e.CapituloPodcast.create = async d => alta({ ...d, notas_produccion: 'Cambio concurrente' });
  await assert.rejects(guardar(), /confirmar/);
  assert.equal((await guardar()).capitulo.notas_produccion, 'Cambio concurrente');
  assert.equal(capitulos.length, 3);
  capitulos.push({ ...capitulos.at(-1), id: 'duplicado' });
  await assert.rejects(guardar(), /único/);
  assert.equal(capitulos.length, 4);
});

test('Bitácora · bloqueo de revisión, publicación y acceso cruzado, incluso con estados inconsistentes', async () => {
  const { capitulos, guardar, e, passport } = fabrica();
  await guardar({ aceptado: true, notas: '' });
  const [c] = capitulos;
  assert.deepEqual(await capitulosVisibles(e, 'otra', capitulos), []);
  const t = { entities: e, usuario: 'otra' };
  await assert.rejects(cotizarPodcast(t, { id: c.id, revision: c.updated_date }), /titular/);
  passport.nombre = 'Otra marca';
  await assert.rejects(guardar(), /Passport/);
  await assert.rejects(cotizarPodcast({ ...t, usuario }, { id: c.id, revision: c.updated_date }), /titular/);
  for (const cambios of [{ objetivo: '' }, { estado: 'en_revision' }, { estado: 'publicado' }, { version: 1 },
    { owner_id: 'otra' }, { archivo_id: 'original' }]) {
    assert.equal(await aplicarRevisionPodcast(e.CapituloPodcast, c, cambios), false);
  }
  assert.equal(c.objetivo, MARCA_PILOTO);
  assert.equal(c.estado, 'en_produccion');
  Object.assign(c, { estado: 'en_revision', version: 1 });
  assert.equal(revisaPodcast(c, usuario, 1, c.updated_date), false);
  Object.assign(c, { estado: 'aprobado', aprobado_en: c.updated_date });
  assert.equal(estadoPodcastPublicado(c, 'editor', true), null);
  Object.assign(c, { estado: 'publicado', publicado_en: c.updated_date });
  assert.equal(tieneFichaPublica(c, null), false);
  assert.equal((await respuestaEpisodio(e, c.id, 'http://127.0.0.1')).status, 404);
});
