import { createFileRoute } from '@tanstack/react-router';
import { listActas } from '@/lib/acta.functions';
import { listarReunionesStudio } from '@/lib/reuniones-studio.functions';
import MeetingStudio from '@/components/silicon/meeting/MeetingStudio';

export const Route = createFileRoute('/_authed/meeting-studio')({
  loader: async () => {
    const [actas, reuniones] = await Promise.all([listActas(), listarReunionesStudio()]);
    return { ...actas, reuniones };
  },
  head: () => ({ meta: [{ title: 'Meeting Studio | SiliconBaile Originals' }, { name: 'robots', content: 'noindex' }] }),
  component: MeetingStudioRoute,
});

function MeetingStudioRoute() {
  return <MeetingStudio data={Route.useLoaderData()} />;
}
