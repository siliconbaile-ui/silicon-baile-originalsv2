import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Loader2 } from 'lucide-react';
import { prepararPruebaLya } from '@/lib/agente.functions';
import { ejecutarHerramientaLya } from '@/lib/lya-tools.functions';
import { LYA_TOOL } from '@/lib/lya-tools';

const numero = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2 });

export function dominioFuente(url) {
  try {
    const enlace = new URL(url);
    return ['https:', 'http:'].includes(enlace.protocol) ? enlace.hostname : '';
  } catch { return ''; }
}

export function FuentesLya({ fuentes }) {
  return <ul className="grid gap-3 text-sm [overflow-wrap:anywhere]">{fuentes.map(({ url, titulo, fuente, fecha, lector, extracto }) => (
    <li key={url}>{dominioFuente(url) ? <a className="text-primary underline underline-offset-4" href={url} target="_blank" rel="noreferrer">{titulo}</a> : titulo}
      <small className="mt-0.5 block text-muted-foreground">{[...new Set([fuente, dominioFuente(url), lector && 'Lectura con ' + lector, fecha?.slice(0, 10)].filter(Boolean))].join(' · ')}</small>
      {extracto && <p className="sb-note line-clamp-3">{extracto}</p>}
    </li>
  ))}</ul>;
}

export default function LyaToolsPreview({ alPreparar }) {
  const preparar = useServerFn(prepararPruebaLya);
  const ejecutar = useServerFn(ejecutarHerramientaLya);
  const [consulta, setConsulta] = useState('');
  const prep = useMutation({ mutationFn: () => preparar(), onSuccess: r => { if (r.ok) alPreparar?.(); } });
  const prueba = useMutation({ mutationFn: data => ejecutar({ data }) });
  const r = prueba.data;

  return <details className="sb-room-voice-notice">
    <summary>Comprobar herramientas y preparar agente</summary>
    <div className="grid gap-3 pb-4">
      <p className="sb-note">Puedes probar las herramientas aquí sin iniciar una llamada.</p>
      <button className="sb-small-btn justify-self-start" type="button" disabled={prep.isPending} onClick={() => prep.mutate()}>
        {prep.isPending && <Loader2 className="animate-spin" />}Preparar agente de prueba
      </button>
      {prep.data && <p className="sb-note" role="status">{prep.data.ok ? 'Versión de prueba lista para llamar.' : prep.data.mensaje}</p>}
      {prep.isError && <p className="sb-note" role="alert">No se pudo preparar el agente.</p>}
      <form className="grid gap-2" onSubmit={event => {
        event.preventDefault();
        if (consulta.trim().length >= 3) prueba.mutate({ nombre: LYA_TOOL.web, panel: true, parametros: { consulta } });
      }}>
        <label className="sb-field">Tema público<input value={consulta} onChange={event => setConsulta(event.target.value)} maxLength={140} placeholder="IPC de Chile" /></label>
        <button type="submit" className="sb-small-btn justify-self-start" disabled={prueba.isPending || consulta.trim().length < 3}>Buscar fuentes</button>
      </form>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="sb-small-btn" disabled={prueba.isPending}
          onClick={() => prueba.mutate({ nombre: LYA_TOOL.datos, parametros: { dias: 30 } })}>Comunicaciones de 30 días</button>
        <button type="button" className="sb-small-btn" disabled={prueba.isPending}
          onClick={() => prueba.mutate({ nombre: LYA_TOOL.numeros, parametros: { operacion: 'division', a: 12000000, b: 12 } })}>Calcular ejemplo</button>
      </div>
      {prueba.isPending && <p className="sb-note" role="status">{prueba.variables?.panel ? 'Buscando fuentes y leyendo una página pública…' : 'Consultando…'}</p>}
      {prueba.isError && <p className="sb-note" role="alert">No se completó la consulta.</p>}
      {!prueba.isPending && r && <div className="grid gap-2" aria-live="polite">
        {r.revisarLimpieza && <p role="alert">Revisa los documentos temporales de SiliconBaile QA en ElevenLabs. No se pudo confirmar la eliminación.</p>}
        {!r.ok && <p>{r.mensaje}</p>}
        {r.fuentes && <FuentesLya fuentes={r.fuentes} />}
        {r.fuentes && <p className="sb-note">{r.alcance}</p>}
        {r.fuente && <dl className="grid gap-1.5">
          <div><dt>Capítulos publicados en 30 días</dt><dd>{r.capitulos_publicados_en_periodo}</dd></div>
          <div><dt>Originales en catálogo autorizado</dt><dd>{r.originales_autorizados_en_catalogo}</dd></div>
          <div><dt>Fichas publicadas</dt><dd>{r.fichas_publicadas_en_directorio}</dd></div>
          <div><dt>Solicitudes de tu cuenta en 30 días</dt><dd>{r.solicitudes_de_mi_cuenta_creadas_en_periodo} · {r.de_esas_solicitudes_actualmente_aceptadas} aceptadas</dd></div>
        </dl>}
        {r.operacion && <p>Ejemplo hipotético en pesos chilenos. {numero.format(r.a)} ÷ {r.b} = <strong>{numero.format(r.resultado)} CLP por mes</strong>.</p>}
      </div>}
    </div>
  </details>;
}
