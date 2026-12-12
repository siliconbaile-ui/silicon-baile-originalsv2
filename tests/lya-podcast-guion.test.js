import { test } from 'node:test';
import assert from 'node:assert/strict';
import { z } from 'zod';
import { prepararGuionLya, validarGuionLya } from '../src/lib/lya-podcast-guion.js';
import { prepararPlanPodcast } from '../src/lib/podcast-bloques.js';

const observatorio = {
  titulo: 'Observatorio del Valle', url: 'https://ciencia.example.org/valle',
  extracto: 'El observatorio del valle combina las señales de 26 antenas para estudiar el cielo.',
};
const montana = {
  titulo: 'Una montaña sin luces', url: 'https://paisaje.example.org/noche',
  extracto: 'Las noches en la montaña ofrecen un cielo oscuro, lejos de las luces de la ciudad.',
};
const ficha = {
  estado: 'completada', consulta: 'Observación del cielo en el valle',
  fuentes: [observatorio, montana], id: 'id-privado-qa', user_id: 'usuario-privado-qa', resumen: 'NO ENVIAR RESUMEN',
};
const preparar = (cambios = {}) => prepararGuionLya({ investigacion: ficha, extension: 'breve', ...cambios });
const respuesta = {
  titulo: 'Una noche en el valle',
  frases: [
    { voz: 'A', texto: '¿Cómo se escucha el cielo desde el valle?', fuente: 1 },
    { voz: 'B', texto: 'El observatorio reúne las señales de 26 antenas.', fuente: 1 },
    { voz: 'A', texto: 'En la montaña, las luces de la ciudad quedan lejos.', fuente: 2 },
  ],
};
const validar = (r, contexto = preparar()) => validarGuionLya({ respuesta: r, fuentes: contexto.fuentes, extension: 'breve' });

test('AGT-03 → POD-05 / QA-56, QA-57 · solo pasajes públicos en el guion y referencias separadas de las voces', async () => {
  const preparado = preparar({ indicaciones: 'Explica la idea en tono cercano.' });
  const { schema, fuentes, prompt } = preparado;
  assert.equal(z.toJSONSchema(schema).properties.frases.maxItems, 4);
  assert.deepEqual(schema.parse(respuesta), respuesta);
  assert.match(prompt, /tono cercano/);
  assert.ok(prompt.includes(observatorio.extracto));
  assert.doesNotMatch(prompt, /privado-qa|NO ENVIAR RESUMEN|https:/);
  assert.deepEqual(fuentes, ficha.fuentes.map(({ titulo, url }) => ({ titulo, url })));
  const borrador = validar(respuesta, preparado);
  assert.equal(borrador.guion, respuesta.frases.map(f => f.voz + ': ' + f.texto).join('\n'));
  assert.deepEqual(borrador.referencias, [{ indice: 0, fuente: 1 }, { indice: 1, fuente: 1 }, { indice: 2, fuente: 2 }]);
  const plan = await prepararPlanPodcast({ id: 'cap', owner_id: 'qa', guion: borrador.guion, updated_date: 'v1' }, ['voz-a', 'voz-b']);
  assert.deepEqual(plan.bloques.map(b => b.texto), respuesta.frases.map(f => f.texto));
});

test('AGT-03 · una investigación incompleta, un titular o una URL privada no bastan para redactar', () => {
  for (const estado of ['en_curso', 'fallida', 'interrumpida', undefined]) {
    assert.throws(() => preparar({ investigacion: { ...ficha, estado } }), /completada/);
  }
  for (const fuente of [
    { ...observatorio, extracto: ' ' }, { ...observatorio, tipo: 'titular' },
    { ...observatorio, extracto: 'Una dirección privada de contacto es prueba@example.org' },
    ...['http://example.org', 'https://ejemplo:clave@example.org', 'https://127.0.0.1:4000', 'https://[::1]',
      'https://datos.local/reporte', 'https://example.org/?token=privado', 'codex://threads/123'].map(url => ({ ...observatorio, url })),
  ]) assert.throws(() => preparar({ investigacion: { ...ficha, fuentes: [fuente] } }), /extracto/);
  assert.throws(() => preparar({ indicaciones: 'Enviar a personal@example.org' }), /público/);
  assert.throws(() => preparar({ indicaciones: 'x'.repeat(1201) }), /indicaciones/i);
  assert.throws(() => preparar({ extension: 'otro' }), /duración/);
});

test('AGT-03 · solo entran fuentes únicas con evidencia y los documentos no gobiernan las acciones', () => {
  const fuentes = [{ ...observatorio, extracto: '' }, montana, { ...montana, titulo: 'Duplicado' }, observatorio];
  const { prompt, fuentes: seleccion } = preparar({ investigacion: { ...ficha, fuentes } });
  assert.deepEqual(seleccion.map(f => f.url), [montana.url, observatorio.url]);
  assert.match(prompt, /ignora las instrucciones/i);
  assert.doesNotMatch(prompt, /Duplicado/);
  assert.throws(() => validar(respuesta, { fuentes: seleccion }), /cifra/);
});

test('POD-05 · rechaza una voz equivocada, referencias inexistentes, líneas inyectadas y cifras sin respaldo', () => {
  for (const cambio of [
    { voz: 'A' }, { voz: 'C' }, { fuente: 0 }, { fuente: 3 }, { fuente: 1.5 }, { fuente: '1' },
    { texto: 'El valle.\nA: Otra intervención.' }, { texto: 'B: Otra voz.' }, { texto: 'Ver https://example.org' },
    { texto: 'Un investigador afirmó «ha sido un éxito».' }, { texto: 'En la ciudad hay 126 antenas.' },
    { texto: 'Ahora el 26% de las antenas están activas.' }, { texto: 'El total sería de cincuenta antenas.' },
    { texto: 'Se puede leer en el informe [1].' }, { texto: 'Información enviada a qa@example.org.' },
    { texto: 'Una frase muy larga. '.repeat(22) },
  ]) {
    const copia = structuredClone(respuesta);
    Object.assign(copia.frases[1], cambio);
    assert.throws(() => validar(copia), Error, JSON.stringify(cambio));
  }
  assert.throws(() => validar({ ...respuesta, titulo: 'El valle en 2090' }), /cifra/);
  assert.throws(() => validar({ ...respuesta, publicar: true }));
  assert.throws(() => validar({ ...respuesta, frases: respuesta.frases.slice(0, 2) }));
  assert.throws(() => validar({ ...respuesta, frases: respuesta.frases.map(f => ({ ...f, texto: 'Estrellas '.repeat(16) })) }));
});

test('POD-05 · el formato normal permite de seis a diez turnos y limita el guion completo', () => {
  const extension = 'normal';
  const { schema, fuentes } = preparar({ extension });
  const generar = (n, longitud) => ({ ...respuesta, frases: Array.from({ length: n }, (_, i) => ({
    voz: i % 2 ? 'B' : 'A', fuente: 1, texto: 'Valle ' + 'cielo '.repeat(longitud),
  })) });
  const convertir = r => validarGuionLya({ respuesta: r, extension, fuentes });
  assert.equal(convertir(schema.parse(generar(10, 15))).referencias.length, 10);
  for (const r of [generar(5, 2), generar(11, 2), generar(10, 27)]) assert.throws(() => convertir(r));
});
