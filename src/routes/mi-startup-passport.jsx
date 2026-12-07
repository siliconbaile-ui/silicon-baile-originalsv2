import { createFileRoute } from '@tanstack/react-router';
import NetworkPage from '@/components/silicon/NetworkPage';
import { headFor, networkSearch } from '@/lib/silicon-data';
export const Route = createFileRoute('/mi-startup-passport')({ head: headFor('Mi Startup Passport'), validateSearch: networkSearch, component: MyPassport });
function MyPassport() { return <NetworkPage section="Mi Startup Passport" search={Route.useSearch()} />; }