import ElevenLabsLogo from '@/components/silicon/elevenlabs/ElevenLabsLogo';

export default function ElevenLabsCredit({ label = 'Voz y agentes', compact = false }) {
  return <span className={`sb-el-credit ${compact ? 'is-compact' : ''}`}>
    {!compact && <span className="sb-el-plate" aria-hidden="true"><ElevenLabsLogo variant="symbol" /></span>}
    <span className="sb-el-words"><ElevenLabsLogo /><small>{label}</small></span>
  </span>;
}