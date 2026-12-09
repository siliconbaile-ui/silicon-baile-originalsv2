import { createServerFn } from '@tanstack/react-start';
import { secrets } from 'base44:runtime';
import { requireUser } from '@/lib/auth-middleware';
import { assertAdmin } from '@/lib/admin.server';
import { probarConexionAura } from '@/lib/neo4j-aura.server';

const estaConfigurada = values => values.every(value => typeof value === 'string' && value.trim());

export const estadoNeo4jAura = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(({ context }) => {
  assertAdmin(context);
  const values = [
    secrets.get('NEO4J_URI'),
    secrets.get('NEO4J_DATABASE'),
    secrets.get('NEO4J_USERNAME'),
    secrets.get('NEO4J_PASSWORD'),
  ];
  return { configurada: estaConfigurada(values) };
});

export const comprobarNeo4jAura = createServerFn({ method: 'POST' }).middleware([requireUser]).handler(async ({ context }) => {
  assertAdmin(context);
  const credentials = {
    uri: secrets.get('NEO4J_URI'),
    database: secrets.get('NEO4J_DATABASE'),
    username: secrets.get('NEO4J_USERNAME'),
    password: secrets.get('NEO4J_PASSWORD'),
  };
  if (!estaConfigurada(Object.values(credentials))) return { configurada: false, conectada: false };
  return { configurada: true, conectada: await probarConexionAura(credentials) };
});
