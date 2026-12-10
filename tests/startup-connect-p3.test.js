import { test } from 'node:test';
import assert from 'node:assert/strict';
import { vistaDirectorio } from '../src/lib/directorio-vista.js';
import { actualizarSolicitud, cambioSolicitud, contactoCompartido } from '../src/lib/conexion-consentimiento.js';

const ficha = (id, datos = {}) => ({
  id, nombre: 'Acuícola ' + id, pais: 'Chile', sector: 'Mar', etapa: 'Seed', actividad: 'Datos costeros',
  busca: 'Buscamos inversión y un piloto', ...datos,
});

test('STA-02 / QA-32 · combina los filtros de fichas aprobadas y pagina después de filtrar', () => {
  const fichas = Array.from({ length: 15 }, (_, i) => ficha(i + 1));
  fichas.unshift(ficha('mx', { pais: 'México' }), ficha('inv', { busca: 'Alianzas' }),
    ficha('idea', { etapa: 'Idea' }), ficha('salud', { sector: 'Salud' }));
  const filtros = { pais: 'Chile', sector: 'Mar', etapa: 'Seed', interes: 'inversion', q: 'ACUICOLA', pagina: 2 };
  const pagina = vistaDirectorio(fichas, filtros);
  assert.equal(pagina.total, 15);
  assert.equal(pagina.paginas, 2);
  assert.equal(pagina.pagina, 2);
  assert.deepEqual(pagina.items.map(f => f.id), [13, 14, 15]);
  assert.deepEqual(pagina.opciones.pais, ['Chile', 'México']);
});

test('STA-02 / QA-32 · la búsqueda no usa contactos privados y distingue una página vacía', () => {
  const fichas = [ficha('a', { owner_email: 'reserva@test.invalid' })];
  assert.equal(vistaDirectorio(fichas, { q: 'reserva@test.invalid' }).total, 0);
  assert.deepEqual(vistaDirectorio(fichas, { pais: 'Perú', pagina: 999 }).items, []);
  assert.equal(vistaDirectorio(fichas, { pagina: 999 }).pagina, 1);
});

const solicitud = { id: 'qa', de_user_id: 'emisor', para_user_id: 'receptor',
  de_email: 'emisor@test.invalid', para_email: 'receptor@test.invalid', estado: 'pendiente' };
test('STA-04 / QA-34 · roles de solicitud y visibilidad bilateral de contactos', () => {
  assert.equal(cambioSolicitud(solicitud, 'ajeno', 'aceptada'), null);
  assert.equal(cambioSolicitud(solicitud, 'emisor', 'aceptada'), null);
  assert.equal(cambioSolicitud(solicitud, 'receptor', 'retirada'), null);
  assert.deepEqual(cambioSolicitud(solicitud, 'receptor', 'aceptada'), { condicion: 'pendiente', estado: 'aceptada' });
  assert.equal(cambioSolicitud(solicitud, 'emisor', 'retirada')?.estado, 'retirada');
  assert.equal(contactoCompartido(solicitud, 'receptor'), '');
  const aceptada = { ...solicitud, estado: 'aceptada' };
  assert.equal(contactoCompartido(aceptada, 'ajeno'), '');
  assert.equal(contactoCompartido(aceptada, 'emisor'), solicitud.para_email);
  assert.equal(contactoCompartido(aceptada, 'receptor'), solicitud.de_email);
});

test('STA-04 / QA-34 · ambos participantes pueden retirar su consentimiento vigente', () => {
  const aceptada = { ...solicitud, estado: 'aceptada' };
  assert.equal(cambioSolicitud(aceptada, 'ajeno', 'revocar'), null);
  assert.equal(cambioSolicitud(solicitud, 'receptor', 'revocar'), null);
  for (const uid of ['emisor', 'receptor']) {
    assert.deepEqual(cambioSolicitud(aceptada, uid, 'revocar'), { condicion: 'aceptada', estado: 'retirada' });
    assert.equal(contactoCompartido({ ...aceptada, estado: 'retirada' }, uid), '');
  }
});

test('STA-04 / QA-34 · el retiro limpia ambos correos y una aceptación obsoleta no puede reabrirlo', async () => {
  let persistida = { ...solicitud };
  const tabla = { updateMany: async (filtro, data) => {
    if (persistida.id !== filtro.id || persistida.estado !== filtro.estado) return { updated: 0 };
    persistida = { ...persistida, ...data.$set };
    return { updated: 1 };
  } };
  const cuando = '2026-12-10T17:45:00Z';
  const receptor = { id: 'receptor', email: solicitud.para_email };
  assert.equal((await actualizarSolicitud(tabla, solicitud, receptor, 'aceptada', cuando)).estado, 'aceptada');
  const aceptada = persistida;
  assert.equal((await actualizarSolicitud(tabla, aceptada, receptor, 'revocar', cuando)).estado, 'retirada');
  assert.deepEqual([persistida.de_email, persistida.para_email], ['', '']);
  assert.equal(await actualizarSolicitud(tabla, solicitud, receptor, 'aceptada', cuando), null);
  assert.equal(persistida.estado, 'retirada');
});
