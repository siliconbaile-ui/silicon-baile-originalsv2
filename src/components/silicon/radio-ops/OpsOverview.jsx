import useChileNow from '@/hooks/use-chile-now';
import { SENAL_ESTADO, programaEn } from '@/lib/radio-constantes';
import { fechaCorta, horaSantiago } from '@/lib/fechas';
import OpsForbidden from '@/components/silicon/radio-ops/OpsForbidden';
import HealthCard from '@/components/silicon/radio-ops/HealthCard';
import PublicDeclaration from '@/components/silicon/radio-ops/PublicDeclaration';
import EventoRow from '@/components/silicon/radio-ops/EventoRow';

const TONO_SENAL = { verificada: 'ok', configurada: 'warn', sin_respuesta: 'bad', sin_configurar: 'idle' };

export default function OpsOverview({ data }) {
  const now = useChileNow();
  if (data.forbidden) return <OpsForbidden />;
  const { senal, conteos, programas } = data;
  const estado = senal?.estado ?? 'sin_configurar';
  const actual = now && programaEn(programas, now.minuto);
  const tarjetas = [
    { label: 'Señal común', value: SENAL_ESTADO[estado], tone: TONO_SENAL[estado], to: '/radio-ops/senal',
      detail: senal?.ultima_verificacion ? `Última verificación: ${fechaCorta(senal.ultima_verificacion)}, ${horaSantiago(senal.ultima_verificacion)}` : 'Sin infraestructura contratada ni verificaciones' },
    { label: 'Parrilla publicada', value: `${programas.length} ${programas.length === 1 ? 'programa' : 'programas'}`, tone: programas.length ? 'ok' : 'idle', to: '/radio-ops/programas',
      detail: actual ? `Ahora según la parrilla: ${actual.nombre}` : `${conteos.borradores} en borrador · ${conteos.suspendidos} suspendidos` },
    { label: 'Archivos originales', value: `${conteos.autorizados} de ${conteos.archivos} autorizados`, tone: conteos.reproducidos ? 'ok' : conteos.archivos ? 'warn' : 'idle', to: '/radio-ops/archivos',
      detail: `${conteos.en_catalogo} en catálogo · ${conteos.reproducidos} con reproducción verificada` },
    { label: 'Contingencias abiertas', value: String(conteos.abiertas), tone: conteos.abiertas ? 'bad' : 'ok', to: '/radio-ops/contingencias', detail: conteos.abiertas ? 'Requieren resolución' : 'Ninguna abierta' },
  ];
  return <div className="grid gap-6">
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">{tarjetas.map(t => <HealthCard key={t.label} {...t} />)}</div>
    <PublicDeclaration senal={senal} />
    <section className="grid gap-3"><h2 className="sb-ctl-label">Últimos eventos de la estación</h2>
      {data.eventos.length ? <ol className="grid gap-2">{data.eventos.map(e => <EventoRow key={e.id} evento={e} />)}</ol> : <p className="sb-empty">Todavía no hay eventos registrados.</p>}
    </section>
  </div>;
}