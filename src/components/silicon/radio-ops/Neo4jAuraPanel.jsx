import { useState } from 'react';
import { Database, Loader2 } from 'lucide-react';
import { comprobarNeo4jAura } from '@/lib/neo4j-aura.functions';

export default function Neo4jAuraPanel({ data }) {
  const [resultado, setResultado] = useState(null);
  const [comprobando, setComprobando] = useState(false);

  async function comprobar() {
    setComprobando(true);
    try {
      setResultado(await comprobarNeo4jAura());
    } catch {
      setResultado({ configurada: true, conectada: false });
    } finally {
      setComprobando(false);
    }
  }

  const conectado = resultado?.conectada;
  const estado = resultado === null
    ? 'La prueba no se ejecuta hasta que presiones el botón.'
    : conectado
      ? resultado.hayHechos === true
        ? 'Conexión establecida. Lya puede leer hechos públicos aprobados y vigentes.'
        : resultado.hayHechos === false
          ? 'Conexión establecida. Aún no hay hechos públicos aprobados y vigentes para Lya.'
          : 'Conexión establecida; no se pudo comprobar la disponibilidad de hechos.'
      : resultado.configurada
        ? 'No se pudo conectar. Revisa el estado de Aura y las credenciales de la aplicación.'
        : 'Faltan secretos de conexión en Base44.';
  return <section className="sb-surface grid gap-3 p-5" aria-labelledby="neo4j-aura-title">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="grid gap-2">
        <p className="sb-eyebrow flex items-center gap-2"><Database className="h-4 w-4" />Grafo de conocimiento</p>
        <h2 id="neo4j-aura-title" className="sb-h3">Neo4j Aura</h2>
        <p className="sb-note">Comprueba la conexión privada de la aplicación con SiliconBaileOriginals.</p>
      </div>
      <span className="sb-chip">{data.configurada ? 'Credenciales listas' : 'Falta configuración'}</span>
    </div>
    <button type="button" className="sb-primary justify-self-start" disabled={!data.configurada || comprobando} onClick={comprobar}>
      {comprobando ? <Loader2 className="animate-spin" /> : <Database />}{comprobando ? 'Comprobando…' : 'Probar conexión'}
    </button>
    <p className="sb-note" role="status" aria-live="polite">
      {estado}
    </p>
    <p className="text-xs text-muted-foreground">La prueba solo comprueba la conexión y si existe algún hecho apto. Lya leerá hasta seis hechos aprobados, públicos y vigentes al iniciar una llamada. No importa ni modifica datos de Neo4j.</p>
  </section>;
}
