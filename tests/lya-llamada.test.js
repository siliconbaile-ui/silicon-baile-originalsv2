import { compararPerfilQA, inspeccionarLya, NOMBRE_ENSAYO, VOZ_ENSAYO } from '../src/lib/lya-perfil-qa.js';
import { responderHerramientaLya } from '../src/lib/lya-turno-herramienta.js';
import { LYA_TOOL } from '../src/lib/lya-tools.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { caracteresLya, formatoAdjuntoLya, MAX_LYA_CARACTERES, turnoLya } from '../src/lib/lya-chat.js';
import { prepararAdjuntoLya } from '../src/lib/lya-adjuntos.js';
import { emitirPermisoAdjuntoLya, verificarPermisoAdjuntoLya } from '../src/lib/lya-adjunto-permiso.server.js';
import { aislarAudio, avisarActividadVoz, enviarMuestraVoz, reproducirVoz, volverAlMicrofono } from '../src/lib/agent-audio.js';

function llamadaDeEstudio(enabled = true) {
  const pista = { enabled, readyState: 'live' };
  const tramas = [], sonidos = [];
  const sesion = {
    listo: true, abort: new AbortController(),
    mic: { stream: { getAudioTracks: () => [pista] } },
    altavoz: { callar: () => sonidos.push('parar'), reproducir: valor => sonidos.push(valor) },
    ws: { readyState: 1, send: raw => tramas.push(JSON.parse(raw)) },
  };
  return { sesion, pista, tramas, sonidos };
}

test('QA-56 · escuchar sin colgar corta la cola de voz y sustituye el PCM pendiente por silencio', () => {
  const { sesion, pista, tramas, sonidos } = llamadaDeEstudio();
  const muestra = Uint8Array.of(1, 2, 3, 4).buffer;
  reproducirVoz(sesion, 'saludo');
  enviarMuestraVoz(sesion, muestra);
  const id = aislarAudio(sesion);
  assert.ok(id);
  assert.equal(pista.enabled, false);
  assert.equal(aislarAudio(sesion), id);
  reproducirVoz(sesion, 'durante el podcast');
  enviarMuestraVoz(sesion, muestra);
  assert.equal(volverAlMicrofono(sesion, id), true);
  assert.equal(pista.enabled, true);
  reproducirVoz(sesion, 'retorno');
  enviarMuestraVoz(sesion, muestra);
  assert.deepEqual(sonidos, ['saludo', 'parar', 'retorno']);
  assert.deepEqual(tramas, [
    { user_audio_chunk: 'AQIDBA==' }, { type: 'user_activity' },
    { user_audio_chunk: 'AAAAAA==' }, { user_audio_chunk: 'AQIDBA==' },
  ]);
});

test('QA-56 · preservar silencio manual, sin reactivar pistas finalizadas ni controles de otra escucha', () => {
  const { sesion, pista } = llamadaDeEstudio(false);
  const anterior = aislarAudio(sesion);
  assert.equal(volverAlMicrofono(sesion, anterior), true);
  assert.equal(pista.enabled, false);
  pista.enabled = true;
  const actual = aislarAudio(sesion);
  assert.equal(volverAlMicrofono(sesion, anterior), false);
  assert.equal(pista.enabled, false);
  pista.readyState = 'ended';
  assert.equal(volverAlMicrofono(sesion, actual), true);
  assert.equal(pista.enabled, false);
});

test('QA-57 · actividad real limitada a un aviso por cinco segundos y sin audio tras un cierre', () => {
  for (const cerrar of [s => s.abort.abort(), s => { s.ws.readyState = 3; }]) {
    const { sesion, tramas, pista, sonidos } = llamadaDeEstudio();
    const id = aislarAudio(sesion);
    const inicio = sesion.actividad;
    avisarActividadVoz(sesion, inicio + 4999);
    assert.equal(tramas.length, 1);
    avisarActividadVoz(sesion, inicio + 5000);
    cerrar(sesion);
    avisarActividadVoz(sesion, inicio + 10000);
    assert.equal(aislarAudio(sesion), null);
    assert.equal(volverAlMicrofono(sesion, id), false);
    enviarMuestraVoz(sesion, new ArrayBuffer(8));
    reproducirVoz(sesion, 'no debe sonar');
    assert.equal(pista.enabled, false);
    assert.deepEqual(sonidos, ['parar']);
    assert.deepEqual(tramas, [{ type: 'user_activity' }, { type: 'user_activity' }]);
  }
});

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

test('V1/V2 · el perfil de Lya requiere su voz original, agente privado, archivos y modelos de referencia', () => {
  assert.equal(VOZ_ENSAYO, 'Zd4IDDMASsg4bR4owiSg');
  const voz = { voice_id: VOZ_ENSAYO, name: 'Lya Mundaca Humana' };
  const agente = {
    name: NOMBRE_ENSAYO, platform_settings: { auth: { enable_auth: true } },
    conversation_config: {
      tts: { voice_id: VOZ_ENSAYO, model_id: 'eleven_flash_v2_5' },
      agent: { prompt: { llm: 'gemini-2.5-flash', tool_ids: ['a', 'b', 'c'] } },
      conversation: { file_input: { enabled: true } },
    },
  };
  assert.equal(compararPerfilQA(voz, agente).listo, true);
  assert.equal(compararPerfilQA(voz, null).listo, false);
  assert.equal(compararPerfilQA(null, agente).listo, false);
  for (const cambiar of [
    a => { a.name = 'principal'; },
    a => { a.platform_settings.auth.enable_auth = false; },
    a => { a.platform_settings.overrides = { conversation_config_override: { tts: { voice_id: true } } }; },
    a => { a.conversation_config.tts.voice_id = 'anterior'; },
    a => { a.conversation_config.agent.prompt.llm = 'experimental'; },
    a => { a.conversation_config.conversation.file_input.enabled = false; },
    a => { a.conversation_config.agent.prompt.tool_ids.pop(); },
  ]) {
    const otro = structuredClone(agente);
    cambiar(otro);
    assert.equal(compararPerfilQA(voz, otro).listo, false);
  }
});

test('Lya · un perfil existente incompatible no se trata como ausente ni se modifica', async () => {
  const existente = { name: NOMBRE_ENSAYO, agent_id: 'uno' };
  const lista = { agents: [existente], has_more: false, next_cursor: '123' };
  const consultar = async (ruta, opciones) => {
    assert.equal(opciones.method ?? 'GET', 'GET');
    if (ruta.startsWith('/v1/voices/')) return { voice_id: VOZ_ENSAYO };
    if (ruta.includes('?search=')) return lista;
    return existente;
  };
  const resultado = await inspeccionarLya(consultar);
  assert.equal(resultado.id, null);
  assert.equal(resultado.ausente, false);
  lista.agents.push({ ...existente, agent_id: 'dos' });
  await assert.rejects(inspeccionarLya(consultar), /único perfil/);
  lista.agents = [];
  lista.has_more = true;
  await assert.rejects(inspeccionarLya(consultar), /único perfil/);
  lista.has_more = false;
  assert.equal((await inspeccionarLya(consultar)).ausente, true);
});

function prepararLectura(t) {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const tramas = [], consultas = [], fuentes = [];
  const lectura = Promise.withResolvers();
  const llamada = {
    abort: new AbortController(), herramientas: true, lecturaDiferida: true, usos: 0,
    ws: { readyState: 1, send: raw => tramas.push(JSON.parse(raw)) },
  };
  const actual = { sesion: llamada };
  const ejecutar = (id = 'prueba', nombre = LYA_TOOL.web) => responderHerramientaLya(llamada, {
    tool_call_id: id, tool_name: nombre, parameters: { consulta: 'Observatorio ALMA' },
  }, {
    vigente: () => actual.sesion === llamada,
    ejecutar: ({ data }) => { consultas.push(data); return lectura.promise; },
    mostrarFuentes: datos => fuentes.push(datos), actividad: () => {},
  });
  return { llamada, actual, consultas, tramas, fuentes, ejecutar, lectura };
}

const publicacion = { ok: true, consultado_en: '2026-12-11', fuentes: [
  { titulo: 'ALMA', tipo: 'documento', fuente: 'Ejemplo', url: 'https://example.org/alma', extracto: 'Prueba de 16 km.' },
] };

test('B3 · 12 segundos, un acuse y un único contexto, incluso con el mismo evento antes y después', async t => {
  const { ejecutar, consultas, tramas, fuentes, lectura } = prepararLectura(t);
  const respuesta = ejecutar();
  await ejecutar();
  t.mock.timers.tick(899);
  assert.equal(tramas.length, 0);
  t.mock.timers.tick(1);
  assert.equal(JSON.parse(tramas[0].result).status, 'in_progress');
  assert.equal(tramas[0].tool_call_id, 'prueba');
  t.mock.timers.tick(11_100);
  lectura.resolve(publicacion);
  await respuesta;
  await ejecutar();
  assert.equal(consultas.length, 1);
  assert.equal(consultas[0].lecturaDiferida, true);
  assert.deepEqual(tramas.map(m => m.type), ['client_tool_result', 'contextual_update']);
  assert.ok(tramas[1].text.includes(JSON.parse(tramas[0].result).job_id));
  assert.match(tramas[1].text, /16 km/);
  assert.match(tramas[1].text, /example.org/);
  assert.match(tramas[1].text, /unidades y períodos/);
  assert.equal(fuentes.length, 1);
});

test('B3 · respuesta rápida sin actualización adicional ni reejecución', async t => {
  const { ejecutar, consultas, tramas, lectura } = prepararLectura(t);
  const fin = ejecutar();
  lectura.resolve(publicacion);
  await fin;
  await ejecutar();
  t.mock.timers.tick(15000);
  assert.equal(consultas.length, 1);
  assert.deepEqual(tramas.map(m => m.type), ['client_tool_result']);
  assert.deepEqual(JSON.parse(tramas[0].result), { ...publicacion, revision: null });
});

for (const corte of ['colgar', 'cambiar de cuenta', 'cerrar socket', 'retirar permiso']) {
  test('B3 · descartar la evidencia al ' + corte, async t => {
    const { llamada, actual, ejecutar, tramas, fuentes, lectura } = prepararLectura(t);
    const fin = ejecutar();
    t.mock.timers.tick(8000);
    if (corte === 'colgar') llamada.abort.abort();
    if (corte === 'cambiar de cuenta') actual.sesion = {};
    if (corte === 'cerrar socket') llamada.ws.readyState = 3;
    if (corte === 'retirar permiso') llamada.herramientas = false;
    lectura.resolve(publicacion);
    await fin;
    assert.equal(fuentes.length, 0);
    assert.deepEqual(tramas.map(m => m.type), ['client_tool_result']);
  });
}

test('B3 · fallo tardío sin datos ni segundo resultado de herramienta', async t => {
  const { ejecutar, tramas, lectura } = prepararLectura(t);
  const fin = ejecutar();
  t.mock.timers.tick(12000);
  lectura.reject(new Error('detalle interno'));
  await fin;
  assert.deepEqual(tramas.map(m => m.type), ['client_tool_result', 'contextual_update']);
  assert.match(tramas[1].text, /sin_evidencia/);
  assert.doesNotMatch(tramas[1].text, /detalle interno/);
});

test('B3 · distinguir una contradicción de unidad de dos distancias equivalentes', async t => {
  const { ejecutar, tramas, lectura } = prepararLectura(t);
  const fin = ejecutar('distancia');
  const a = { extracto: 'Línea de base máxima de 16 km.' };
  const b = { extracto: 'La línea de base máxima es de 16000 metros.' };
  const fuentes = [a, b];
  lectura.resolve({ ok: true, fuentes });
  await fin;
  assert.equal(JSON.parse(tramas[0].result).revision, null);
  fuentes[1] = { extracto: 'Línea de base máxima de 16 m.' };
  await ejecutar('distancia-2');
  assert.match(JSON.parse(tramas[1].result).revision, /Pendiente de revisión técnica/);
});

test('B3 · una operación numérica nunca utiliza la vía diferida de investigación', async t => {
  const { ejecutar, tramas, consultas, lectura } = prepararLectura(t);
  const fin = ejecutar('calculo', LYA_TOOL.numeros);
  t.mock.timers.tick(1200);
  assert.equal(tramas.length, 0);
  assert.equal(consultas[0].lecturaDiferida, undefined);
  lectura.resolve({ ok: true, resultado: 20 });
  await fin;
  assert.deepEqual(tramas.map(m => m.type), ['client_tool_result']);
});
