import { AudioLines } from 'lucide-react';
import ListenPanel from '@/components/silicon/radio/ListenPanel';
import TrackQueue from '@/components/silicon/TrackQueue';

const maxDestacados = 3;

export default function RadioSidebar({ data, abrirOriginales }) {
  return <aside className="sb-orbital-overview" aria-label="Estado de la estación">
    <ListenPanel senal={data.senal} catalogo={data.catalogo} />
    {data.catalogo.length > 0 && <section className="sb-orbital-library" aria-labelledby="orbital-originales-vista">
      <header>
        <h2 id="orbital-originales-vista" className="sb-h3">Originales autorizados</h2>
        {data.catalogo.length > maxDestacados && <button type="button" className="sb-small-btn" onClick={abrirOriginales}>
          Ver cola completa
        </button>}
      </header>
      <TrackQueue catalogo={data.catalogo} limite={maxDestacados} />
    </section>}
    <a className="sb-orbital-voice" href="https://elevenlabs.io/startup-grants" target="_blank" rel="noreferrer">
      <AudioLines aria-hidden="true" />Voz y música con ElevenLabs
    </a>
  </aside>;
}
