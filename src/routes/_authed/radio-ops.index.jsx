import { createFileRoute } from '@tanstack/react-router';
import { getOpsResumen } from '@/lib/radio-ops.functions';
import OpsOverview from '@/components/silicon/radio-ops/OpsOverview';

export const Route = createFileRoute('/_authed/radio-ops/')({
  loader: () => getOpsResumen(),
  head: () => ({ meta: [{ title: 'Radio Operations Center | SiliconBaile Originals' }, { name: 'robots', content: 'noindex' }] }),
  component: OpsSaludPage,
});

function OpsSaludPage() {
  return <OpsOverview data={Route.useLoaderData()} />;
}