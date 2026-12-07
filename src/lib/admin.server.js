import { setResponseStatus } from '@tanstack/react-start/server';

export function assertAdmin(context) {
  if (context.user?.role === 'admin') return;
  setResponseStatus(403);
  throw Object.assign(new Error('Solo la administración de SiliconBaile puede hacer esto.'), { status: 403 });
}
export const firma = user => user.full_name || user.email;
export const ahoraIso = () => new Date().toISOString();