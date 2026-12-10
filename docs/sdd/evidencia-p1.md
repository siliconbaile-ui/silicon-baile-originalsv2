# Evidencia de la primera historia

**Corte del 10 de diciembre de 2026, 15:29 UTC.** Base del repositorio `fba59e446c3820cbbb676b31b3a2dd58d0618262`. Implementación `d5160ecb54f1707152eea4f3d1550e17d5893284`. El ajuste posterior en la prueba de navegador identifica por referencia el reproductor global al entrar a la cabina, que también contiene dos decks de preescucha. El código de la aplicación es el mismo. Ejecución por Codex.

| Verificación | Esperado | Observado | Entorno y alcance |
|---|---|---|---|
| QA-01 · identidad | Una app y un repositorio identificables | El editor indica la conexión con `siliconbaile-ui/silicon-baile-originalsv2`. El checkpoint actual en vivo corresponde a la fusión de diseño de Agent Connect. El SHA de la rama principal coincide entre GitHub y el sandbox de Base44. | Consulta de solo lectura. App con terminación `4d534193`. |
| P0 · inventario | Reconocer el sistema conservado | En la base hay 40 archivos de ruta, 32 esquemas en Git y tres workflows. La CLI pudo consultar el recuento de cada una de las 32 entidades en el entorno de datos `dev`. | Consultas sin exportar filas. La disponibilidad de un esquema no comprueba sus permisos para cada rol. |
| QA-20 · restauración | Recuperar el código del punto de partida | Bundle verificado y restaurado en un checkout separado. Ambos árboles dieron `e7d125f872b8c4d615e0aff004041d852dab12d6`. | Solo código. Recuperación de archivos privados, secretos y datos operativos pendiente. |
| Runtime | Compilar el punto de partida y la entrega | React 19, TanStack Start, Worker. Lint y compilación de cliente y servidor completados. | Node 24 en Windows. |
| QA-06/29/62 · estado | Una estación sin certificación queda fuera del aire | 200 de estado con `off_air`, flujo y observación nulos. Una marca manual de montaje queda excluida. | Worker local y pruebas de contrato. Sonda y ensayo de continuidad pendientes. |
| QA-05/07/08/11 · acceso y versión | Escucha autorizada y aislamiento de borradores | 206 con los bytes solicitados del MP3. Ficha, HTML y audio del borrador devolvieron 404. Retiro y revisión distinta bloqueados en pruebas de servidor. Titular y administrador conservan la revisión privada. | Base44 simulado en memoria. La autorización se ejecuta en el código de aplicación. |
| QA-02/04/30 · recorrido | Gesto explícito, continuidad y control local | Inicio por teclado, audio decodificado, mismo elemento al navegar, pausa y reanudación por versión tras recargar. Orbital sin desbordamiento horizontal a 390, 768 y 1440 px. Cero solicitudes de micrófono. | Edge con Playwright sobre el Worker compilado. Un dispositivo. |
| Integridad SDD | Referencias válidas de requisito, prueba y contrato | 12 módulos, 67 requisitos, 67 identificadores QA y 19 contratos objetivo. Se verificaron los campos de las respuestas de estación, episodio y error. | Matriz técnica. Los criterios de otras fases conservan su estado de aceptación. |

**Cómo reproducir.** Los comandos y el fixture están en [la historia de escucha](escucha.md). Resultado de este corte: diez pruebas de servidor, contrato y trazabilidad aprobadas, más un recorrido de navegador aprobado. El fixture sirvió material sintético en loopback. Solicitudes a proveedores de voz en esa prueba: 0.

**Integración pendiente de aceptación.** Recuperación de datos de plataforma, recorrido con cuentas distintas en Base44, accesibilidad completa del shell y certificación de 72 horas con dos dispositivos. La aprobación editorial, la fusión y la publicación corresponden al responsable del proyecto.
