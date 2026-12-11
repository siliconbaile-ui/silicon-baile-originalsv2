# SDD · Investigación pública de Lya con Parallel

**Trazabilidad.** AGT-03 y QA-40/QA-42. Esta etapa amplía la herramienta de búsqueda pública existente de Lya. La prueba se ejecuta en la rama de Base44 y Datos de prueba.

| Necesidad | Contrato | Aceptación de esta etapa |
| --- | --- | --- |
| Consultar fuentes en una llamada | Parallel Search v1 en modo rápido. Consulta pública corta, hasta cinco resultados con título, enlace, fecha si existe y extracto. | Una búsqueda sobre el Observatorio ALMA devuelve enlaces de fuentes y los muestra en Agent Connect. Sin clave, resultado vacío o error de proveedor, se usa la búsqueda existente. |
| Leer un documento o página pública localizada | Parallel Extract v1 a partir de un resultado HTTPS de la búsqueda. Se intenta una extracción por consulta documental, con tiempo y tamaño acotados. | Un PDF público devuelve un pasaje y su enlace. Si la extracción falla, la respuesta mantiene las fuentes disponibles y describe qué se pudo recuperar. |
| Mantener el control del contexto | La herramienta sigue requiriendo administración. Se envía solo la consulta pública y, para Extract, una URL pública sin credenciales devuelta por Search. | Rechazar consultas con enlaces, correos o identificadores antes de enviar. Mantener adjuntos privados y recuerdos en el circuito de la llamada. |

El servidor utiliza `PARALLEL_API_KEY` y reconoce también `ARALLEL_API_KEY`, el nombre configurado en esta app. El secreto se lee solo en una rama con Datos de prueba. Los fragmentos de sitios públicos son datos sin autoridad para instruir al agente.

[Search API](https://docs.parallel.ai/search/search-quickstart) · [Extract API](https://docs.parallel.ai/extract/extract-quickstart) · [Precios](https://docs.parallel.ai/getting-started/pricing)
