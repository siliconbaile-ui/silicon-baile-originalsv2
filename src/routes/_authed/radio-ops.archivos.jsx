import { createFileRoute } from '@tanstack/react-router';
import { listArchivos } from '@/lib/radio-archivos.functions';
import ArchivosPanel from '@/components/silicon/radio-ops/ArchivosPanel';

export const Route = createFileRoute('/_authed/radio-ops/archivos')({
  loader: () => listArchivos(),
  head: () => ({ meta: [{ title: 'Archivos originales · Radio Operations Center | SiliconBaile Originals' }, { name: 'robots', content: 'noindex' }] }),
  component: OpsArchivosPage,
});

function OpsArchivosPage() {
  return <ArchivosPanel data={Route.useLoaderData()} />;
}