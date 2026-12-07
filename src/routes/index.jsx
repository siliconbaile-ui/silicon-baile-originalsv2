import { createFileRoute } from '@tanstack/react-router';
import NetworkPage from '@/components/silicon/NetworkPage';
import { headFor, networkSearch } from '@/lib/silicon-data';
export const Route = createFileRoute('/')({ head: headFor('Startup Connect'), validateSearch: networkSearch, component: Directory });
function Directory() { return <NetworkPage search={Route.useSearch()} />; }