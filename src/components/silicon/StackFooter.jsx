const marcas = [
  { nombre: 'ElevenLabs Grants', archivo: 'elevenlabs-grants.png', url: 'https://elevenlabs.io/startup-grants', uso: 'Voz y audio' },
  { nombre: 'Neo4j®', archivo: 'neo4j.svg', url: 'https://neo4j.com/product/auradb/', uso: 'Grafo de conocimiento' },
  { nombre: 'Base44', archivo: 'base44.svg', url: 'https://base44.com/', uso: 'Aplicación y datos' },
  { nombre: 'GitHub', archivo: 'github.svg', url: 'https://github.com/siliconbaile-ui/silicon-baile-originalsv2', uso: 'Repositorio' },
];

export default function StackFooter() {
  return <section className="sb-stack-footer" aria-labelledby="stack-siliconbaile">
    <h2 id="stack-siliconbaile" className="sb-eyebrow">Tecnología y programas</h2>
    <ul className="sb-stack-marcas">
      {marcas.map(marca => <li key={marca.archivo}>
        <a href={marca.url} className="sb-stack-marca">
          <span className="sb-stack-logo">
            <img src={'/marcas/' + marca.archivo} alt={marca.nombre} loading="lazy" decoding="async" />
          </span>
          <span className="sb-note">{marca.uso}</span>
        </a>
      </li>)}
    </ul>
    <p className="sb-note sb-stack-atribucion">Neo4j® es una marca registrada de Neo4j, Inc.</p>
  </section>;
}
