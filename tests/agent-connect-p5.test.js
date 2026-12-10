import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  aportesConsentidos, conciliarRetiroAporte, FINALIDAD_APORTE, filtrarMensajesAgentConnectPublicados,
  prepararAportesAgentConnect, SALA_AGENT_CONNECT, sesionAgentConnectAura,
} from '../src/lib/agent-connect-aportes.js';
import { VERSION_CONSENTIMIENTO_MENSAJE_AGENT_CONNECT as VERSION } from '../src/lib/agent-connect-consentimiento.js';

function tabla(filas) {
  const coincide = (fila, filtro) => Object.entries(filtro).every(([clave, valor]) =>
    valor?.$in ? valor.$in.includes(fila[clave]) : fila[clave] === valor);
  return {
    async filter(filtro) { return filas.filter(f => coincide(f, filtro)).map(f => ({ ...f })); },
    async updateMany(filtro, { $set }) {
      const coinciden = filas.filter(f => coincide(f, filtro));
      coinciden.forEach(f => Object.assign(f, $set));
      return { updated: coinciden.length };
    },
  };
}

function registro(id, userId, extra = {}) {
  return {
    id: 'fila-' + id, mensaje_id: id, user_id: userId, passport_id: 'ficha-' + userId,
    consentimiento_id: 'permiso-' + id, sala_id: SALA_AGENT_CONNECT, estado_publicacion: 'publicado',
    startup: 'Startup ' + userId, texto: 'Aporte confirmado ' + id, ...extra,
  };
}

const permiso = mensaje => ({
  id: mensaje.consentimiento_id, user_id: mensaje.user_id, passport_id: mensaje.passport_id,
  mensaje_id: mensaje.mensaje_id, aceptado: true, version: VERSION, finalidad: FINALIDAD_APORTE,
});
const nodo = mensaje => ({ id: mensaje.mensaje_id, userId: mensaje.user_id, texto: 'texto antiguo del grafo' });

test('QA-57: la mesa y Lya validan titular, aporte, ficha y versión del consentimiento', async () => {
  const valido = registro('valido', 'cuenta-a');
  const deOtro = registro('autor-distinto', 'cuenta-b');
  const desactualizado = registro('version', 'cuenta-b');
  const oculto = registro('oculto', 'cuenta-a', { estado_publicacion: 'borrado_pendiente' });
  const sinConsentimiento = registro('ausente', 'cuenta-a');
  const filas = [valido, deOtro, desactualizado, oculto, sinConsentimiento];
  const entities = {
    MensajeAgentConnect: tabla(filas),
    ConsentimientoAgentConnect: tabla([
      permiso(valido), { ...permiso(deOtro), user_id: 'cuenta-a' },
      { ...permiso(desactualizado), version: 'previa' }, permiso(oculto),
    ]),
  };
  assert.deepEqual(await aportesConsentidos(entities, filas.filter(f => f.estado_publicacion === 'publicado')), [valido]);
  const mensajes = await filtrarMensajesAgentConnectPublicados(entities, filas.map(nodo));
  assert.deepEqual(mensajes.map(m => [m.id, m.texto]), [['valido', valido.texto]]);
  assert.deepEqual(await filtrarMensajesAgentConnectPublicados(entities, [{ ...nodo(valido), userId: 'cuenta-b' }]), []);
});

test('QA-57: el contexto omite la lectura sin opt-in y las pruebas consultan una sesión propia', async () => {
  const aporte = registro('saludo', 'cuenta-a');
  const entities = { MensajeAgentConnect: tabla([aporte]), ConsentimientoAgentConnect: tabla([permiso(aporte)]) };
  const sesiones = [];
  const leer = async sesion => { sesiones.push(sesion); return [nodo(aporte)]; };
  const sesion = sesionAgentConnectAura(true);
  assert.notEqual(sesion, sesionAgentConnectAura(false));
  assert.deepEqual(await prepararAportesAgentConnect({ permitido: false, leer, entities, sesion }), []);
  assert.deepEqual(sesiones, []);
  const contexto = await prepararAportesAgentConnect({ permitido: true, leer, entities, sesion });
  assert.deepEqual(sesiones, [sesion]);
  assert.equal(contexto[0].texto, aporte.texto);
  assert.equal(await prepararAportesAgentConnect({ permitido: true, leer: async () => null, entities, sesion }), null);
});

test('QA-57: retiro inmediato aun con caída de Aura, reintento y segunda cuenta sin el aporte', async () => {
  const aporte = registro('retirar', 'cuenta-a');
  const tablaAportes = tabla([{ ...aporte }]);
  const entities = { MensajeAgentConnect: tablaAportes, ConsentimientoAgentConnect: tabla([permiso(aporte)]) };
  const lecturaOtraCuenta = () => filtrarMensajesAgentConnectPublicados(entities, [nodo(aporte)]);
  assert.equal((await lecturaOtraCuenta()).length, 1);
  assert.deepEqual(await tablaAportes.filter({ id: aporte.id, user_id: 'cuenta-b' }), []);
  const fueraDeLinea = async () => {
    assert.deepEqual(await lecturaOtraCuenta(), []);
    const [fila] = await tablaAportes.filter({ id: aporte.id });
    assert.equal(fila.texto, '');
    return false;
  };
  assert.deepEqual(await conciliarRetiroAporte(tablaAportes, aporte, { borrar: fueraDeLinea }), { borrado: false, id: 'retirar' });
  const [pendiente] = await tablaAportes.filter({ id: aporte.id, user_id: 'cuenta-a' });
  assert.equal(pendiente.estado_publicacion, 'borrado_pendiente');
  assert.deepEqual(await conciliarRetiroAporte(tablaAportes, aporte, { borrar: () => assert.fail('El formulario anterior no debe repetir la transición') }), { borrado: false, id: 'retirar' });
  await conciliarRetiroAporte(tablaAportes, pendiente, { borrar: async () => true, reintentar: true });
  const [borrado] = await tablaAportes.filter({ id: aporte.id });
  assert.equal(borrado.estado_publicacion, 'borrado');
  assert.deepEqual(await lecturaOtraCuenta(), []);
  assert.deepEqual(await conciliarRetiroAporte(tablaAportes, borrado, {
    borrar: () => assert.fail('Un borrado confirmado no vuelve a ejecutar Aura'),
    reintentar: true,
  }), { borrado: true, id: 'retirar' });
});
