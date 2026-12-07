import { createFileRoute } from '@tanstack/react-router';
import MeetingRoom from '@/components/silicon/MeetingRoom';
import { headFor } from '@/lib/silicon-data';
export const Route = createFileRoute('/agent-connect/permisos')({ head: headFor('Permisos de la mesa'), component: Permissions });
function Permissions() { return <MeetingRoom tab="Permisos" />; }