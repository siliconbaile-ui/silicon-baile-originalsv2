import { createFileRoute } from '@tanstack/react-router';
import NetworkPage from '@/components/silicon/NetworkPage';
import { headFor, networkSearch } from '@/lib/silicon-data';
export const Route = createFileRoute('/mis-conexiones')({ head: headFor('Mis conexiones'), validateSearch: networkSearch, component: Connections });
function Connections() { return <NetworkPage section="Mis conexiones" search={Route.useSearch()} />; }