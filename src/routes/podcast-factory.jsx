import { createFileRoute } from '@tanstack/react-router';
import { headFor } from '@/lib/silicon-data';
import PodcastFactory from '@/components/silicon/podcast/PodcastFactory';

export const Route = createFileRoute('/podcast-factory')({ head: headFor('Podcast Factory'), component: PodcastFactory });