import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useAuth } from '@/lib/AuthContext';
import { obtenerSalaClub } from '@/lib/club.functions';

export default function useClubRoom() {
  const { user } = useAuth();
  const cargar = useServerFn(obtenerSalaClub);
  return useQuery({
    queryKey: ['club-room', user?.id],
    queryFn: () => cargar(),
    enabled: !!user,
    refetchInterval: 5000,
  });
}
