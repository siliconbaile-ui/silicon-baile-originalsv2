import { KeyRound } from 'lucide-react';
import OpsForbidden from '@/components/silicon/radio-ops/OpsForbidden';
import ConsumoResumen from '@/components/silicon/elevenlabs/ConsumoResumen';
import AgenteForm from '@/components/silicon/elevenlabs/AgenteForm';
import LocutorForm from '@/components/silicon/elevenlabs/LocutorForm';
import MusicaForm from '@/components/silicon/elevenlabs/MusicaForm';
import ConsumoLedger from '@/components/silicon/elevenlabs/ConsumoLedger';
import ElevenLabsCredit from '@/components/silicon/elevenlabs/ElevenLabsCredit';

export default function ElevenLabsPanel({ data }) {
  if (data.forbidden) return <OpsForbidden />;
  if (!data.configurada) return <div className="sb-empty flex items-start gap-3"><KeyRound className="mt-0.5 h-5 w-5 shrink-0 text-primary" /><p>Falta la clave de ElevenLabs. Guárdala en el formulario seguro del chat y vuelve a cargar esta página.</p></div>;
  return <div className="grid gap-6">
    <div><ElevenLabsCredit label="Operación de voz y agentes" /></div>
    <ConsumoResumen cuenta={data.cuenta} mes={data.mes} />
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <LocutorForm locutor={data.locutor} voces={data.voces} locuciones={data.locuciones} />
      <AgenteForm agente={data.agente} voces={data.voces} />
    </div>
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <MusicaForm />
      <ConsumoLedger items={data.recientes} />
    </div>
  </div>;
}