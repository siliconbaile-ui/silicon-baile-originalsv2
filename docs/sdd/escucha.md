# Primera entrega de escucha pública

Un visitante puede abrir un episodio publicado, escuchar su versión autorizada, navegar a Orbital y conservar la reproducción. Un titular puede revisar en privado el material de su capítulo. Se conserva el reproductor de SiliconBaile, el flujo editorial de Podcast Factory y la persistencia de Base44.

## Decisión de arquitectura 001 · Estado de Orbital

**Aceptada para P1 · 10 de diciembre de 2026.** En el punto de partida `fba59e44`, el catálogo, una marca manual de verificación y una respuesta HTTP podían habilitar una fuente que la interfaz presentaba como común. El código de `/api/senal` inicia la cola en el índice cero para cada conexión. La vigilancia comprueba metadatos, CORS y respuesta del montaje.

La autoridad pública en P1 es `GET /api/public/station/orbital/status`. Devuelve `off_air`, modo `none` y valores nulos para flujo, sesión, posición y observación. La escucha de catálogo es individual. Radio Ops conserva el diagnóstico y el acceso a la secuencia por oyente. El servidor comprueba derechos y visibilidad antes de iniciar cada archivo de esa secuencia.

P2 requiere manifiesto aprobado, reloj y sesión independientes del navegador, confirmación del motor, sonda que decodifique audio, frescura temporal y retiro de la fuente. El transporte y sus costes siguen abiertos. La decisión de activar una señal pública corresponde al responsable de producto tras las pruebas de dos dispositivos y 72 horas.

## Contratos y aceptación

| Historia | Contrato o punto de entrada | Aceptación de esta entrega |
|---|---|---|
| RAD-04 · Estado verificable | `GET /api/public/station/{stationId}/status` | Orbital sin certificar devuelve `off_air` y flujo nulo. Otra estación devuelve 404. |
| POD-06 · Episodio visible | `GET /api/public/episodes/{slug}` y `/episodios/{slug}` | Capítulo publicado, original autorizado y metadatos disponibles. El ID existente es el slug estable. El enlace incluye la revisión editorial y la huella del original. |
| RAD-05 · Escucha local | `/a-la-carta`, reproductor del shell, `GET /api/audio/{id}` | Un solo reproductor al navegar. Inicio por gesto, Range, pausa, reanudación por versión y revisión privada separada. |
| Control de acceso | Audio del catálogo, episodio publicado o revisión del titular/administrador | Borrador ausente de la lista y 404 público al abrir la ficha o el audio. Retiro de derechos corta las solicitudes posteriores. |
| Coste de escucha | Presentaciones opcionales de catálogo | Las presentaciones se leen de la caché cuando existen. Escuchar un original no genera una locución facturable. |

El esquema OpenAPI aplicable está en [openapi-escucha.json](openapi-escucha.json). La proyección contiene duración y tamaño medidos disponibles. El idioma desconocido usa `und`. Un capítulo antiguo sin metadatos suficientes conserva la escucha autorizada en el directorio. Para la ficha contractual necesita los datos faltantes. La escucha privada se autoriza en servidor para el titular del archivo asociado o el administrador y usa un enlace temporal.

### RAD-05 · Catálogo en la vista previa de Base44

Al abrir A la carta con datos de prueba, el visitante debe poder identificar el entorno y escuchar la pista de prueba cuando esté cargada. Si está vacío, debe ver el motivo y cómo acceder al catálogo real desde el selector del editor. La consulta y el audio respetan el entorno que seleccionó Base44. En producción se muestran exclusivamente sus propios registros autorizados. La estación mantiene su estado independiente.

### DST-01 · Listado paginado de episodios

`GET /api/public/episodes` devuelve solo ID, título y slug para cada episodio visible. Ordena por ID descendente y acepta un cursor de continuación. Cada solicitud comprueba el estado editorial, los derechos y la ficha de la versión. Un cursor sigue funcionando si se retira el episodio que lo originó. «A la carta» usa la misma consulta y enlaza las páginas de episodios. Los originales del catálogo conservan su lista y su reproducción independiente.

## Trazabilidad y pruebas

[mapa.json](mapa.json) relaciona los 67 requisitos con sus pruebas y los 19 contratos objetivo. Los dos contratos anteriores tienen implementación en este corte. El caso de navegador abarca partes de QA-02, QA-04, QA-05, QA-06, QA-07 y QA-30. Las pruebas de versión y permisos cubren casos de QA-08 y QA-11. Los casos negativos de estación aportan evidencia parcial a QA-29 y QA-62. La aceptación completa conserva los criterios del paquete maestro.

Desde la raíz del repositorio, con Node 24 y las dependencias del lockfile:

```sh
npm ci
npm run test:sdd
npm run lint
npm run build
```

El ensayo de navegador requiere un Chromium local. En Windows usa Edge instalado. Para otro Chromium, define `SDD_CHROME` con la ruta al ejecutable. Inicia el Worker compilado y, en otra terminal, ejecuta la prueba:

```sh
npm run preview:sdd
npm run test:sdd:browser
```

La prueba crea una API Base44 local en memoria y permite peticiones del navegador únicamente al Worker de loopback. El catálogo de prueba incluye un MP3 sintético decodificable, un borrador y una estación sin fuente. Verifica la ficha, los bytes de un rango, la reproducción, el mismo elemento de audio tras navegar, tres anchos CSS y cero solicitudes de micrófono. El proveedor de voz y Aura quedan fuera de este recorrido.

## Revisión y vuelta al punto de partida

El cambio afecta al código de la aplicación. El esquema de entidades es el de la base. Para repetir una versión anterior se puede abrir otro checkout con su SHA y comparar los árboles. Para el entorno alojado, la versión anterior figura en el historial del editor. El ensayo local de recuperación de código y la recuperación de registros, secretos y archivos privados de la plataforma son verificaciones distintas.
