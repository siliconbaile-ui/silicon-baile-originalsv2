import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useAuth } from '@/lib/AuthContext';
import { getMiRed } from '@/lib/conexiones.functions';

// The signed-in user's approved card and their real connection requests, sent and received.
export default function useMiRed() {
  const { user, isLoadingAuth } = useAuth();
  const load = useServerFn(getMiRed);
  const client = useQueryClient();
  const query = useQuery({ queryKey: ['mi-red', user?.id], queryFn: () => load(), enabled: !!user });
  return { user, isLoadingAuth, query, refresh: () => client.invalidateQueries({ queryKey: ['mi-red'] }) };
}