import { ShieldAlert } from 'lucide-react';

export default function OpsForbidden() {
  return <p className="sb-empty flex items-center gap-3"><ShieldAlert className="h-5 w-5 text-primary" />El centro de operaciones es solo para la administración de SiliconBaile.</p>;
}