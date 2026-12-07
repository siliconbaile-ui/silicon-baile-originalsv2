import { createFileRoute } from '@tanstack/react-router';
import NetworkPage from '@/components/silicon/NetworkPage';
import { headFor, networkSearch } from '@/lib/silicon-data';
export const Route = createFileRoute('/startup-connect/conexiones')({ head: headFor('Conexiones de la startup'), validateSearch: networkSearch, component: PassportConnections });
function PassportConnections() { return <NetworkPage tab="Conexiones" search={Route.useSearch()} />; }