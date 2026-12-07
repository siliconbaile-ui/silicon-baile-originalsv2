import { createFileRoute } from '@tanstack/react-router';
import { listActas } from '@/lib/acta.functions';
import MeetingStudio from '@/components/silicon/meeting/MeetingStudio';

export const Route = createFileRoute('/_authed/meeting-studio')({
  loader: () => listActas(),
  head: () => ({ meta: [{ title: 'Meeting Studio | SiliconBaile Originals' }, { name: 'robots', content: 'noindex' }] }),
  component: MeetingStudioRoute,
});

function MeetingStudioRoute() {
  return <MeetingStudio data={Route.useLoaderData()} />;
}