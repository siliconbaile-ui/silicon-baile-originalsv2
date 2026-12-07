import { createFileRoute } from '@tanstack/react-router';
import NetworkPage from '@/components/silicon/NetworkPage';
import { headFor, networkSearch } from '@/lib/silicon-data';
export const Route = createFileRoute('/startup-connect/capitulo')({ head: headFor('Capítulo de la startup'), validateSearch: networkSearch, component: Chapter });
function Chapter() { return <NetworkPage tab="Capítulo" search={Route.useSearch()} />; }