// What the listener sees, stated next to the private indicators so both never get mixed.
export default function PublicDeclaration({ pistas = 0 }) {
  const filas = [
    ['Estado que ve el oyente', pistas ? 'Señal propia al aire' : 'Fuera del aire · sin material autorizado'],
    ['Continuidad', 'Un solo flujo continuo: la señal no se detiene entre pistas.'],
    ['Operación 24/7', 'No se anuncia hasta completar la prueba de continuidad de 72 horas.'],
    ['Indicadores técnicos', 'Solo en este centro. La página pública no muestra salud, automatización ni oyentes.'],
  ];
  return <section className="sb-surface grid gap-3 p-5">
    <h2 className="sb-ctl-label">Declaración pública</h2>
    <dl className="grid gap-2 text-sm">{filas.map(([k, v]) => <div key={k} className="grid gap-1 sm:grid-cols-[14rem_1fr]"><dt className="text-muted-foreground">{k}</dt><dd>{v}</dd></div>)}</dl>
  </section>;
}