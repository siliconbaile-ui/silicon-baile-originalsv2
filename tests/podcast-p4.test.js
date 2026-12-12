import { test } from 'node:test';
import assert from 'node:assert/strict';
import { medirMp3, esMasterPodcast } from '../src/lib/podcast-master.js';
import { ensamblarPodcast, estadoPlanPodcast, prepararPlanPodcast, separarGuion } from '../src/lib/podcast-bloques.js';
import { cotizarPodcast, escucharFrase, generarFrase, montarFrases, recuperarFrase } from '../src/lib/podcast-bloques.server.js';
import { editaPodcast, revisaPodcast, estadoPodcastPublicado, aplicarRevisionPodcast } from '../src/lib/podcast-editorial.js';

const trama = Buffer.alloc(417);
trama.set([0xff, 0xfb, 0x90, 0xc0]);
const audio = Buffer.concat(Array.from({ length: 100 }, () => trama));
const archivo = { derechos: 'autorizado', mime: 'audio/mpeg', tamano_bytes: audio.length,
  duracion_seg: 100 * 1152 / 44100, sha256: 'f'.repeat(64) };
const capitulo = { id: 'qa', estado: 'en_revision', owner_id: 'titular', version: 4, archivo_id: 'master',
  updated_date: '2026-12-10T18:00:00.000Z', aprobado_en: '2026-12-10T17:35:00.000Z' };

test('POD-05 / QA-38 · mide muestras y tolera las etiquetas ID3 sin sumar aire ficticio', () => {
  const etiqueta = Buffer.alloc(14);
  etiqueta.set([0x49, 0x44, 0x33, 4, 0, 0, 0, 0, 0, 4]);
  const final = Buffer.alloc(128);
  final.write('TAG');
  assert.equal(medirMp3(audio), archivo.duracion_seg);
  assert.equal(medirMp3(Buffer.concat([etiqueta, audio, final])), archivo.duracion_seg);
  assert.equal(esMasterPodcast(archivo), true);
  assert.equal(esMasterPodcast({ ...archivo, duracion_seg: 0 }), false);
  assert.equal(esMasterPodcast({ ...archivo, derechos: 'denegado' }), false);
});

test('POD-05 / QA-38 · rechaza archivos sin tramas completas y otra frecuencia dentro de un máster', () => {
  const muestra = Buffer.from(audio);
  muestra[419] = 0x94;
  for (const medio of [Buffer.alloc(900), audio.subarray(0, -1), trama, muestra]) {
    assert.throws(() => medirMp3(medio), /MP3/);
  }
});

test('POD-03 / QA-37 · se congela una versión en revisión y solo decide el titular que la vio', () => {
  assert.equal(editaPodcast(capitulo), false);
  assert.equal(editaPodcast({ ...capitulo, estado: 'cambios_pedidos' }), true);
  assert.equal(revisaPodcast(capitulo, 'titular', 4, capitulo.updated_date), true);
  assert.equal(revisaPodcast(capitulo, 'otro', 4, capitulo.updated_date), false);
  assert.equal(revisaPodcast(capitulo, 'titular', 3, capitulo.updated_date), false);
  assert.equal(revisaPodcast(capitulo, 'titular', 4, '2026-12-09T18:00:00.000Z'), false);
});

test('POD-06 / QA-38 · retirada exige publicación y el titular no publica su propia aprobación', () => {
  assert.equal(estadoPodcastPublicado(capitulo, 'editor', false), null);
  const aprobado = { ...capitulo, estado: 'aprobado' };
  assert.equal(estadoPodcastPublicado(aprobado, 'titular', true), null);
  assert.equal(estadoPodcastPublicado({ ...aprobado, aprobado_en: '' }, 'editor', true), null);
  assert.equal(estadoPodcastPublicado(aprobado, 'editor', true), 'publicado');
  assert.equal(estadoPodcastPublicado({ ...aprobado, estado: 'publicado' }, 'editor', false), 'aprobado');
});

test('POD-03 / QA-38 · la escritura condicional excluye las decisiones tardías', async () => {
  let persistido = { ...capitulo };
  const tabla = { updateMany: async (filtro, { $set }) => {
    if (Object.entries(filtro).some(([k, v]) => persistido[k] !== v)) return { updated: 0 };
    persistido = { ...persistido, ...$set };
    return { updated: 1 };
  } };
  assert.equal(await aplicarRevisionPodcast(tabla, capitulo, { estado: 'aprobado' }), true);
  assert.equal(await aplicarRevisionPodcast(tabla, capitulo, { estado: 'cambios_pedidos' }), false);
  assert.equal(persistido.estado, 'aprobado');
});

test('POD-05 / QA-56 · identificación de cada voz, línea repetida, alcance y revisión', async () => {
  const c = { ...capitulo, guion: 'A: Primer turno.\r\n\n B: Segundo turno.\nPrimer turno.' };
  assert.deepEqual(separarGuion(c.guion).map(b => b.voz), ['A', 'B', 'A']);
  const p = await prepararPlanPodcast(c, ['v1', 'v2']);
  assert.equal(p.bloques[0].huella, p.bloques[2].huella);
  assert.equal(estadoPlanPodcast(p, new Map(), 300).caracteres, 'Primer turno.Segundo turno.'.length);
  const otro = await prepararPlanPodcast({ ...c, updated_date: 'nueva' }, ['v1', 'v2']);
  assert.notEqual(p.plan, otro.plan);
  assert.deepEqual(p.bloques, otro.bloques);
  const otraVoz = await prepararPlanPodcast(c, ['v1', 'v3']);
  assert.notEqual(p.bloques[1].huella, otraVoz.bloques[1].huella);
  assert.equal(p.bloques[2].huella, otraVoz.bloques[2].huella);
  const otraCuenta = await prepararPlanPodcast({ ...c, owner_id: 'otro' }, ['v1', 'v2']);
  assert.notEqual(otraCuenta.bloques[0].huella, p.bloques[0].huella);
  await assert.rejects(prepararPlanPodcast(c, ['igual', 'igual']), /distintas/);
  for (const guion of ['una', 'A: \nB: X', 'A: primera\nA: otra', 'X'.repeat(2001) + '\nY', 'Z\n'.repeat(201)]) {
    await assert.rejects(prepararPlanPodcast({ ...c, guion }, ['v1', 'v2']));
  }
});

test('POD-05 / QA-56 · montaje MPEG sin etiquetas intermedias ni duración de otro bloque', () => {
  const id3 = Buffer.from([73, 68, 51, 4, 0, 0, 0, 0, 0, 0]);
  const info = Buffer.from(trama);
  info.write('Info', 21);
  const original = Buffer.concat([id3, info, audio]);
  const master = ensamblarPodcast([original, original, audio]);
  assert.deepEqual(Buffer.from(master), Buffer.concat([audio, audio, audio]));
  assert.equal(medirMp3(master), 300 * 1152 / 44100);
  assert.throws(() => ensamblarPodcast([audio, original.subarray(0, -1)]), /MP3/);
  const estereo = Buffer.from(audio);
  for (let i = 3; i < estereo.length; i += 417) estereo[i] = 0x40;
  assert.throws(() => ensamblarPodcast([audio, estereo]), /canales/);
});

function estudioSimulado(t) {
  const c = { ...capitulo, estado: 'en_produccion', guion: 'A: Una introducción.\nB: Primera versión.\nA: Cierre.', titulo: 'Ensayo', startup_nombre: 'QA' };
  const reservas = [], archivos = [], objetos = new Map(), peticiones = [];
  const coincide = (r, filtro) => Object.entries(filtro).every(([k, v]) => v?.$in ? v.$in.includes(r[k]) : v === r[k]);
  const buscar = filas => async filtro => structuredClone(filas.filter(r => coincide(r, filtro)));
  const escenario = { c, archivos, reservas, peticiones, objetos, llamadas: [] };
  const sr = {
    entities: {
      CapituloPodcast: { get: async () => ({ ...c }), list: async () => [c] },
      ConsumoProveedor: {
        filter: buscar(reservas),
        upsert: async ([fila]) => {
          const previa = reservas.find(r => r.referencia === fila.referencia);
          if (!previa) reservas.push({ ...fila, id: 'r' + reservas.length, updated_date: 'pendiente' });
          else Object.assign(previa, fila);
        },
        updateMany: async (filtro, { $set }) => {
          const fila = reservas.find(r => coincide(r, filtro));
          if (fila) Object.assign(fila, $set, { updated_date: 'reservado' });
          return { updated: fila ? 1 : 0 };
        },
        update: async (id, datos) => Object.assign(reservas.find(r => r.id === id), datos),
      },
      ArchivoAudio: {
        filter: buscar(archivos),
        create: async datos => {
          archivos.push({ ...datos, id: 'a' + archivos.length });
          return archivos.at(-1);
        },
      },
    },
    integrations: { Core: {
      UploadPrivateFile: async ({ file }) => {
        objetos.set(file.name, new Uint8Array(await file.arrayBuffer()));
        return { file_uri: file.name };
      },
      CreateFileSignedUrl: async ({ file_uri }) => ({ signed_url: 'https://audio.invalid/' + file_uri }),
    } },
    clave: () => 'simulada', voces: async () => [{ id: 'v1' }, { id: 'v2' }],
    uso: async () => reservas.reduce((n, r) => n + r.unidades, 0),
  };
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (url.startsWith('https://audio.invalid/')) return new Response(objetos.get(new URL(url).pathname.slice(1)));
    const destino = new URL(url);
    escenario.llamadas.push({ url: destino, metodo: init.method || 'GET', redirect: init.redirect });
    if (destino.pathname === '/v1/history') {
      return Response.json({ history: escenario.historial }, { status: escenario.codigoLista || 200 });
    }
    if (destino.pathname.startsWith('/v1/history/')) {
      return new Response(audio, { status: escenario.codigoAudio || 200 });
    }
    peticiones.push({ voz: new URL(url).pathname.split('/').pop(), ...JSON.parse(init.body) });
    if (escenario.cortar) throw new Error('Corte de red después del envío');
    const muestra = Buffer.from(audio);
    muestra[60] = peticiones.length;
    return new Response(muestra, { headers: { 'request-id': 'solicitud-' + peticiones.length } });
  });
  const cotizar = async () => {
    const entrada = { id: c.id, revision: c.updated_date, voces: ['v1', 'v2'] };
    const resumen = await cotizarPodcast(sr, entrada);
    return { entrada: { ...entrada, plan: resumen.plan }, resumen };
  };
  const generar = (entrada, indice) => generarFrase(sr, { ...entrada, indice, aceptado: true }, 'ensayo');
  return { ...escenario, escenario, sr, cotizar, generar };
}

test('POD-05 / QA-56 · tres frases, dos voces y corrección central con solo una nueva síntesis', async t => {
  const { c, sr, peticiones, archivos, cotizar, generar } = estudioSimulado(t);
  const { entrada } = await cotizar();
  for (const i of [0, 1, 2]) assert.equal((await generar(entrada, i)).estado, 'listo');
  const primero = await montarFrases(sr, entrada, 'ensayo');
  assert.deepEqual(peticiones.map(p => p.voz), ['v1', 'v2', 'v1']);
  assert.deepEqual(await montarFrases(sr, entrada, 'ensayo'), primero);
  assert.equal(archivos.length, 4);
  c.guion = c.guion.replace('Primera versión.', 'Frase corregida.');
  c.updated_date = 'nueva';
  await assert.rejects(generar(entrada, 1), /cambió/);
  const correccion = await cotizar();
  assert.equal(correccion.resumen.caracteres, 'Frase corregida.'.length);
  assert.deepEqual(correccion.resumen.bloques.map(b => b.estado), ['listo', 'pendiente', 'listo']);
  await assert.rejects(montarFrases(sr, correccion.entrada, 'ensayo'), /pendiente/);
  for (const i of [0, 1, 2]) assert.equal((await generar(correccion.entrada, i)).reutilizado, i !== 1);
  const segundo = await montarFrases(sr, correccion.entrada, 'ensayo');
  assert.equal(peticiones.length, 4);
  assert.equal(peticiones.at(-1).text, 'Frase corregida.');
  assert.notEqual(primero.sha256, segundo.sha256);
  assert.ok(archivos.every(a => a.derechos === 'sin_verificar' && !a.en_catalogo));
  assert.equal(c.estado, 'en_produccion');
  assert.equal(c.archivo_id, 'master');
});

test('POD-05 / QA-56 · corte ambiguo y envío duplicado no repiten la síntesis', async t => {
  const { escenario, peticiones, cotizar, generar, reservas } = estudioSimulado(t);
  escenario.cortar = true;
  const { entrada } = await cotizar();
  const resultados = await Promise.all([generar(entrada, 0), generar(entrada, 0)]);
  assert.ok(resultados.every(r => r.estado === 'revisar'));
  assert.equal((await generar(entrada, 0)).estado, 'revisar');
  assert.equal((await cotizar()).resumen.bloques[0].estado, 'revisar');
  assert.equal(peticiones.length, 1);
  assert.equal(reservas.length, 1);
});

test('POD-05 / QA-56 · rechazo de voz ajena, saldo agotado, permiso ausente y audio corrupto', async t => {
  const { sr, peticiones, cotizar, generar, objetos } = estudioSimulado(t);
  const { entrada } = await cotizar();
  await assert.rejects(cotizarPodcast(sr, { ...entrada, plan: undefined, voces: ['v1', 'ajena'] }), /disponibles/);
  await assert.rejects(generarFrase(sr, { ...entrada, indice: 0 }, 'ensayo'), /Confirma/);
  await assert.rejects(generarFrase({ ...sr, uso: async () => 60000 }, { ...entrada, indice: 0, aceptado: true }, 'ensayo'), /saldo/);
  await assert.rejects(generar({ ...entrada, plan: 'f'.repeat(64) }, 0), /cambió/);
  assert.equal(peticiones.length, 0);
  for (const i of [0, 1, 2]) await generar(entrada, i);
  objetos.values().next().value[64] ^= 1;
  await assert.rejects(montarFrases(sr, entrada, 'ensayo'), /pendiente/);
});

test('POD-05 / QA-56 · escuchar una frase exige la versión vigente y no gasta caracteres', async t => {
  const { c, sr, peticiones, cotizar, generar } = estudioSimulado(t);
  const { entrada } = await cotizar();
  const datos = { ...entrada, indice: 1 };
  await assert.rejects(escucharFrase(sr, datos), /pendiente/);
  const generado = await generar(entrada, 1);
  const muestra = await escucharFrase(sr, datos);
  assert.equal(muestra.sha256, generado.sha256);
  assert.ok(muestra.url.startsWith('https://audio.invalid/'));
  assert.deepEqual(Object.keys(muestra).sort(), ['duracion_seg', 'sha256', 'url']);
  await assert.rejects(escucharFrase(sr, { ...datos, indice: 0 }), /pendiente/);
  await assert.rejects(escucharFrase(sr, { ...datos, voces: ['v2', 'v1'] }), /cambió/);
  c.updated_date = 'otra';
  await assert.rejects(escucharFrase(sr, datos), /cambió/);
  assert.equal(peticiones.length, 1);
});

async function prepararHistorial(t) {
  const qa = estudioSimulado(t);
  const { escenario, sr, cotizar, generar, reservas } = qa;
  escenario.cortar = true;
  const { entrada } = await cotizar();
  const resultado = await generar(entrada, 1);
  assert.equal(resultado.estado, 'revisar');
  assert.equal(resultado.fase, 'síntesis');
  const item = {
    history_item_id: 'parte-dos', request_id: 'solicitud-dos', text: 'Primera versión.',
    voice_id: 'v2', model_id: 'eleven_multilingual_v2', date_unix: Math.floor(Date.parse(reservas[0].momento) / 1000),
  };
  escenario.historial = [item];
  const recuperar = () => recuperarFrase(sr, { ...entrada, indice: 1 }, 'ensayo');
  return { ...qa, entrada, recuperar, item, resultado };
}

test('POD-05 / QA-56 · una solicitud conocida no admite otra grabación ni una reserva previa al envío', async t => {
  const { recuperar, reservas, escenario } = await prepararHistorial(t);
  reservas[0].detalle += ' · solicitud=distinta';
  assert.deepEqual(await recuperar(), { estado: 'revisar', fase: 'sin_coincidencia' });
  const n = escenario.llamadas.length;
  reservas[0].detalle = 'P4 · revisar · cupo';
  await assert.rejects(recuperar(), /conciliación/);
  assert.equal(escenario.llamadas.length, n);
});

test('POD-05 / QA-56 · recupera la frase exacta desde el historial sin otra síntesis ni otro cargo', async t => {
  const { escenario, entrada, peticiones, recuperar, generar, item, reservas, archivos, resultado, cotizar } = await prepararHistorial(t);
  escenario.historial.unshift({ ...item, history_item_id: 'descartada', voice_id: 'v1' });
  const recuperada = await recuperar();
  assert.deepEqual(recuperada, { estado: 'listo', huella: resultado.huella, sha256: archivos[0].sha256, reutilizado: true });
  assert.equal(archivos[0].derechos, 'sin_verificar');
  assert.equal(archivos[0].en_catalogo, false);
  assert.equal(reservas[0].archivo_id, archivos[0].id);
  assert.equal(reservas[0].unidades, item.text.length);
  assert.match(reservas[0].detalle, /recuperado.*solicitud-dos/);
  assert.equal((await cotizar()).resumen.bloques[1].estado, 'listo');
  assert.deepEqual(await generar(entrada, 1), recuperada);
  await assert.rejects(recuperar(), /conciliación/);
  assert.equal(peticiones.length, 1);
  assert.equal(reservas.length, 1);
  assert.equal(archivos.length, 1);
  const llamadas = escenario.llamadas;
  assert.deepEqual(llamadas.map(p => [p.metodo, p.redirect, p.url.pathname]), [
    ['POST', 'manual', '/v1/text-to-speech/v2'],
    ['GET', 'manual', '/v1/history'],
    ['GET', 'manual', '/v1/history/parte-dos/audio'],
  ]);
  assert.equal(llamadas[1].url.searchParams.get('voice_id'), 'v2');
  assert.equal(llamadas[1].url.searchParams.get('model_id'), item.model_id);
  assert.ok(!llamadas[1].url.searchParams.has('text'));
});

test('POD-05 / QA-56 · un historial ambiguo o incompatible no descarga audio ni reintenta la voz', async t => {
  const { escenario, recuperar, item, peticiones, generar, entrada, reservas, archivos } = await prepararHistorial(t);
  escenario.historial = [item, { ...item, history_item_id: 'segunda-coincidencia' }];
  assert.deepEqual(await recuperar(), { estado: 'revisar', fase: 'ambiguo' });
  escenario.historial = [
    { ...item, voice_id: 'otra' }, { ...item, model_id: 'otro' }, { ...item, text: 'Otra frase' },
    { ...item, date_unix: item.date_unix - 121 }, { ...item, history_item_id: '../incorrecta' },
  ];
  assert.deepEqual(await recuperar(), { estado: 'revisar', fase: 'sin_coincidencia' });
  assert.equal((await generar(entrada, 1)).estado, 'revisar');
  assert.equal(escenario.llamadas.length, 3);
  assert.equal(peticiones.length, 1);
  assert.equal(archivos.length, 0);
  assert.equal(reservas[0].archivo_id, undefined);
});

test('POD-05 / QA-56 · rechazo del historial, descarga y redirección mantienen la reserva sin reenviar', async t => {
  const { escenario, recuperar, reservas, archivos, generar, entrada, peticiones } = await prepararHistorial(t);
  escenario.codigoLista = 403;
  assert.deepEqual(await recuperar(), { estado: 'revisar', fase: 'historial', codigo: 403 });
  escenario.codigoLista = 200;
  escenario.codigoAudio = 401;
  assert.deepEqual(await recuperar(), { estado: 'revisar', fase: 'descarga', codigo: 401 });
  escenario.codigoAudio = 302;
  assert.deepEqual(await recuperar(), { estado: 'revisar', fase: 'descarga', codigo: 302 });
  assert.ok(escenario.llamadas.every(p => p.redirect === 'manual' && p.url.origin === 'https://api.elevenlabs.io'));
  assert.equal((await generar(entrada, 1)).estado, 'revisar');
  assert.equal(peticiones.length, 1);
  assert.equal(archivos.length, 0);
  assert.equal(reservas[0].archivo_id, undefined);
});

test('POD-05 / QA-56 · no consulta el historial de una versión obsoleta o sin reserva válida', async t => {
  const { escenario, recuperar, reservas, c } = await prepararHistorial(t);
  reservas[0].unidades += 1;
  await assert.rejects(recuperar(), /conciliación/);
  reservas[0].unidades -= 1;
  c.updated_date = 'otra';
  await assert.rejects(recuperar(), /cambió/);
  assert.equal(escenario.llamadas.length, 1);
});
