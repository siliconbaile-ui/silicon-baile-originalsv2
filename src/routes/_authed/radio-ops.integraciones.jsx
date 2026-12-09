import { createFileRoute } from '@tanstack/react-router';
import { estadoNeo4jAura } from '@/lib/neo4j-aura.functions';
import Neo4jAuraPanel from '@/components/silicon/radio-ops/Neo4jAuraPanel';

export const Route = createFileRoute('/_authed/radio-ops/integraciones')({
  loader: () => estadoNeo4jAura(),
  head: () => ({ meta: [{ title: 'Integraciones · Radio Operations Center | SiliconBaile Originals' }, { name: 'robots', content: 'noindex' }] }),
  component: IntegracionesPage,
});

function IntegracionesPage() {
  return <div className="grid gap-5"><Neo4jAuraPanel data={Route.useLoaderData()} /></div>;
}
