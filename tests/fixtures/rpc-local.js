import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import assert from 'node:assert/strict';

export async function resolverRpc(...funciones) {
  const carpeta = 'dist/server/assets';
  const nombre = (await readdir(carpeta)).find(f => /server-fn-resolver.*\.js$/.test(f));
  assert.ok(nombre, 'Se necesita npm run build.');
  const codigo = await readFile(join(carpeta, nombre), 'utf8');
  const ids = new Map([...codigo.matchAll(/["']([0-9a-f]+)["']:\s*\{\s*functionName:\s*["'](\w+)_createServerFn_handler["']/g)]
    .map(([, id, funcion]) => [funcion, id]));
  return Object.fromEntries(funciones.map(funcion => {
    assert.ok(ids.has(funcion), 'La compilación debe exponer ' + funcion);
    return [funcion, '/_serverFn/' + ids.get(funcion)];
  }));
}
