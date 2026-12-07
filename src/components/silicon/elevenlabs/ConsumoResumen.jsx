const n = v => Number(v || 0).toLocaleString('es-CL');

function Medidor({ label, usado, tope, unidad }) {
  const pct = tope ? Math.min(100, Math.round((usado / tope) * 100)) : 0;
  return <div className="sb-surface grid gap-2 p-4">
    <p className="sb-ctl-label">{label}</p>
    <p className="font-heading text-2xl">{n(usado)} <span className="text-base text-muted-foreground">/ {n(tope)} {unidad}</span></p>
    <div className="h-2 overflow-hidden rounded-full bg-muted" role="meter" aria-valuemin={0} aria-valuemax={tope} aria-valuenow={usado} aria-label={label}><div className="h-full bg-primary" style={{ width: `${pct}%` }} /></div>
  </div>;
}

export default function ConsumoResumen({ cuenta, mes }) {
  const reinicio = cuenta.reinicio ? new Date(cuenta.reinicio * 1000).toLocaleDateString('es-CL', { timeZone: 'America/Santiago' }) : '—';
  return <section className="grid gap-3" aria-labelledby="consumo-el">
    <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 id="consumo-el" className="sb-h3">ElevenLabs · plan {cuenta.plan}</h2><p className="sb-note">Créditos de la cuenta se reinician el {reinicio}</p></div>
    {cuenta.plan === 'free' && <p className="text-sm text-amber">El plan gratuito no incluye uso comercial: lo generado entra sin verificar y no se publica hasta revisar derechos.</p>}
    <div className="grid gap-3 md:grid-cols-3 2xl:grid-cols-5">
      <Medidor label="Cuenta ElevenLabs" usado={cuenta.usados} tope={cuenta.limite} unidad="créditos" />
      <Medidor label="Voz este mes (tope SiliconBaile)" usado={mes.voz} tope={mes.topeVoz} unidad="caracteres" />
      <Medidor label="Música este mes (tope SiliconBaile)" usado={mes.musica} tope={mes.topeMusica} unidad="segundos" />
      <Medidor label="Transcripción este mes (tope SiliconBaile)" usado={mes.transcripcion} tope={mes.topeTranscripcion} unidad="segundos" />
      <Medidor label="Agente de voz este mes (tope SiliconBaile)" usado={mes.agente} tope={mes.topeAgente} unidad="segundos" />
    </div>
  </section>;
}