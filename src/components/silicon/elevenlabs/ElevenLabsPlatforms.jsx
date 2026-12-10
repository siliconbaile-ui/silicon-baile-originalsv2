import ElevenLabsLogo from '@/components/silicon/elevenlabs/ElevenLabsLogo';

const PLATAFORMAS = [
  { id: 'agents', nombre: 'ElevenAgents', rol: 'Agentes de voz', texto: 'Lya conversa en tiempo real: reuniones, campañas, contratos y conocimiento del ecosistema.' },
  { id: 'creative', nombre: 'ElevenCreative', rol: 'Locuciones y voz', texto: 'Guiones convertidos en voz para capítulos, presentaciones y la señal de la estación.' },
  { id: 'music', nombre: 'ElevenMusic', rol: 'Música original', texto: 'Cortinas y piezas sonoras para la programación de Orbital Radio y la producción.' },
  { id: 'api', nombre: 'ElevenAPI', rol: 'Transcripción', texto: 'Archivos y llamadas convertidos en texto con Scribe, listos para actas y archivo.' },
];

function Emblema({ id }) {
  if (id === 'agents') return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="1.4" /><circle cx="12" cy="12" r="3.4" fill="currentColor" /></svg>;
  if (id === 'creative') return <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 18c4-9 12-9 16 0" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /><path d="M8 18c2.4-5 5.6-5 8 0" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>;
  if (id === 'music') return <span className="sb-el-bars" aria-hidden="true"><i style={{ height: '38%' }} /><i style={{ height: '72%' }} /><i style={{ height: '100%' }} /><i style={{ height: '58%' }} /><i style={{ height: '26%' }} /></span>;
  return <ElevenLabsLogo variant="symbol" />;
}

export default function ElevenLabsPlatforms() {
  return <section className="sb-el-band" aria-labelledby="elevenlabs-marca">
    <ElevenLabsLogo variant="symbol" className="sb-el-mark-bg" />
    <div className="sb-el-band-head">
      <span className="sb-el-lockup"><span className="sb-el-plate" aria-hidden="true"><ElevenLabsLogo variant="symbol" /></span>
        <span><ElevenLabsLogo /><small>Voz, agentes y música</small></span>
      </span>
      <div>
        <h2 id="elevenlabs-marca">La voz de SiliconBaile es ElevenLabs</h2>
        <p>Toda la capa sonora de la plataforma corre sobre ElevenLabs: la agente Lya, las locuciones de la radio, la música de la estación y la transcripción de los archivos. Una sola tecnología para que la voz suene humana en cada rincón.</p>
      </div>
    </div>
    <div className="sb-el-grid">
      {PLATAFORMAS.map(p => <article key={p.id} className={`sb-el-plat is-${p.id}`}>
        <span className="sb-el-emblem"><Emblema id={p.id} /></span>
        <small>{p.rol}</small>
        <strong>{p.nombre}</strong>
        <p>{p.texto}</p>
      </article>)}
    </div>
    <p className="sb-el-grant">Construido con el <a href="https://elevenlabs.io/startup-grants" target="_blank" rel="noreferrer noopener">programa de Grants de ElevenLabs</a> para startups. Nombre y logotipo se usan según su kit de marca.</p>
  </section>;
}
