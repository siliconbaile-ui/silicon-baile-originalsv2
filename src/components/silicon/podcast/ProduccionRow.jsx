import { useState } from 'react';
import { useRouter } from '@tanstack/react-router';
import { useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Loader2 } from 'lucide-react';
import { guardarProduccion, publicarCapitulo, revisarBrieEditorial } from '@/lib/podcast.functions';
import { estadoCapitulo } from '@/lib/podcast-estados';
import { esPiloto } from '@/lib/bitacora';
import VozGenerator from '@/components/silicon/elevenlabs/VozGenerator';
import EstudioBloques from './EstudioBloques';

function RevisionBrie({capitulo:c}) {
  const comprobar=useServerFn(revisarBrieEditorial);
  const revision=useMutation({mutationFn:()=>comprobar({data:{id:c.id,version:c.version,revision:c.updated_date,conforme:true}})});
  const avisos={
    sin_acceso:'Se requiere una persona revisora independiente y una empresa verificada.',
    stale:'La versión cambió. Actualiza el capítulo.',
    derechos:'Falta un máster con evidencia de derechos.',
    consentimiento:'Falta la conformidad del titular con esta versión.',
    sin_fuentes:'Completa las fuentes, el objetivo y el guion.',
  };
  const r=revision.data;
  return <details>
    <summary>BRIE · Evidencia editorial de prueba</summary>
    <p className="sb-note">Contrasta la versión aprobada con el registro de Base44. Sin enviar el audio ni guardar conocimiento.</p>
    <button type="button" className="sb-small-btn" disabled={revision.isPending} onClick={()=>revision.mutate()}>Autorizar comprobación de la versión {c.version}</button>
    <p role="status">{revision.isError?'No se pudo comprobar la versión.':r?.estado==='revision_humana'
      ?'Huella '+r.input_version.slice(0,16)+'… · Pendiente de revisión humana de las fuentes, el contenido y la licencia.':avisos[r?.estado]}</p>
  </details>;
}

export default function ProduccionRow({ capitulo: c, archivos, voces, estudio }) {
  const router = useRouter();
  const guardar = useServerFn(guardarProduccion);
  const publicar = useServerFn(publicarCapitulo);
  const [form, setForm] = useState({ guion: c.guion, archivo_id: c.archivo_id, notas_produccion: c.notas_produccion });
  const { editable } = c;
  const piloto = esPiloto(c);
  const sinGuardar = Object.entries(form).some(([campo, valor]) => valor !== c[campo]);
  const mutation = useMutation({ mutationFn: accion => (accion === 'publicar' || accion === 'retirar' ? publicar({ data: { id: c.id, revision: c.updated_date, publicar: accion === 'publicar' } }) : guardar({ data: { id: c.id, revision: c.updated_date, ...form, enviar: accion === 'enviar' } })), onSuccess: () => router.invalidate() });
  const btn = (accion, label, primary) => <button type="button" className={primary ? 'sb-primary' : 'sb-small-btn'} disabled={mutation.isPending} onClick={() => mutation.mutate(accion)}>{mutation.isPending && mutation.variables === accion && <Loader2 className="animate-spin" />}{label}</button>;
  const field = key => ({ value: form[key], disabled: !editable, onChange: e => setForm({ ...form, [key]: e.target.value }) });
  return <article className="sb-surface grid gap-3 p-4">
    <div className="flex flex-wrap items-baseline justify-between gap-2"><h2 className="sb-h3">{c.titulo} · {c.startup_nombre}</h2><span className="sb-chip">{estadoCapitulo(c.estado)}{c.version ? ` · v${c.version}` : ''}</span></div>
    {piloto && <p className="sb-note">Piloto privado de B2Bytes · A corresponde a Lya y B a Alfi. Puedes editar y escuchar las frases. El envío y la publicación están bloqueados.</p>}
    <dl className="grid gap-1 text-sm">{[['Objetivo', c.objetivo], ['Audiencia', c.audiencia], ['Mensajes', !piloto && c.mensajes], ['Fuentes', c.fuentes], ['Comentario del titular', c.comentario_titular]].filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="inline text-muted-foreground">{k}: </dt><dd className="inline whitespace-pre-line">{v}</dd></div>)}</dl>
    {editable && estudio && <EstudioBloques capitulo={c} catalogo={estudio.voces} sinGuardar={sinGuardar || mutation.isPending} />}
    <label className="sb-field">Guion<textarea rows={6} maxLength={20000} {...field('guion')} /></label>
    {editable && !piloto && <VozGenerator capitulo={c} voces={voces} guionGuardado={!!c.guion && form.guion === c.guion} />}
    <div className="grid gap-3 md:grid-cols-2">
      {piloto ? <label className="sb-field md:col-span-2">Notas del borrador<textarea rows={3} maxLength={1200} {...field('notas_produccion')} /></label> : <>
        <label className="sb-field">Original de audio<select {...field('archivo_id')}><option value="">Sin asignar</option>{archivos.map(a => <option key={a.id} value={a.id}>{a.titulo}</option>)}</select></label>
        <label className="sb-field">Nota para el titular<input maxLength={1500} {...field('notas_produccion')} /></label>
      </>}
    </div>
    {mutation.error && <p className="text-sm text-destructive" role="alert">{mutation.error.message}</p>}
    {c.ensayoBrie && !piloto && <RevisionBrie key={c.updated_date} capitulo={c}/>}
    {c.estado === 'en_revision' && <p className="sb-note">El titular tiene la versión. Si solicita cambios podrás editarla de nuevo.</p>}
    {c.estado === 'aprobado' && !editable && !c.puedePublicar && <p className="sb-note">Otra cuenta administradora debe publicar la versión aprobada.</p>}
    <div className="flex flex-wrap gap-2">
      {editable && btn('guardar', piloto ? 'Guardar borrador' : 'Guardar')}
      {editable && !piloto && btn('enviar', 'Enviar versión al titular', true)}
      {!piloto && c.puedePublicar && btn('publicar', 'Publicar en el directorio', true)}
      {c.estado === 'publicado' && btn('retirar', 'Retirar publicación')}
    </div>
  </article>;
}
