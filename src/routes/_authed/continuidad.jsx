import { createFileRoute } from '@tanstack/react-router';
import { listContinuidad } from '@/lib/continuidad.functions';
import { listBitacora } from '@/lib/bitacora.functions';
import ContinuityPage from '@/components/silicon/continuity/ContinuityPage';

export const Route = createFileRoute('/_authed/continuidad')({
  loader: async () => {
    const [indice, bitacora] = await Promise.all([listContinuidad(), listBitacora({ data: {} })]);
    return { ...indice, bitacora };
  },
  head: () => ({ meta: [{ title: 'Centro de continuidad | SiliconBaile Originals' }, { name: 'robots', content: 'noindex' }] }),
  component: ContinuityRoute,
});

function ContinuityRoute() {
  return <ContinuityPage data={Route.useLoaderData()} />;
}