import { createFileRoute } from '@tanstack/react-router';
import { getSenal } from '@/lib/radio-senal.functions';
import SenalPanel from '@/components/silicon/radio-ops/SenalPanel';

export const Route = createFileRoute('/_authed/radio-ops/senal')({
  loader: () => getSenal(),
  head: () => ({ meta: [{ title: 'Señal · Radio Operations Center | SiliconBaile Originals' }, { name: 'robots', content: 'noindex' }] }),
  component: OpsSenalPage,
});

function OpsSenalPage() {
  return <SenalPanel data={Route.useLoaderData()} />;
}