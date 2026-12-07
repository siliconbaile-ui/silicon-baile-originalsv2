import { useState } from 'react';
import { useRouter } from '@tanstack/react-router';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { updateArchivo } from '@/lib/radio-archivos.functions';
import { DERECHOS, DERECHO_DOT } from '@/lib/radio-constantes';

export default function DerechosEditor({ archivo }) {
  const router = useRouter();
  const [derechos, setDerechos] = useState(archivo.derechos);
  const [evidencia, setEvidencia] = useState('');
  const [catalogo, setCatalogo] = useState(Boolean(archivo.en_catalogo));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const cambiaDerechos = derechos !== archivo.derechos;
  const enCatalogo = derechos === 'autorizado' && catalogo;
  const cambia = cambiaDerechos || enCatalogo !== Boolean(archivo.en_catalogo);
  const reset = () => { setDerechos(archivo.derechos); setEvidencia(''); setCatalogo(Boolean(archivo.en_catalogo)); setError(''); };
  const submit = async e => {
    e.preventDefault(); setSaving(true); setError('');
    try { await updateArchivo({ data: { id: archivo.id, derechos, evidencia, en_catalogo: enCatalogo } }); toast.success(`${archivo.titulo}: actualizado`); await router.invalidate(); }
    catch (err) { setError(err.message || 'No se pudo guardar.'); } finally { setSaving(false); }
  };
  return <form onSubmit={submit} className="sb-ctl-editor">
    <p className="sb-ctl-label">Derechos de reproducción</p>
    <div className="sb-seg" role="radiogroup" aria-label={`Derechos de ${archivo.titulo}`}>
      {DERECHOS.map(([key, label]) => <button key={key} type="button" role="radio" aria-checked={derechos === key} onClick={() => { setDerechos(key); setError(''); }}><i className={`sb-led ${DERECHO_DOT[key]}`} aria-hidden="true" />{label}</button>)}
    </div>
    {cambiaDerechos && <textarea className="sb-input min-h-16 text-sm" value={evidencia} maxLength={500} onChange={e => setEvidencia(e.target.value)} placeholder="Evidencia obligatoria: autorización, licencia o motivo" aria-label="Evidencia de derechos" />}
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={enCatalogo} disabled={derechos !== 'autorizado'} onChange={e => setCatalogo(e.target.checked)} />Publicar en el catálogo para oyentes</label>
    {error && <p className="text-xs text-destructive" role="alert">{error}</p>}
    {cambia && <div className="flex justify-end gap-2">
      <button type="button" className="sb-btn text-sm" onClick={reset}>Descartar</button>
      <button type="submit" className="sb-primary text-sm" disabled={saving || (cambiaDerechos && !evidencia.trim())}>{saving && <Loader2 className="h-4 w-4 animate-spin" />}Guardar</button>
    </div>}
  </form>;
}