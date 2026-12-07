import { createFileRoute } from '@tanstack/react-router';
import { listComponentes } from '@/lib/control.functions';
import { ESTADO_KEYS } from '@/lib/control-estados';
import ControlPanel from '@/components/silicon/control/ControlPanel';

export const Route = createFileRoute('/_authed/control')({
  validateSearch: search => ({ estado: search.estado === 'todos' || ESTADO_KEYS.includes(search.estado) ? search.estado : undefined }),
  loader: () => listComponentes(),
  head: () => ({ meta: [{ title: 'Control interno | SiliconBaile Originals' }, { name: 'robots', content: 'noindex' }] }),
  component: ControlPage,
});

function ControlPage() {
  return <ControlPanel data={Route.useLoaderData()} estado={Route.useSearch().estado ?? 'bloqueado'} />;
}