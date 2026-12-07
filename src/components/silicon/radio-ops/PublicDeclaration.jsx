// What the listener sees, stated next to the private indicators so both never get mixed.
export default function PublicDeclaration({ senal }) {
  const disponible = senal?.estado === 'verificada' && senal.publica && senal.url_stream;
  const filas = [
    ['Estado que ve el oyente', disponible ? 'Señal común disponible' : 'Fuera del aire · señal continua en preparación'],
    ['Operación 24/7', 'No se anuncia: falta una emisión continua verificada de 72 horas.'],
    ['Indicadores técnicos', 'Solo en este centro. La página pública no muestra salud, automatización ni oyentes.'],
  ];
  return <section className="sb-surface grid gap-3 p-5">
    <h2 className="sb-ctl-label">Declaración pública</h2>
    <dl className="grid gap-2 text-sm">{filas.map(([k, v]) => <div key={k} className="grid gap-1 sm:grid-cols-[14rem_1fr]"><dt className="text-muted-foreground">{k}</dt><dd>{v}</dd></div>)}</dl>
  </section>;
}