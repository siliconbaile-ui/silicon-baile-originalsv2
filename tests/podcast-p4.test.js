import { test } from 'node:test';
import assert from 'node:assert/strict';
import { medirMp3, esMasterPodcast } from '../src/lib/podcast-master.js';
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
