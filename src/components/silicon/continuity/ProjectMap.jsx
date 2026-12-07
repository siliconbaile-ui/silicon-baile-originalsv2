import Md from '@/components/silicon/continuity/Md';

export default function ProjectMap({ items }) {
  return <div className="overflow-x-auto rounded-xl border border-border">
    <table className="w-full min-w-[860px] text-left text-sm">
      <thead className="bg-well/80 text-xs uppercase tracking-wider text-muted-foreground">
        <tr><th className="p-3">Proyecto o ámbito</th><th className="p-3">Clave estable y alias</th><th className="p-3">Punto de entrada</th><th className="p-3">Estado de la evidencia</th></tr>
      </thead>
      <tbody>{items.map(item => <tr key={item.id} className="border-t border-border align-top">
        <td className="p-3 font-heading text-base">{item.titulo}</td>
        <td className="p-3"><span className="font-mono text-xs text-primary">{item.clave}</span>{item.alias && <span className="block text-muted-foreground">{item.alias}</span>}</td>
        <td className="p-3"><Md className="text-sm">{item.punto_entrada}</Md></td>
        <td className="p-3 text-muted-foreground">{item.evidencia_estado}</td>
      </tr>)}</tbody>
    </table>
  </div>;
}