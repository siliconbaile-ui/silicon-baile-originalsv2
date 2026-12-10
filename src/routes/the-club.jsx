import { createFileRoute } from '@tanstack/react-router';
import ClubAccessGate from '@/components/silicon/ClubAccessGate';
import { headFor } from '@/lib/silicon-data';
const tabs = { cola: 'Cola de invitados', permisos: 'Permisos' };

export const Route = createFileRoute('/the-club')({
  head: headFor('The Club'),
  validateSearch: search => search.seccion === 'cola' || search.seccion === 'permisos' ? { seccion: search.seccion } : {},
  component: Club,
});

function Club() {
  return <ClubAccessGate tab={tabs[Route.useSearch().seccion]} />;
}
