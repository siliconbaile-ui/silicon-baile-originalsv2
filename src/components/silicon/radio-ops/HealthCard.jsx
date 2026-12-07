import { Link } from '@tanstack/react-router';

const TONO = { ok: 'bg-mint text-mint', warn: 'bg-amber text-amber', bad: 'bg-destructive text-destructive', idle: 'bg-muted-foreground text-muted-foreground' };

export default function HealthCard({ label, value, detail, tone, to }) {
  return <Link to={to} className="sb-surface grid content-start gap-2 p-4 transition-colors hover:border-primary/60">
    <span className="sb-ctl-label flex items-center gap-2"><i className={`sb-led ${TONO[tone]}`} aria-hidden="true" />{label}</span>
    <strong className="font-heading text-2xl font-semibold leading-tight">{value}</strong>
    <span className="text-sm text-muted-foreground">{detail}</span>
  </Link>;
}