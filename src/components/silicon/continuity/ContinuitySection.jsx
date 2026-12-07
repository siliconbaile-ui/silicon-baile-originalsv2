export default function ContinuitySection({ id, title, note, children }) {
  return <section id={id} className="scroll-mt-24 grid gap-3">
    <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-2">
      <h2 className="font-heading text-2xl md:text-3xl">{title}</h2>
      {note && <p className="text-xs text-muted-foreground">{note}</p>}
    </header>
    {children}
  </section>;
}