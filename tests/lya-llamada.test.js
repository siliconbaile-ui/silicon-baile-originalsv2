import { test } from 'node:test';
import assert from 'node:assert/strict';
import { caracteresLya, formatoAdjuntoLya, MAX_LYA_CARACTERES, turnoLya } from '../src/lib/lya-chat.js';
import { prepararAdjuntoLya } from '../src/lib/lya-adjuntos.js';
import { investigarParallelLya } from '../src/lib/lya-parallel.server.js';
import { emitirPermisoAdjuntoLya, verificarPermisoAdjuntoLya } from '../src/lib/lya-adjunto-permiso.server.js';

test('Lya recibe un solo turno con 20.000 caracteres íntegros, incluidos saltos y Unicode', () => {
  const texto = '🎙\n' + 'á'.repeat(MAX_LYA_CARACTERES - 10) + 'FINAL777';
  assert.equal(caracteresLya(texto), MAX_LYA_CARACTERES);
  assert.deepEqual(turnoLya(texto), { type: 'user_message', text: texto });
  assert.throws(() => turnoLya(texto + 'x'), /20\.000/);
  assert.throws(() => turnoLya(' \n '), /Escribe/);
});

test('el mismo turno enlaza los archivos cargados y no divide el texto', () => {
  const mensaje = turnoLya('¿Cuál es el dato del PDF?\nDime la página.', ['file_a', 'file_b']);
  assert.equal(mensaje.type, 'multimodal_message');
  assert.deepEqual(mensaje.text, { type: 'user_message', text: '¿Cuál es el dato del PDF?\nDime la página.' });
  assert.deepEqual(mensaje.files.map(a => a.file_id), ['file_a', 'file_b']);
  assert.deepEqual(mensaje.file, mensaje.files[0]);
  assert.match(turnoLya('', ['solo']).text.text, /Revisa los adjuntos/);
  assert.throws(() => turnoLya('prueba', ['file/externo']), /vincular/);
  assert.throws(() => turnoLya('prueba', ['1', '2', '3', '4']), /vincular/);
});

test('el Markdown y los subtítulos se preparan como texto para la sesión', async () => {
  const signal = new AbortController().signal;
  const notas = '# Registro\n\n- 1.200 unidades\n- acción ✨';
  const texto = await prepararAdjuntoLya(new File([notas], 'acta.md'), signal);
  assert.equal(texto.type, 'text/plain');
  assert.equal(texto.name, 'acta.md.txt');
  assert.equal(await texto.text(), notas);
  assert.equal(formatoAdjuntoLya(new File(['texto'], 'subtitulos.VTT')).modo, 'texto');
  assert.equal(formatoAdjuntoLya(new File(['video'], 'video.MOV')).modo, 'video');
  assert.equal(formatoAdjuntoLya(new File(['zip'], 'acta.docx')).modo, 'word');
  assert.throws(() => formatoAdjuntoLya(new File(['datos'], 'script.exe')), /incompatible/);
  assert.throws(() => formatoAdjuntoLya({name: 'huge.pdf', size: 9 * 1024 * 1024}), /8 MB/);
  assert.throws(() => formatoAdjuntoLya(new File([], 'vacío.pdf')), /vacío/);

});

test('un permiso de adjuntos solo autoriza su conversación, titular y entorno hasta el vencimiento', async () => {
  const args = { usuario: 'cuenta_a', alcance: 'datos-prueba', clave: 'clave-de-fixture', ahora: 1_800_000_000_000 };
  const { permiso, id } = await emitirPermisoAdjuntoLya({
    ...args, url: 'wss://api.elevenlabs.io/v1/convai/conversation?conversation_id=conv_fixture_12', duracion: 3600,
  });
  assert.equal(await verificarPermisoAdjuntoLya({ ...args, permiso }), id);
  assert.equal(await verificarPermisoAdjuntoLya({ ...args, permiso, usuario: 'cuenta_b' }), null);
  assert.equal(await verificarPermisoAdjuntoLya({ ...args, permiso, alcance: 'app' }), null);
  assert.equal(await verificarPermisoAdjuntoLya({ ...args, permiso: permiso.replace(id, 'conv_fixture_23') }), null);
  assert.equal(await verificarPermisoAdjuntoLya({ ...args, permiso, ahora: args.ahora + 4_500_000 }), null);
});
test('Parallel acota los resultados y extrae solo una fuente pública de la búsqueda', async () => {
  const pdf = 'https://www.almaobservatory.org/informe.pdf';
  const llamadas = [];
  const proveedor = async (url, solicitud) => {
    const ruta = new URL(url).pathname;
    const datos = JSON.parse(solicitud.body);
    llamadas.push({ ruta, datos });
    if (ruta.endsWith('/extract')) return Response.json({ results: [{ url: pdf, excerpts: ['Pasaje del documento.'] }] });
    return Response.json({ results: [
      { url: 'https://127.0.0.1/documento.pdf', title: 'Rechazada' },
      { url: pdf, title: 'Informe de prueba', excerpts: ['Resultado parcial.'] },
      { url: pdf + '#pagina-2', title: 'Duplicada' },
    ] });
  };
  const r = await investigarParallelLya('informe ALMA', 'clave-de-fixture', proveedor);
  assert.deepEqual(llamadas.map(l => l.ruta), ['/v1/search', '/v1/extract']);
  assert.deepEqual(llamadas[1].datos.urls, [pdf]);
  assert.equal(r.fuentes.length, 1);
  assert.equal(r.fuentes[0].tipo, 'documento');
  assert.equal(r.fuentes[0].extracto, 'Pasaje del documento.');
  assert.deepEqual(await investigarParallelLya('ALMA', 'clave-de-fixture', async () => new Response(null, { status: 503 })), { ok: false, estado: 'HTTP 503' });
});
