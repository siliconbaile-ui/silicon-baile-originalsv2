import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { test } from 'node:test';
import { ensayarPodcast } from '../scripts/podcast-ensayo.js';

const manifiesto = JSON.parse(await readFile(new URL('./fixtures/podcast-ensayo.json', import.meta.url), 'utf8'));
const raiz = resolve(tmpdir());

async function carpetaPrueba(t) {
  const carpeta = await mkdtemp(join(raiz, 'sb-podcast-qa-'));
  t.after(async () => {
    assert.equal(dirname(resolve(carpeta)), raiz);
    await rm(carpeta, { recursive: true });
  });
  return carpeta;
}

test('POD-05 / QA-56 · guarda progreso y reutiliza bloques sin consumir cupo', async t => {
  const carpeta = await carpetaPrueba(t);
  const primero = await ensayarPodcast(manifiesto, carpeta, { maxBloques: 1 });
  assert.equal(primero.completados, 1);
  assert.deepEqual(primero.cupo, { reservadas: 1, consumidas: 0 });
  const segundo = await ensayarPodcast(manifiesto, carpeta, { maxBloques: 1 });
  assert.equal(segundo.completados, 2);
  assert.equal(segundo.renderizados, 1);
  assert.equal(segundo.reutilizados, 1);
  assert.deepEqual(segundo.cupo, { reservadas: 1, consumidas: 0 });
  assert.equal((await readdir(segundo.trabajo)).includes('entrega.json'), false);
});

test('POD-05 / QA-56 · aborta ante una pauta distinta o un checkpoint dañado', async t => {
  const carpeta = await carpetaPrueba(t);
  const parcial = await ensayarPodcast(manifiesto, carpeta, { maxBloques: 1 });
  const diferente = structuredClone(manifiesto);
  diferente.bloques[0].frecuenciaHz += 1;
  await assert.rejects(ensayarPodcast(diferente, carpeta), /pauta cambió/);
  const bloque = join(parcial.trabajo, 'entrada.checkpoint');
  const bytes = await readFile(bloque);
  bytes[bytes.length - 1] ^= 1;
  await writeFile(bloque, bytes);
  await assert.rejects(ensayarPodcast(manifiesto, carpeta), /huella del bloque/);
  assert.equal((await readdir(parcial.trabajo)).includes('entrega.json'), false);
});

test('POD-05 / QA-56 · FFmpeg reúne y decodifica un máster sin duplicar la entrega', { skip: !process.env.PODCAST_FFMPEG }, async t => {
  const carpeta = await carpetaPrueba(t);
  const binario = process.env.PODCAST_FFMPEG;
  await ensayarPodcast(manifiesto, carpeta, { maxBloques: 1, binario });
  const completado = await ensayarPodcast(manifiesto, carpeta, { binario });
  assert.equal(completado.master.duracionMs, 12000);
  assert.equal(completado.renderizados, 2);
  assert.equal(completado.reutilizados, 1);
  assert.deepEqual(completado.cupo, { reservadas: 0, consumidas: 1 });
  const repetido = await ensayarPodcast(manifiesto, carpeta, { binario });
  assert.deepEqual(repetido.master, completado.master);
  assert.equal(repetido.renderizados, 0);
  assert.equal(repetido.reutilizados, 3);
  assert.deepEqual((await readdir(completado.trabajo)).filter(f => f.endsWith('.mp3')), ['maestro.mp3']);
});

test('POD-05 / QA-56 · un fallo de ensamblaje preserva checkpoints sin registrar entrega', async t => {
  const carpeta = await carpetaPrueba(t);
  const parcial = await ensayarPodcast(manifiesto, carpeta, { maxBloques: 1 });
  await assert.rejects(ensayarPodcast(manifiesto, carpeta, { binario: join(carpeta, 'ffmpeg-ausente') }),
    /FFmpeg no está disponible/);
  const archivos = await readdir(parcial.trabajo);
  assert.equal(archivos.filter(f => f.endsWith('.checkpoint')).length, 3);
  assert.ok(!archivos.includes('entrega.json'));
  assert.ok(!archivos.includes('maestro.mp3'));
});
