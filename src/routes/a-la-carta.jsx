import { createFileRoute } from '@tanstack/react-router';
import PodcastLibrary from '@/components/silicon/PodcastLibrary';
import { headFor } from '@/lib/silicon-data';
export const Route = createFileRoute('/a-la-carta')({ head: headFor('A la carta'), component: PodcastLibrary });