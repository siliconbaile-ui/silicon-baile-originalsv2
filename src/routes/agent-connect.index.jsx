import { createFileRoute } from '@tanstack/react-router';
import MeetingRoom from '@/components/silicon/MeetingRoom';
import { headFor } from '@/lib/silicon-data';
export const Route = createFileRoute('/agent-connect/')({
  head: headFor('Agent Connect'),
  validateSearch: ({ espacio }) => espacio === 'mesa' ? { espacio } : {},
  component: Sala,
});

function Sala() {
  const { espacio } = Route.useSearch();
  return <MeetingRoom mesa={espacio === 'mesa'} />;
}
