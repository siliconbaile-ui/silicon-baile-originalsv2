import { createFileRoute } from '@tanstack/react-router';
import NetworkPage from '@/components/silicon/NetworkPage';
import { headFor, networkSearch } from '@/lib/silicon-data';
export const Route = createFileRoute('/solicitudes')({ head: headFor('Solicitudes'), validateSearch: networkSearch, component: Requests });
function Requests() { return <NetworkPage section="Solicitudes" search={Route.useSearch()} />; }