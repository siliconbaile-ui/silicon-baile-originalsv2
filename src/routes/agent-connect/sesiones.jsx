import { createFileRoute } from '@tanstack/react-router';
import MeetingRoom from '@/components/silicon/MeetingRoom';
import { headFor } from '@/lib/silicon-data';
export const Route = createFileRoute('/agent-connect/sesiones')({ head: headFor('Sesiones próximas'), component: Upcoming });
function Upcoming() { return <MeetingRoom tab="Sesiones próximas" />; }