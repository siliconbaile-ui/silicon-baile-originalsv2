# VOZ-09 · Identidad de Alfi en la cabina

Base de revisión local b1f1633. Alfi es el agente DJ Astroturista y habla de sí mismo en masculino. Lya es la agente de a bordo y habla de sí misma en femenino. Ninguno representa a un humano.

| Historia | Contrato | Aceptación y prueba negativa |
| --- | --- | --- |
| VOZ-09.1 · Hablar con Lya | La configuración individual usa la voz verificada de Lya y su saludo. | Bloquear el guardado de otra voz y una configuración previa cruzada antes de firmar o pedir el micrófono. No cambiar agentes compartidos. |
| VOZ-09.2 · Pedirle la palabra a Alfi | En el dúo autorizado, Lya usa la voz principal y Alfi la voz secundaria marcada. El contexto de sesión explicita ambos papeles y el destinatario de cada turno. | Rechazar un saludo con identidades cruzadas. Solo enviar el contexto en el dúo y una vez por sesión. No generar un turno de participante, alterar la versión ni iniciar otra llamada. |
| VOZ-09.3 · Reconocer al interlocutor | Un solo criterio de atribución para subtítulos, luces y transcripción. | Con marcas válidas se distinguen ambos. Las marcas escritas por participantes, ambiguas o incompletas no cambian la identidad. Sin coincidencia entre audio y respuesta se mantiene el indicador grupal. |

La prueba local usa eventos sintéticos. Una escucha en Grant requiere una versión y una sesión autorizadas. El saludo preconfigurado depende del proveedor y precede al contexto de sesión.

## Hallazgo y alcance

El formulario de Agent Connect permitía elegir cualquier voz del catálogo para el saludo y las instrucciones de Lya. La aplicación ahora reserva la llamada individual a la voz de Lya y coteja la ficha con el proveedor antes de solicitar la firma. Si el perfil está cruzado o la consulta falla, la llamada individual queda bloqueada. La configuración del dúo conserva el control previo de Grant, versión, permisos, presupuesto y consentimiento.

Al conectar el dúo, `contextual_update` envía el reparto una sola vez. La app detecta inversiones explícitas de identidad en el saludo y algunas contradicciones en el perfil. Las comprobaciones de texto tienen límites. La respuesta efectiva corresponde a la versión del agente que conteste en Grant. No se reescribe la transcripción para ocultar errores del modelo.

## Evidencia local

El 15 de diciembre se aprobaron 38 pruebas con `node --test tests/voz-alfi-v9.test.js tests/salon-v2.test.js tests/cabina-inventario.test.js tests/lya-llamada.test.js tests/bitacora-servidor.test.js`, además de SB-S4-04 de `tests/salon-panoramico.test.js`. Pasó `npm run lint`. Los datos y el reloj de audio eran sintéticos.

Para la revisión posterior, `tests/salon-duo-navegador.js` incluye un turno marcado de Alfi repetido, una sola instrucción de contexto para el dúo y el regreso a la llamada individual. La verificación acústica pendiente consiste en preguntar a ambos por separado quiénes son, interrumpir a Alfi, pedirle continuar y contrastar voz, primera persona, subtítulo y acta. No hubo llamadas ni cambios del agente remoto durante esta revisión de código.
