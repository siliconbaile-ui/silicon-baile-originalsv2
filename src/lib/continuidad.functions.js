import { createServerFn } from '@tanstack/react-start';
import { requireUser } from '@/lib/auth-middleware';

export const listContinuidad = createServerFn({ method: 'GET' }).middleware([requireUser]).handler(async ({ context }) => {
  if (context.user.role !== 'admin') return { forbidden: true, items: [] };
  const items = await context.getBase44().entities.ContinuidadRegistro.list('orden', 200);
  return { forbidden: false, items };
});