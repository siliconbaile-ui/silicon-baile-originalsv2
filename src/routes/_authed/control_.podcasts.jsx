import { createFileRoute } from '@tanstack/react-router';
import { listProduccion } from '@/lib/podcast.functions';
import ProduccionPanel from '@/components/silicon/podcast/ProduccionPanel';

export const Route = createFileRoute('/_authed/control_/podcasts')({
  loader: () => listProduccion(),
  head: () => ({ meta: [{ title: 'Producción de capítulos | SiliconBaile Originals' }, { name: 'robots', content: 'noindex' }] }),
  component: ProduccionPage,
});

function ProduccionPage() {
  return <ProduccionPanel data={Route.useLoaderData()} />;
}