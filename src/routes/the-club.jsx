import { createFileRoute } from '@tanstack/react-router';
import MeetingRoom from '@/components/silicon/MeetingRoom';
import { headFor } from '@/lib/silicon-data';
export const Route = createFileRoute('/the-club')({ head: headFor('The Club'), component: Club });
function Club() { return <MeetingRoom club />; }