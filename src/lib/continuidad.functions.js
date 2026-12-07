import { createServerFn } from '@tanstack/react-start';
import { requireUser } from '@/lib/auth-middleware';

export const listContinuidad = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(async ({ context }) => {
  if (context.user.role !== 'admin') return { forbidden: true, items: [] };
  const base44 = context.getBase44();
  const records = await base44.entities.ContinuidadRegistro.list('orden', 200);
  const items = await Promise.all(records.map(async item => {
    if (!item.archivo_uri) return item;
    const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: item.archivo_uri, expires_in: 3600 });
    return { ...item, archivo_url: signed_url };
  }));
  return { forbidden: false, items };
});