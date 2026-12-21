import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cargarEscena } from '../src/components/silicon/radio/nave/carga-salon.js';

function entorno() {
  const canvas = new EventTarget(), motor = { current: null }, estados = [];
  const posicion = { x: 5.2, z: -1.5 };
  let montajes = 0, desmontajes = 0, invalidaciones = 0, frenos = 0;
  const modulo = {
    montarSalon(lienzo, opciones, perder) {
      montajes++;
      lienzo.addEventListener('webglcontextlost', perder);
      return {
        posicion, frenar() { frenos++; }, invalidar() { invalidaciones++; },
        eliminar() {
          desmontajes++;
          lienzo.removeEventListener('webglcontextlost', perder);
        },
      };
    },
  };
  const iniciar = (cargar = async () => modulo) => cargarEscena({
    cargar, motor, canvas, estado: vista => estados.push(vista),
  });
  return { iniciar, motor, canvas, estados, modulo,
    recuento: () => [montajes, desmontajes, frenos, invalidaciones] };
}

test('Una importación tardía respeta el mapa y el nuevo intento', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const sala = entorno();
  const espera = Promise.withResolvers();
  const cerrar = sala.iniciar(() => espera.promise);
  t.mock.timers.tick(12000);
  assert.deepEqual(sala.estados, ['demora']);
  cerrar();
  const segundo = sala.iniciar();
  await Promise.resolve();
  espera.resolve(sala.modulo);
  await Promise.resolve();
  assert.deepEqual(sala.estados, ['demora', '3d']);
  segundo();
  assert.deepEqual(sala.recuento(), [1, 1, 0, 0]);
});

test('Rechazo de módulo y fallo de montaje permiten reintentar en el mismo salón', async () => {
  const sala = entorno();
  for (const carga of [async () => { throw Error(); }, async () => ({ montarSalon() { throw Error(); } })]) {
    const cerrar = sala.iniciar(carga);
    await Promise.resolve();
    await Promise.resolve();
    assert.equal(sala.motor.current, null);
    cerrar();
  }
  const cerrar = sala.iniciar();
  await Promise.resolve();
  assert.deepEqual(sala.estados, ['fallo', 'fallo', '3d']);
  cerrar();
});

test('La recuperación de WebGL conserva motor, posición y un único ciclo de dibujo', async () => {
  const sala = entorno();
  const cerrar = sala.iniciar();
  await Promise.resolve();
  const anterior = sala.motor.current;
  const perder = new Event('webglcontextlost', { cancelable:true });
  sala.canvas.dispatchEvent(perder);
  assert.ok(perder.defaultPrevented);
  sala.canvas.dispatchEvent(new Event('webglcontextrestored'));
  sala.canvas.dispatchEvent(new Event('webglcontextrestored'));
  assert.equal(sala.motor.current, anterior);
  assert.deepEqual(anterior.posicion, { x:5.2,z:-1.5 });
  cerrar();
  sala.canvas.dispatchEvent(new Event('webglcontextrestored'));
  assert.deepEqual(sala.estados, ['3d','interrumpido','3d']);
  assert.deepEqual(sala.recuento(), [1, 1, 1, 1]);
});
