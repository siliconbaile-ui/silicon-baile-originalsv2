import { Link } from '@tanstack/react-router';
import { useSilicon } from '@/lib/silicon-session';
import { startups } from '@/lib/silicon-data';
import PassportForm from '@/components/silicon/PassportForm';
export default function PersonalPassport() {
  const { data, ready } = useSilicon();
  if (!ready) return <p className="sb-note mt-3" role="status">Cargando el Passport de esta pestaña…</p>;
  const saved = startups.filter(s => data.saved.includes(s.id));
  return <><PassportForm /><section><h2 className="sb-h3">Empresas guardadas</h2>{saved.length ? <ul className="sb-list mt-2">{saved.map(s => <li key={s.id}><Link to="/" search={{ empresa: s.id }} className="text-primary underline-offset-2 hover:underline">{s.name}</Link> · {s.country}</li>)}</ul> : <p className="sb-note mt-2">Guarda una empresa con el marcador del directorio para encontrarla aquí.</p>}</section></>;
}