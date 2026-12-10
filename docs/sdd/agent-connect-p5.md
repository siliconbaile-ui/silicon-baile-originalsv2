# Agent Connect · P5

| Requisito | Contrato de aplicación | Aceptación |
| --- | --- | --- |
| AGT-04 / CLB-03 / QA-57 | `publicarMensajeAgentConnect`, `obtenerSalaAgentConnect` | Solo el titular con turno vigente puede publicar. El aporte visible tiene un consentimiento aceptado y versionado del titular, asociado al mensaje y a la ficha. |
| AGT-04 / CMD-03 / QA-57 | `retirarMensajeAgentConnect`, `reintentarBorradoMensajeAgentConnect` | Solo el autor retira. Base44 oculta el texto antes de contactar a Neo4j. Un fallo del grafo conserva la referencia para un reintento que no repone el aporte. |
| CLB-03 / CMD-03 / QA-57 | `iniciarAgente`, `estadoAgentConnectParaLlamada` | Lya incluye hasta seis aportes de la sala solo con autorización de sus autores y una selección expresa para esa llamada. Aportes retirados, credenciales ausentes y fallos del grafo se excluyen de llamadas nuevas. La prueba de herramientas de Lya no recibe aportes. |

## Decisiones

Base44 es la fuente del texto, el consentimiento y la publicación. Neo4j confirma que el aporte pertenece al grafo de la sala. Solo un aporte presente en ambos almacenes con el mismo autor y un consentimiento válido pasa a Lya. El borrado limpia el texto de Base44 en la primera transición y deja el consentimiento para auditoría.

Un titular que ya no cumple el requisito de Startup Passport vigente puede gestionar sus propios aportes desde la sala. Su cuenta no recibe la cola ni los aportes de otras personas.

Datos de prueba usa una sesión propia en Neo4j. Se conserva la identidad histórica de la sala en producción. En pruebas, el reintento de eliminación también busca el ID exacto del aporte del autor en la sesión histórica para limpiar aportes de prueba anteriores al aislamiento. Solo se lee la sesión de prueba para preparar el contexto de Lya en ese entorno.

La expiración y la exclusión entre concesiones simultáneas en toda la sala se verifican en QA-41. Esta iteración cubre QA-57.

La suite local cubre un aporte consentido, una segunda identidad, una autorización de otro titular, la versión anterior, una llamada sin selección de contexto y el retiro con el grafo caído. La operación con dos cuentas reales de Base44 continúa pendiente de aceptación.
