import ElevenLabsLogo from '@/components/silicon/elevenlabs/ElevenLabsLogo';

export default function ElevenLabsStrip({ texto = 'La voz de esta plataforma es ElevenLabs: agentes, locuciones, música y transcripción se generan con su tecnología.' }) {
  return <aside className="sb-el-strip" aria-label="Tecnología de ElevenLabs">
    <span className="sb-el-plate" aria-hidden="true"><ElevenLabsLogo variant="symbol" /></span>
    <p>{texto}{' '}<a href="https://elevenlabs.io" target="_blank" rel="noreferrer noopener">ElevenLabs</a></p>
    <div className="sb-el-plats" aria-label="Plataformas en uso">
      <span>ElevenAgents</span><span>ElevenCreative</span><span>ElevenMusic</span><span>ElevenAPI</span>
    </div>
  </aside>;
}