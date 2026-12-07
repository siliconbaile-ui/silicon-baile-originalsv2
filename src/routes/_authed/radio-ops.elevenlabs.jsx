import { createFileRoute } from '@tanstack/react-router';
import { estadoElevenLabs } from '@/lib/elevenlabs.functions';
import ElevenLabsPanel from '@/components/silicon/elevenlabs/ElevenLabsPanel';

export const Route = createFileRoute('/_authed/radio-ops/elevenlabs')({
  loader: () => estadoElevenLabs(),
  head: () => ({ meta: [{ title: 'ElevenLabs · Radio Operations Center | SiliconBaile Originals' }, { name: 'robots', content: 'noindex' }] }),
  component: ElevenLabsPage,
});

function ElevenLabsPage() {
  return <ElevenLabsPanel data={Route.useLoaderData()} />;
}