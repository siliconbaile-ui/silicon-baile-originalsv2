# Investigaciones de Lya y memoria del cliente

AGT-03, QA-40, QA-42 y CMD-03.

| Flujo | Contrato | Aceptación |
| --- | --- | --- |
| Encargar una investigación | La cuenta inicia una solicitud de tema público con autorización explícita. El identificador de solicitud se conserva en los reintentos. Base44 registra el encargo antes de llamar a Parallel Task Lite. | Cerrar la llamada no interrumpe el encargo. Otro titular no puede leerlo, actualizarlo ni guardarlo. Un reintento con el mismo identificador recupera la solicitud existente. |
| Consultar el grafo editorial | Consulta parametrizada de hechos aprobados, vigentes y públicos con `accessMode: Read` de Neo4j Query API. En producción se usan credenciales dedicadas de solo lectura. | Solo pasan a Parallel coincidencias públicas con fuente HTTPS. La falta de coincidencias o una caída del grafo permite buscar por web y queda identificada en el resultado. |
| Recibir un aviso | Parallel envía `task_run.status`. Base44 valida la firma del cuerpo original y la hora, comprueba el run registrado y consulta su resultado en Parallel antes de aplicar una transición terminal. | Una firma falsa, un evento viejo o un identificador ajeno no cambia datos. Repetir un envío completo no duplica el resultado. La consulta manual permite recuperar resultados aun si no llega el aviso. |
| Decidir qué entra en memoria | El resultado queda en el historial privado. Solo un resumen breve editado y confirmado por el titular con permiso vigente se guarda como recuerdo separado. | La verificación de correo, el registro, la llamada, los archivos y el webhook no crean recuerdos personales. Guardar dos veces conserva un solo recuerdo. La revocación impide nuevas escrituras y aplica el flujo de borrado existente. |

## Separación por entorno

### QA-40 · Comprobación de la entrega automática

En una rama nueva se registra una solicitud única con un tema público y el destino de la rama. Se observa el historial privado sin solicitar conciliación. Para acreditar la recepción, el diagnóstico del titular administrador debe asociar un evento firmado con la ejecución registrada. La finalización automática exige además un informe con fuentes y `finalizadaPor = webhook`. Un resultado recuperado mediante consulta conserva su origen aunque luego llegue un aviso. Una petición sin firma se rechaza antes de acceder al registro y el informe por sí solo no crea memoria personal.

El diagnóstico del entorno de prueba distingue entrada, validación y conciliación mediante estados de texto fijos. Excluye cuerpos, cabeceras, identificadores, consultas y respuestas de los proveedores.

### Configuración

La prueba usa solo Datos de prueba en la rama. Las cuentas de Base44 se comparten, por lo que las memorias de QA usan un identificador separado en Neo4j. Los registros de investigaciones se filtran por titular y entorno. La integración utiliza `PARALLEL_API_KEY` o el alias existente `ARALLEL_API_KEY`. Con `PARALLEL_WEBHOOK_SECRET`, el servidor suscribe la ruta HTTPS `/api/lya/parallel-webhook` del host de vista previa validado. `PARALLEL_TASK_WEBHOOK_URL` permite indicar explícitamente ese destino si el host recibido por SSR es interno. Solo se acepta un host de rama de esta app.

En el servidor, `NEO4J_RESEARCH_USERNAME` y `NEO4J_RESEARCH_PASSWORD` corresponden exclusivamente al lector editorial. En QA se puede verificar la consulta fija con la credencial ya configurada y modo de lectura explícito. La escritura de un recuerdo solicitado por el titular usa el flujo de memoria privada.

Una publicación futura requiere activar `LYA_TASK_PRODUCTION` y preparar el lector dedicado. Mientras falte ese lector en producción, una búsqueda autorizada puede continuar con fuentes web e indicar que el grafo no estuvo disponible. Este cambio se prueba solo en la rama.

## Evidencia del 11 de diciembre de 2026

- La compilación y lint pasaron. El conjunto SDD pasó 49 pruebas y omitió una que requiere FFmpeg. En el navegador se probó con respuestas simuladas la llamada multimodal y el historial de investigación con guardado explícito.
- Se cargó el código en la rama `codex/sdd-lya-investigaciones` de Base44. La ruta de webhook está accesible desde fuera y devolvió 401 sin firma. La lista sin sesión también devolvió 401. La consulta pública de Neo4j en modo Read respondió correctamente. Para el tema de diagnóstico «SiliconBaile Orbital» devolvió cero coincidencias aprobadas.
- Con autorización explícita se registró `InvestigacionLya`. Se verificó que la regla de lectura del esquema identifica al titular. El esquema es compartido y la prueba creó registros solo en Datos de prueba.
- La tarea real sobre ALMA quedó en una sola investigación al repetir la solicitud. Parallel devolvió un resumen, cinco hallazgos y seis fuentes. Esa primera ejecución pasó a completada por consulta.
- La tarea real sobre Paranal devolvió cuatro hallazgos y una fuente. Parallel confirmó que ambas ejecuciones tenían la URL de la rama y el evento `task_run.status` registrados. No se observó un evento firmado de Parallel para esas ejecuciones. Se recuperó el segundo resultado mediante consulta después de la espera.
- Un POST de prueba enviado desde fuera de Base44 con una firma válida devolvió 204 para un identificador sintético desconocido. Otro POST sin firma devolvió 401. La prueba de firma se retiró del código al concluir. El receptor conserva evidencia de cualquier aviso auténtico que llegue tarde, aun si ya existe un resultado obtenido por consulta.
- Antes de guardar se verificó que el informe no había creado memoria. Base44 rechazó un guardado sin sesión, sin confirmación del extracto y sin consentimiento general. Tras autorizar la memoria en Datos de prueba, se guardó solo el texto sintético elegido. Dos envíos conservaron un solo recuerdo. Al borrar ese recuerdo, Neo4j confirmó que ya no estaba y el historial volvió a indicar que no estaba guardado. Se revocó el permiso temporal para restaurar la configuración inicial de la cuenta de prueba.

[Parallel Task](https://docs.parallel.ai/task-api/quickstart) · [Webhooks de Task](https://docs.parallel.ai/task-api/webhooks) · [Modo de lectura de Neo4j](https://neo4j.com/docs/query-api/current/routing/)
