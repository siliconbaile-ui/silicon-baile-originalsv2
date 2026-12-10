import { createFileRoute } from '@tanstack/react-router';
import ClubAccessGate from '@/components/silicon/ClubAccessGate';
import { headFor } from '@/lib/silicon-data';
export const Route = createFileRoute('/the-club')({ head: headFor('The Club'), component: Club });
function Club() { return <ClubAccessGate />; }
