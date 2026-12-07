import { createFileRoute } from '@tanstack/react-router';
import RadioStation from '@/components/silicon/RadioStation';
import { headFor } from '@/lib/silicon-data';
export const Route = createFileRoute('/orbital-radio')({ head: headFor('Orbital Radio 24/7'), component: RadioStation });