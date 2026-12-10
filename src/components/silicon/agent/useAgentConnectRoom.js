import { useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { useAuth } from '@/lib/AuthContext';
import { obtenerSalaAgentConnect } from '@/lib/agent-connect.functions';

export default function useAgentConnectRoom() {
  const { user } = useAuth();
  const cargar = useServerFn(obtenerSalaAgentConnect);
  return useQuery({
    queryKey: ['agent-connect-room', user?.id],
    queryFn: () => cargar(),
    enabled: !!user,
    refetchInterval: 5000,
  });
}
