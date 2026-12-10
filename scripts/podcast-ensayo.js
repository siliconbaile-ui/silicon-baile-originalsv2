import { execFile } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { link, mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { pathToFileURL } from 'node:url';
import { parseArgs, promisify } from 'node:util';
import { z } from 'zod';
import { medirMp3 } from '../src/lib/podcast-master.js';

const ejecutar = promisify(execFile);
const TASA = 16_000;
const HUELLA_BYTES = 32;
const TOPE_MS = 30 * 60_000;
const identificador = z.string().regex(/^[a-z0-9][a-z0-9-]{0,60}$/);
const pauta = z.strictObject({
  modo: z.literal('ensayo'),
  capitulo: identificador,
  version: z.number().int().min(1).max(999999),
  bloques: z.array(z.strictObject({
    id: identificador,
    frecuenciaHz: z.number().int().min(100).max(1600),
    duracionMs: z.number().int().min(250).max(300_000),
  })).min(1).max(48),
}).superRefine(({ bloques }, ctx) => {
  if (new Set(bloques.map(b => b.id)).size !== bloques.length) {
    ctx.addIssue({ code: 'custom', path: ['bloques'], message: 'Un ID por bloque.' });
  }
  if (bloques.reduce((total, b) => total + b.duracionMs, 0) > TOPE_MS) {
    ctx.addIssue({ code: 'custom', path: ['bloques'], message: 'La pauta admite hasta 30 minutos.' });
  }
});
const huella = bytes => createHash('sha256').update(bytes).digest();

async function leerSiExiste(path) {
  try { return await readFile(path); }
  catch (error) { if (error.code !== 'ENOENT') throw error; return null; }
}

async function enlazarUnaVez(temporal, destino) {
  try { await link(temporal, destino); return true; }
  catch (error) { if (error.code !== 'EEXIST') throw error; return false; }
}

async function guardarUnaVez(destino, bytes) {
  const temporal = destino + '.' + randomUUID() + '.tmp';
  await writeFile(temporal, bytes, { flag: 'wx' });
  try { return await enlazarUnaVez(temporal, destino); }
  finally { await unlink(temporal); }
}

const muestrasDe = bloque => bloque.duracionMs * TASA / 1000;

function sintetizar(bloque) {
  const muestras = muestrasDe(bloque);
  const pcm = Buffer.alloc(muestras * 2);
  const rampa = TASA / 50;
  const fase = 2 * Math.PI * bloque.frecuenciaHz / TASA;
  for (let i = 0; i < muestras; i += 1) {
    const envolvente = Math.min(1, i / rampa, (muestras - 1 - i) / rampa);
    pcm.writeInt16LE(Math.round(6300 * envolvente * Math.sin(i * fase)), i * 2);
  }
  return Buffer.concat([huella(pcm), pcm]);
}

function verificarBloque(bloque, checkpoint) {
  if (!checkpoint || checkpoint.length !== HUELLA_BYTES + muestrasDe(bloque) * 2) {
    throw new Error('Checkpoint incompleto del bloque ' + bloque.id + '.');
  }
  const pcm = checkpoint.subarray(HUELLA_BYTES);
  if (!huella(pcm).equals(checkpoint.subarray(0, HUELLA_BYTES))) {
    throw new Error('No coincide la huella del bloque ' + bloque.id + '.');
  }
  return pcm;
}

async function ffmpeg(binario, argumentos) {
  try { return (await ejecutar(binario, ['-hide_banner', '-loglevel', 'error', '-nostdin', ...argumentos], { timeout: 180_000 })).stdout; }
  catch (error) {
    if (error.code === 'ENOENT') throw new Error('FFmpeg no está disponible. Define PODCAST_FFMPEG o agrégalo a PATH.');
    throw new Error('FFmpeg no pudo validar o ensamblar el máster.', { cause: error });
  }
}

export async function ensayarPodcast(manifiesto, carpeta, { maxBloques = 48, binario = 'ffmpeg' } = {}) {
  const plan = pauta.parse(manifiesto);
  if (!Number.isInteger(maxBloques) || maxBloques < 1 || maxBloques > 48) throw new Error('El límite es de 1 a 48 bloques.');
  const id = plan.capitulo + '-v' + plan.version;
  const trabajo = join(resolve(carpeta), id);
  await mkdir(trabajo, { recursive: true });
  const bytesPlan = Buffer.from(JSON.stringify(plan));
  const planPath = join(trabajo, 'pauta.json');
  if (!await guardarUnaVez(planPath, bytesPlan) && !(await readFile(planPath)).equals(bytesPlan)) {
    throw new Error('La pauta cambió. Usa una versión distinta para conservar los checkpoints anteriores.');
  }

  const blocPath = bloque => join(trabajo, bloque.id + '.checkpoint');
  const resultadoPath = join(trabajo, 'entrega.json');
  const masterPath = join(trabajo, 'maestro.mp3');
  const shaPauta = huella(bytesPlan).toString('hex');
  let renderizados = 0;
  let reutilizados = 0;
  const bloques = [];
  for (const bloque of plan.bloques) {
    const path = blocPath(bloque);
    let checkpoint = await leerSiExiste(path);
    if (checkpoint) reutilizados += 1;
    else {
      if (renderizados >= maxBloques) {
        return { id, trabajo, estado: 'en_progreso', shaPauta, renderizados, reutilizados,
          completados: bloques.length, total: plan.bloques.length, cupo: { reservadas: 1, consumidas: 0 } };
      }
      if (await guardarUnaVez(path, sintetizar(bloque))) renderizados += 1;
      else reutilizados += 1;
      checkpoint = await readFile(path);
    }
    verificarBloque(bloque, checkpoint);
    bloques.push({ id: bloque.id, sha256: checkpoint.subarray(0, HUELLA_BYTES).toString('hex'), muestras: muestrasDe(bloque) });
  }

  const previa = await leerSiExiste(resultadoPath);
  if (previa) {
    const entrega = JSON.parse(previa);
    const master = await readFile(masterPath);
    if (entrega.shaPauta !== shaPauta || entrega.master.sha256 !== huella(master).toString('hex')
      || JSON.stringify(entrega.bloques) !== JSON.stringify(bloques)) {
      throw new Error('El máster o sus checkpoints ya no coinciden con la entrega validada.');
    }
    return { ...entrega, trabajo, renderizados, reutilizados };
  }

  const esperadoMs = bloques.reduce((total, b) => total + b.muestras, 0) / TASA * 1000;
  const temporalPcm = join(trabajo, randomUUID() + '.pcm.tmp');
  const temporalMp3 = join(trabajo, randomUUID() + '.mp3.tmp');
  try {
    async function* segmentos() {
      for (const bloque of plan.bloques) yield verificarBloque(bloque, await readFile(blocPath(bloque)));
    }
    await pipeline(Readable.from(segmentos()), createWriteStream(temporalPcm, { flags: 'wx' }));
    await ffmpeg(binario, ['-f', 's16le', '-ar', String(TASA), '-ac', '1', '-i', temporalPcm,
      '-map_metadata', '-1', '-bitexact', '-ac', '1', '-ar', '44100', '-c:a', 'libmp3lame', '-b:a', '128k', '-f', 'mp3', temporalMp3]);
    const master = await readFile(temporalMp3);
    const duracionTramasMs = Math.round(medirMp3(master) * 1000);
    const avance = await ffmpeg(binario, ['-xerror', '-f', 'mp3', '-i', temporalMp3,
      '-map', '0:a:0', '-nostats', '-progress', 'pipe:1', '-f', 'null', '-']);
    const duracionMs = Math.round(Number([...avance.matchAll(/^out_time_us=(\d+)\r?$/gm)].at(-1)?.[1]) / 1000);
    if (!Number.isFinite(duracionMs) || Math.abs(duracionMs - esperadoMs) > 100) {
      throw new Error('La duración decodificada no coincide con el PCM de los bloques.');
    }
    if (!await enlazarUnaVez(temporalMp3, masterPath) && !(await readFile(masterPath)).equals(master)) {
      throw new Error('Ya existe un máster distinto para esta versión.');
    }


    const entrega = { id, estado: 'verificado', shaPauta, bloques,
      master: { archivo: 'maestro.mp3', sha256: huella(master).toString('hex'), bytes: master.length, duracionMs, duracionTramasMs },
      cupo: { reservadas: 0, consumidas: 1 } };
    await guardarUnaVez(resultadoPath, Buffer.from(JSON.stringify(entrega, null, 2)));
    return { ...entrega, trabajo, renderizados, reutilizados };
  } finally {
    await Promise.allSettled([unlink(temporalPcm), unlink(temporalMp3)]);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const { values, positionals } = parseArgs({ allowPositionals: true, options: { 'max-bloques': { type: 'string' } } });
    if (positionals.length !== 2) throw new Error('Indica el manifiesto de ensayo y una carpeta de salida.');
    const [archivo, carpeta] = positionals;
    const manifiesto = JSON.parse(await readFile(archivo, 'utf8'));
    const resultado = await ensayarPodcast(manifiesto, carpeta, {
      maxBloques: values['max-bloques'] ? Number(values['max-bloques']) : 48,
      binario: process.env.PODCAST_FFMPEG || 'ffmpeg',
    });
    console.log(JSON.stringify(resultado, null, 2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
