export default function SourcesTable({ items }) {
  return <div className="overflow-x-auto rounded-xl border border-border">
    <table className="w-full min-w-[760px] text-left text-sm">
      <thead className="bg-well/80 text-xs uppercase tracking-wider text-muted-foreground">
        <tr><th className="p-3">Fuente</th><th className="p-3">Qué aporta</th><th className="p-3">Límite</th></tr>
      </thead>
      <tbody>{items.map(item => <tr key={item.id} className="border-t border-border align-top">
        <td className="p-3 font-medium">{item.titulo}</td>
        <td className="p-3 text-foreground/90">{item.evidencia_estado}</td>
        <td className="p-3 text-muted-foreground">{item.limite}</td>
      </tr>)}</tbody>
    </table>
  </div>;
}