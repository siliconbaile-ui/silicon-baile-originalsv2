# Startup Connect · Filtros y retirada de consentimiento

| Requisito | Contrato existente | Criterio de aceptación |
| --- | --- | --- |
| STA-02 / QA-32 | listDirectorio y la ruta de Startup Connect. | País, sector y etapa salen de la proyección aprobada. Interés usa el texto que la ficha publica en «Busca». La búsqueda ignora mayúsculas y tildes. Solo se muestra una página de coincidencias. Se distinguen la ausencia de fichas, la ausencia de coincidencias y un error de carga. |
| STA-04 / QA-34 | getMiRed y responderConexion. | Solo el receptor acepta o rechaza una solicitud pendiente. Solo el emisor puede retirarla. Cualquiera de los dos participantes puede retirar su consentimiento después de aceptar. Un tercero no cambia el registro. Una transición concurrente no puede reutilizar un estado anterior. Tras el retiro, la conexión deja de entregar correos y se vacían los dos valores del registro. |

Los filtros y la paginación usan la proyección pública existente de hasta 200 fichas aprobadas. Las fichas ilustrativas conservan su rótulo y quedan en una sección plegable. La búsqueda por interés usa texto declarado, sin inferencias. Quedan pendientes la paginación de la fuente para catálogos mayores, el bloqueo persistente por par, la expiración y el recorrido de dos cuentas reales en Datos de prueba.

## Evidencia del 10 de diciembre de 2026

Worker local con fixture de Base44 y Chromium. El directorio mostró 12 de 14 coincidencias en la primera página y dos en la segunda. Se comprobó el resultado vacío por interés, limpiar filtros y la exclusión de la ficha retirada. La suite mantiene la reproducción de P1, la sonda P2 y su ejercicio de contingencia.

En Datos de prueba de Base44 se retiró una conexión sintética con un cambio condicional. El servidor actualizó una fila, vació ambos correos y rechazó una escritura basada en el estado anterior. Las pruebas unitarias cubren emisor, receptor y un tercero. El flujo con dos sesiones de usuario en Base44 queda pendiente.

El Worker local pasó el recorrido de dos sesiones sintéticas con fichas aprobadas. El emisor consintió el intercambio, el receptor aceptó, ambas sesiones vieron el correo de la otra parte y el retiro lo ocultó en ambas al volver a consultar. Son cuentas del fixture de la suite. El recorrido con las sesiones reales del entorno Base44 permanece abierto.
