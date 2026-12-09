import useChileNow from '@/hooks/use-chile-now';
import { programaEn } from '@/lib/radio-constantes';
import OpsForbidden from '@/components/silicon/radio-ops/OpsForbidden';
import HealthCard from '@/components/silicon/radio-ops/HealthCard';
import PublicDeclaration from '@/components/silicon/radio-ops/PublicDeclaration';
import EventoRow from '@/components/silicon/radio-ops/EventoRow';

export default function OpsOverview({ data }) {
  const now = useChileNow();
  if (data.forbidden) return <OpsForbidden />;
  const { conteos, programas } = data;
  const actual = now && programaEn(programas, now.minuto);
  const tarjetas = [
    { label: 'Catálogo de emisión', value: conteos.en_catalogo ? 'Disponible para escuchar' : 'Sin material autorizado', tone: conteos.en_catalogo ? 'warn' : 'idle', to: '/radio-ops/senal',
      detail: actual ? `Bloque programado ahora: ${actual.nombre}` : `${conteos.en_catalogo} originales autorizados · señal 24/7 pendiente de certificación` },
    { label: 'Parrilla publicada', value: `${programas.length} ${programas.length === 1 ? 'programa' : 'programas'}`, tone: programas.length ? 'ok' : 'idle', to: '/radio-ops/programas',
      detail: actual ? `Ahora según la parrilla: ${actual.nombre}` : `${conteos.borradores} en borrador · ${conteos.suspendidos} suspendidos` },
    { label: 'Archivos originales', value: `${conteos.autorizados} de ${conteos.archivos} autorizados`, tone: conteos.reproducidos ? 'ok' : conteos.archivos ? 'warn' : 'idle', to: '/radio-ops/archivos',
      detail: `${conteos.en_catalogo} en catálogo · ${conteos.reproducidos} con reproducción verificada` },
    { label: 'Contingencias abiertas', value: String(conteos.abiertas), tone: conteos.abiertas ? 'bad' : 'ok', to: '/radio-ops/contingencias', detail: conteos.abiertas ? 'Requieren resolución' : 'Ninguna abierta' },
  ];
  return <div className="grid gap-6">
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{tarjetas.map(t => <HealthCard key={t.label} {...t} />)}</div>
    <PublicDeclaration pistas={conteos.en_catalogo} />
    <section className="grid gap-3"><h2 className="sb-ctl-label">Últimos eventos de la estación</h2>
      {data.eventos.length ? <ol className="grid gap-2">{data.eventos.map(e => <EventoRow key={e.id} evento={e} />)}</ol> : <p className="sb-empty">Todavía no hay eventos registrados.</p>}
    </section>
  </div>;
}
