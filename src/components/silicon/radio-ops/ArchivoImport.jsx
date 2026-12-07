import { useRef, useState } from 'react';
import { useRouter } from '@tanstack/react-router';
import { Loader2, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { base44 } from '@/api/base44Client';
import { buscarHuella, registrarArchivo } from '@/lib/radio-archivos.functions';
import { huellaSha256, medirDuracion, mimeDe } from '@/lib/audio-archivo';
import { MAX_AUDIO_BYTES, megas } from '@/lib/radio-constantes';

const PASOS = { huella: 'Calculando la huella SHA-256…', subiendo: 'Subiendo el original…', registrando: 'Registrando en la biblioteca…' };
const vacio = { titulo: '', autoria: '', coleccion: 'SiliconBaile Originals', descripcion: '' };

export default function ArchivoImport() {
  const router = useRouter();
  const formRef = useRef(null);
  const [file, setFile] = useState(null);
  const [form, setForm] = useState(vacio);
  const [paso, setPaso] = useState('');
  const [error, setError] = useState('');
  const field = key => ({ value: form[key], onChange: e => setForm({ ...form, [key]: e.target.value }) });
  const elegir = e => {
    const f = e.target.files?.[0] ?? null;
    setError(''); setFile(null);
    if (!f) return;
    if (!mimeDe(f).startsWith('audio/')) return setError('Ese archivo no es de audio.');
    if (f.size > MAX_AUDIO_BYTES) return setError(`Pesa ${megas(f.size)}. El máximo para un archivo de audio es 50 MB.`);
    setFile(f); setForm(v => ({ ...v, titulo: v.titulo || f.name.replace(/\.[^.]+$/, '') }));
  };
  const submit = async e => {
    e.preventDefault(); setError('');
    try {
      setPaso('huella');
      const [sha256, duracion_seg] = await Promise.all([huellaSha256(file), medirDuracion(file)]);
      const igual = await buscarHuella({ data: { sha256 } });
      if (igual) throw new Error(`Este original ya está importado como «${igual.titulo}».`);
      setPaso('subiendo');
      const { file_uri } = await base44.integrations.Core.UploadPrivateFile({ file });
      setPaso('registrando');
      await registrarArchivo({ data: { ...form, file_uri, nombre_original: file.name.slice(0, 200), mime: mimeDe(file), tamano_bytes: file.size, duracion_seg, sha256 } });
      toast.success('Original importado. Verifica sus derechos para habilitar la reproducción.');
      setFile(null); setForm(vacio); formRef.current?.reset(); await router.invalidate();
    } catch (err) { setError(err.message || 'No se pudo importar el archivo.'); } finally { setPaso(''); }
  };
  return <form ref={formRef} onSubmit={submit} className="sb-ctl-editor gap-3 p-4">
    <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="sb-ctl-label">Importar original autorizado</h2><p className="text-xs text-muted-foreground">Se guarda tal cual y en privado. Sin regenerar ni transcodificar. Máximo 50 MB.</p></div>
    <label className="sb-field">Archivo de audio<input type="file" accept="audio/*" required onChange={elegir} /></label>
    {file && <p className="text-xs text-muted-foreground">{file.name} · {megas(file.size)}</p>}
    <div className="grid gap-3 md:grid-cols-3">
      <label className="sb-field">Título<input required maxLength={120} {...field('titulo')} /></label>
      <label className="sb-field">Autoría<input maxLength={120} {...field('autoria')} /></label>
      <label className="sb-field">Colección<input maxLength={80} {...field('coleccion')} /></label>
    </div>
    <label className="sb-field">Descripción<textarea rows={2} maxLength={600} {...field('descripcion')} /></label>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <div className="flex items-center justify-end gap-3">
      {paso && <span className="text-xs text-muted-foreground" aria-live="polite">{PASOS[paso]}</span>}
      <button type="submit" className="sb-primary text-sm" disabled={!file || !form.titulo.trim() || Boolean(paso)}>{paso ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}Importar</button>
    </div>
  </form>;
}