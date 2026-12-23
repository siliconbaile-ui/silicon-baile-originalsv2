# CAT-01 · Originales de Alfi en revisión

Historia: Diego importa los originales de ElevenLabs, elige canciones, mezcla y vuelve a bailar con el mismo transporte.

Contrato: recorrer List Assets con `next_cursor`; conservar MIME y SHA-256; deduplicar por contenido y guardar los identificadores de origen. Audio y vídeo se almacenan por separado. Importar exige administrador y datos dev en rama. No modifica catálogo público, programas, derechos aprobados ni configuración de agentes. Las referencias de voz y borradores quedan fuera del banco DJ.

Aceptación: lote reanudable por archivo, errores visibles, biblioteca de vídeo privada reproducible, canciones disponibles en banco privado, mezcla A/B y salida a pista sin desmontar audio. Probar denegación sin admin/dev, paginación, duplicados con distinto nombre, fallo de descarga y original sin URL. Contrastar móvil/escritorio en Base44 y registrar límites reales.

Fuentes: https://elevenlabs.io/docs/api-reference/assets/list . El historial musical no equivale a List Assets; se concilia por separado y no se declara completo sin exportar originales.

## Corte 2026-12-23

La importación privada de List Assets terminó con 93/93 originales procesados: 71 registros nuevos y 22 duplicados por SHA-256, sin errores. El banco `DJ Astroturista · Ensayo privado V6` contiene 23 audios reproducibles en el entorno dev; los vídeos permanecen en `ArchivoVideo` y no detienen el reproductor. La exportación directa de las 14 variantes visibles en `ElevenMusic/history` sigue pendiente porque el endpoint de historial no expone esas generaciones y la descarga web devolvió `Failed to fetch`; no se inventan URLs ni se marcan como importadas.

La cabina conserva la conversación en el salón. El diagnóstico de voz ahora distingue una configuración activa de DJ Astroturista de la voz original de Lya y deja el dúo bloqueado hasta verificar la versión autorizada con ambas voces.

