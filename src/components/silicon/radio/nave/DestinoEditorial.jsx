import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useServerFn } from '@tanstack/react-start';
import { useMutation } from '@tanstack/react-query';
import { BookOpen, ArrowUpRight, Check, FileCheck2, Download } from 'lucide-react';
import { revisarDestinoSalon } from '@/lib/bitacora.functions';

const mensajes = {
  incompleto: 'El borrador necesita guion, fuentes y al menos una nota antes de comprobarlo.',
  entorno: 'Activa Datos de prueba en la rama para consultar el borrador.',
  cambio: 'El borrador cambió. Vuelve a consultar sus notas antes de continuar.',
  limite: 'Ya tienes tres capítulos abiertos. Revisa tus borradores en Podcast Factory.',
  lleno: 'La nota supera los 1.200 caracteres disponibles en el capítulo. Acórtala e inténtalo de nuevo.',
  incluida: 'Esta nota ya está en el borrador. Se conserva una sola copia.',
  guardado: 'Nota confirmada en Base44. El capítulo sigue en borrador.',
  error: 'No se pudo confirmar el borrador. Revisa tu Passport de B2Bytes y vuelve a consultar.',
};

function descargar(informe) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(informe, null, 2)], { type: 'application/json' }));
  const enlace = document.createElement('a');
  enlace.href = url;
  enlace.download = 'brie-borrador-' + informe.input_version.slice(0, 12) + '.json';
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function DestinoEditorial({ objetivo }) {
  const ejecutar = useServerFn(revisarDestinoSalon);
  const [aceptado, aceptar] = useState(false);
  const consulta = useMutation({
    mutationFn: data => ejecutar({ data }),
    retry: false, gcTime: 0, networkMode: 'always',
    onSettled: () => aceptar(false),
  });
  const texto = objetivo.trim().replace(/\s+/gu, ' ');
  const { data, isPending, isError } = consulta;
  const estado = isError ? 'error' : data?.estado;
  const revisar = estado === 'nuevo' || estado === 'existente';
  const repetida = revisar && texto && data.notas.split(/\r?\n/).includes(texto);
  const confirmar = repetida || ['guardado','incluida'].includes(estado) || (estado === 'existente' && !texto && data.notas);
  const abrir = confirmar || ['verificado','limite','lleno'].includes(estado);
  const accion = () => consulta.mutate({ accion: 'consultar' });

  return <section className="sbo-editorial" aria-label="Borrador editorial" aria-busy={isPending}>
    {isPending ? <p role="status">Comprobando el borrador…</p> : <>
      {!revisar && !abrir && <button onClick={accion}><BookOpen/>Consultar Podcast Factory</button>}
      {!estado && <small>Consulta privada en Base44 · Tu audio y tu nota siguen en este dispositivo.</small>}
      {revisar && <>
        <small>B2Bytes · {estado === 'nuevo' ? 'Nuevo borrador' : 'Borrador en Base44'}</small>
        <strong>{data.titulo}</strong>
        {data.notas && <details><summary>Notas guardadas</summary><p>{data.notas}</p></details>}
        {!texto && <p>Escribe un objetivo para añadirlo como nota.</p>}
        {texto && !repetida && <>
          <blockquote>{texto}</blockquote>
          <label className="sbo-aceptar">
            <input type="checkbox" checked={aceptado} onChange={e=>aceptar(e.target.checked)}/>
            Autorizo guardar solo esta nota en el borrador de prueba. El audio queda aquí.
          </label>
          <button className="sbo-primary" disabled={!aceptado} onClick={()=>consulta.mutate({
            accion: 'guardar', aceptado, revision: data.revision, texto,
          })}><Check/>{estado === 'nuevo' ? 'Crear borrador con nota' : 'Añadir al borrador'}</button>
        </>}
      </>}
      {(repetida || mensajes[estado]) && <p role="status">{mensajes[repetida ? 'incluida' : estado]}</p>}
      {confirmar && <button onClick={()=>consulta.mutate({accion:'evidencia',revision:data.revision})}>
        <FileCheck2/>Comprobar versión con BRIE
      </button>}
      {estado === 'verificado' && <>
        <p role="status">La versión coincide con Base44 · {data.informe.input_version.slice(0,12)}…</p>
        <small>Pendientes de revisión independiente el contenido, los derechos y el audio. La huella identifica el borrador.</small>
        <button onClick={()=>descargar(data.informe)}><Download/>Descargar evidencia BRIE</button>
      </>}
      {abrir && <Link to="/podcast-factory" target="_blank" rel="noopener noreferrer" preload={false}>
        Abrir Podcast Factory <ArrowUpRight/>
      </Link>}
    </>}
  </section>;
}
