const TEXTO = { sin_configurar: 'Sin contratar ni conectar', configurada: 'Configurado, sin verificar', verificada: 'Verificado', sin_respuesta: 'Sin respuesta en la última verificación' };

export default function SenalLayers({ senal }) {
  const estado = senal?.estado ?? 'sin_configurar';
  const azura = senal?.proveedor !== 'icecast';
  const capas = [
    ['AzuraCast', 'Gestión de la estación, AutoDJ y API de estado.', azura ? TEXTO[estado] : 'No se usa con Icecast directo'],
    ['Liquidsoap', 'Playout y continuidad dentro de AzuraCast.', azura ? (estado === 'verificada' ? 'En línea según AzuraCast' : TEXTO[estado]) : 'Fuera del alcance'],
    ['Icecast', 'Distribución de la misma señal a todos los oyentes.', TEXTO[estado]],
  ];
  return <section className="sb-surface grid gap-3 p-5">
    <h2 className="sb-ctl-label">Cadena de emisión prevista</h2>
    <ol className="grid gap-2">{capas.map(([nombre, rol, estadoCapa], i) => <li key={nombre} className="grid gap-1 rounded-lg border border-border/70 p-3 sm:grid-cols-[2rem_8rem_1fr_auto] sm:items-center">
      <span className="font-mono text-xs text-muted-foreground">0{i + 1}</span><strong className="font-heading text-lg">{nombre}</strong><span className="text-sm text-muted-foreground">{rol}</span><span className="text-xs uppercase tracking-wider">{estadoCapa}</span>
    </li>)}</ol>
    <p className="text-xs text-muted-foreground">No hay infraestructura contratada. El adaptador no simula una conexión: solo informa lo que comprueba una verificación real.</p>
  </section>;
}