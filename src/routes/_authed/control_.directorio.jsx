import { createFileRoute } from '@tanstack/react-router';
import { listRevision } from '@/lib/conexiones.functions';
import DirectorioRevision from '@/components/silicon/connect/DirectorioRevision';

export const Route = createFileRoute('/_authed/control_/directorio')({
  loader: () => listRevision(),
  head: () => ({ meta: [{ title: 'Revisión del directorio | SiliconBaile Originals' }, { name: 'robots', content: 'noindex' }] }),
  component: RevisionPage,
});

function RevisionPage() {
  return <DirectorioRevision data={Route.useLoaderData()} />;
}