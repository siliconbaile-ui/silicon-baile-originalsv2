// What the listener sees, stated next to the private indicators so both never get mixed.
export default function PublicDeclaration({ pistas = 0 }) {
  const filas = [
    ['Estado que ve el oyente', pistas ? 'Catálogo autorizado disponible para escuchar' : 'Fuera del aire · sin material autorizado'],
    ['Modelo de audio', 'La app encadena pistas autorizadas para cada sesión del reproductor; no acredita una señal de emisión común.'],
    ['Certificación 24/7', 'Pendiente de una sonda independiente y de la prueba de continuidad de 72 horas en dos dispositivos.'],
    ['Indicadores técnicos', 'Solo en este centro. La página pública no muestra salud, automatización ni oyentes.'],
  ];
  return <section className="sb-surface grid gap-3 p-5">
    <h2 className="sb-ctl-label">Declaración pública</h2>
    <dl className="grid gap-2 text-sm">{filas.map(([k, v]) => <div key={k} className="grid gap-1 sm:grid-cols-[14rem_1fr]"><dt className="text-muted-foreground">{k}</dt><dd>{v}</dd></div>)}</dl>
  </section>;
}
