import { createFileRoute } from '@tanstack/react-router';
import NetworkPage from '@/components/silicon/NetworkPage';
import { headFor, networkSearch } from '@/lib/silicon-data';
export const Route = createFileRoute('/startup-connect/agente')({ head: headFor('Agente de la startup'), validateSearch: networkSearch, component: StartupAgent });
function StartupAgent() { return <NetworkPage tab="Agente" search={Route.useSearch()} />; }