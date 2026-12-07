import { createFileRoute } from '@tanstack/react-router';
import { listProgramas } from '@/lib/radio-programas.functions';
import ProgramasPanel from '@/components/silicon/radio-ops/ProgramasPanel';

export const Route = createFileRoute('/_authed/radio-ops/programas')({
  loader: () => listProgramas(),
  head: () => ({ meta: [{ title: 'Programas · Radio Operations Center | SiliconBaile Originals' }, { name: 'robots', content: 'noindex' }] }),
  component: OpsProgramasPage,
});

function OpsProgramasPage() {
  return <ProgramasPanel data={Route.useLoaderData()} />;
}