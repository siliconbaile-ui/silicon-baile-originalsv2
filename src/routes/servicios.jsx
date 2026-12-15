import { createFileRoute } from '@tanstack/react-router';
import Servicios from '@/components/silicon/comercial/Servicios';
import { headFor } from '@/lib/silicon-data';
export const Route=createFileRoute('/servicios')({head:headFor('Servicios y cotización'),component:Servicios});

