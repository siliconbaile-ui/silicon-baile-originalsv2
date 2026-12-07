import { createFileRoute } from '@tanstack/react-router';
import { listEventos } from '@/lib/radio-eventos.functions';
import EventosPanel from '@/components/silicon/radio-ops/EventosPanel';

export const Route = createFileRoute('/_authed/radio-ops/contingencias')({
  loader: () => listEventos(),
  head: () => ({ meta: [{ title: 'Emisiones y contingencias · Radio Operations Center | SiliconBaile Originals' }, { name: 'robots', content: 'noindex' }] }),
  component: OpsEventosPage,
});

function OpsEventosPage() {
  return <EventosPanel data={Route.useLoaderData()} />;
}