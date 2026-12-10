import { ExternalLink, Play, Volume2 } from 'lucide-react';
import { base44 } from '@/api/base44Client';
import { useAudio } from '@/lib/audio-engine';
import { DERECHO_DOT, DERECHO_LABEL, duracion, megas } from '@/lib/radio-constantes';
import { fechaCorta } from '@/lib/fechas';
import DerechosEditor from '@/components/silicon/radio-ops/DerechosEditor';
import TranscripcionArchivo from '@/components/silicon/radio-ops/TranscripcionArchivo';

export default function ArchivoRow({ archivo }) {
  const { reproducir, current, status } = useAudio();
  const autorizado = archivo.derechos === 'autorizado';
  const sonando = current?.id === archivo.id && status === 'playing';
  const abrir = async () => {
    const ventana = window.open('about:blank', '_blank');
    const { signed_url } = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: archivo.file_uri, expires_in: 300 });
    if (ventana) ventana.location.href = signed_url;
  };
  const meta = [archivo.autoria, archivo.duracion_seg ? duracion(archivo.duracion_seg) : '', archivo.tamano_bytes ? megas(archivo.tamano_bytes) : '', archivo.mime, `Importado ${fechaCorta(archivo.created_date)}`].filter(Boolean);
  return <article className={`sb-ctl-row ${archivo.derechos === 'denegado' ? 'is-blocked' : ''}`}>
    <div className="sb-ctl-id"><span className="font-mono text-xs text-muted-foreground">{archivo.sha256.slice(0, 8)}</span>{archivo.en_catalogo && <span className="sb-ctl-prio is-p0">Catálogo</span>}</div>
    <div className="grid min-w-0 content-start gap-2">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1"><h2 className="font-heading text-xl leading-tight md:text-2xl">{archivo.titulo}</h2><span className="sb-ctl-state"><i className={`sb-led ${DERECHO_DOT[archivo.derechos]}`} aria-hidden="true" />{DERECHO_LABEL[archivo.derechos]}</span></div>
      <p className="text-xs uppercase tracking-wider text-muted-foreground">{meta.join(' · ')}</p>
      <p className="break-all font-mono text-[11px] text-muted-foreground">SHA-256 {archivo.sha256}</p>
      {archivo.evidencia_derechos && <p className="text-xs text-muted-foreground">Derechos: {archivo.evidencia_derechos}</p>}
      {archivo.reproduccion_verificada_en ? <p className="text-xs text-mint">Reproducción verificada · {archivo.reproduccion_detalle}</p>
        : autorizado && <p className="text-xs text-amber">Pendiente: reprodúcelo al menos 15 segundos para registrar la prueba.</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="sb-btn text-sm" disabled={!autorizado} onClick={() => reproducir([{ ...archivo, revision: true }], 0)}>{sonando ? <Volume2 className="h-4 w-4" /> : <Play className="h-4 w-4" />}{!autorizado ? 'Se reproduce al autorizar' : sonando ? 'Sonando' : 'Reproducir'}</button>
        <button type="button" className="sb-btn text-sm" onClick={abrir}><ExternalLink className="h-4 w-4" />Abrir original</button>
      </div>
      <TranscripcionArchivo archivo={archivo} />
    </div>
    <DerechosEditor archivo={archivo} />
  </article>;
}