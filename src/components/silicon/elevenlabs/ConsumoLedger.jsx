const fecha = iso => new Date(iso).toLocaleString('es-CL', { timeZone: 'America/Santiago', dateStyle: 'short', timeStyle: 'short' });

export default function ConsumoLedger({ items }) {
  return <section className="grid content-start gap-3" aria-labelledby="ledger-el">
    <h2 id="ledger-el" className="sb-h3">Ledger de consumo</h2>
    {items.length ? <ul className="sb-list">{items.map(r => <li key={r.id} className="grid gap-0.5 text-sm">
      <span className="flex flex-wrap justify-between gap-2"><strong>{r.detalle}</strong><span className="font-mono text-xs text-primary">{r.unidades.toLocaleString('es-CL')} {r.producto === 'voz' ? 'car.' : 's'} · {r.producto}</span></span>
      <span className="text-muted-foreground">{r.modelo} · {r.actor} · {fecha(r.momento)}</span>
    </li>)}</ul> : <p className="sb-note">Aún no hay consumo registrado.</p>}
  </section>;
}