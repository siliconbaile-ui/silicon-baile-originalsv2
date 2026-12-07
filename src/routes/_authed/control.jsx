import { createFileRoute } from '@tanstack/react-router';
import { listComponentes } from '@/lib/control.functions';
import ControlPanel from '@/components/silicon/control/ControlPanel';

export const Route = createFileRoute('/_authed/control')({
  validateSearch: search => ({ vista: search.vista === 'todos' ? 'todos' : undefined }),
  loader: () => listComponentes(),
  head: () => ({ meta: [{ title: 'Control interno | SiliconBaile Originals' }, { name: 'robots', content: 'noindex' }] }),
  component: ControlPage,
});

function ControlPage() {
  return <ControlPanel data={Route.useLoaderData()} vista={Route.useSearch().vista ?? 'bloqueados'} />;
}