import base44Logo from '@/assets/marcas/base44.svg?no-inline';
import githubLogo from '@/assets/marcas/github.svg?no-inline';
import neo4jLogo from '@/assets/marcas/neo4j.svg?no-inline';
import ElevenLabsLogo from '@/components/silicon/elevenlabs/ElevenLabsLogo';

const marcas = [
  { nombre: 'ElevenLabs Grants', url: 'https://elevenlabs.io/startup-grants', uso: 'Voz y audio' },
  { nombre: 'Neo4j®', logo: neo4jLogo, url: 'https://neo4j.com/product/auradb/', uso: 'Grafo de conocimiento' },
  { nombre: 'Base44', logo: base44Logo, url: 'https://base44.com/', uso: 'Aplicación y datos' },
  { nombre: 'GitHub', logo: githubLogo, url: 'https://github.com/siliconbaile-ui/silicon-baile-originalsv2', uso: 'Repositorio' },
];

export default function StackFooter({ compact = false }) {
  return <section className={'sb-stack-footer' + (compact ? ' sb-stack-compact' : '')} aria-labelledby="stack-siliconbaile">
    <h2 id="stack-siliconbaile" className="sb-eyebrow">Tecnología y programas</h2>
    <ul className="sb-stack-marcas">
      {marcas.map(marca => <li key={marca.nombre}>
        <a href={marca.url} target="_blank" rel="noreferrer" className="sb-stack-marca">
          <span className="sb-stack-logo">
            {marca.logo ? <img src={marca.logo} alt={marca.nombre} decoding="async" /> : <ElevenLabsLogo />}
          </span>
          <span className="sb-note">{marca.uso}</span>
        </a>
      </li>)}
    </ul>
    <p className="sb-note sb-stack-atribucion">Neo4j® es una marca registrada de Neo4j, Inc.</p>
  </section>;
}
