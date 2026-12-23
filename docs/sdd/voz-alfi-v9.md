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

## EST-07 · Conversación privada y foco de audio (Base44)

Rama `codex/est-04-continuidad-audio`, base EST-06 `e49a67457ad156adb977a3c224a09c4c706994db`. En la prueba de navegador se reprodujo un defecto: al conectar una conversación privada, el DJ se pausaba, pero el botón Reproducir y la navegación de pistas seguían disponibles. El estado de pausa por sí solo no garantizaba exclusividad de la voz.

| Contrato | Comprobación |
|---|---|
| Foco desde la conexión | El motor adquiere un permiso antes de iniciar la solicitud de llamada; pausa el transporte y bloquea el inicio, salto, búsqueda y aplicación de cola. La cabina manual también pausa y no transfiere platos mientras el foco de voz está activo. |
| Liberación segura | Al colgar, recibir rechazo o cierre anómalo, liberar ese permiso. Solo reanudar el motor o fuente que estaba activo antes de la llamada, si conserva la sesión, el turno y el usuario. Una pista ya pausada no arranca. El identificador de turno de fuente impide recuperar un audio anterior si el nuevo todavía espera carga. |
| Identidades, subtítulos y micrófono | El dúo recibe una sola actualización de contexto. Las respuestas con el mismo event_id no duplican texto. El turno marcado de Alfi se muestra como Alfi, y la llamada individual usa Lya. Una interrupción corta la cola del altavoz. El micrófono silenciado transmite únicamente ceros y recupera la señal tras activarlo. |
| Privacidad y acta | Comprobar antes de solicitar voz. Ningún micrófono antes de consentimiento ni de una firma disponible. La descarga de transcripción y el guardado del acta son acciones separadas; solo se envía el acta al RPC de prueba tras su consentimiento propio. |

### Evidencia final

- Antes de corregir: el caso EST-07 falló en el navegador porque el transporte de la mezcla seguía habilitado en llamada. Después: dos recorridos del dúo aprobados (390×844 y 1440×900; este último con DPR 0,5 y movimiento reducido). Se verificaron la recuperación del mismo elemento y fuente, la posición, pausa manual, rechazo de firma, cierre 1011, identidad, interrupción y liberación de pistas del micrófono. El navegador transmitió PCM de un oscilador local no nulo; se comprobaron tramas de ceros al silenciar y tramas no nulas al reactivar. No se capturó un micrófono físico.
- Un tercer caso de navegador, radio pública en móvil, aprobó el rechazo de permiso de micrófono sin socket, la recuperación de la fuente y el cierre 1011.
- Seis pruebas adicionales de navegador aprobadas: tres de Lya (texto de 20.000 caracteres, adjuntos Markdown/DOCX/PDF, consentimiento de QA, herramientas e investigación con aprendizaje confirmado), dos de Podcast Factory (montaje simulado, corrección y escucha privada sin colgar) y una de Bitácora (consentimientos independientes). En el caso de adjuntos no se activó la rama opcional de video MP4 porque no había ffmpeg del sistema.
- 72 pruebas dirigidas de voz, cabina y DJ aprobadas; suite SDD general 108 aprobadas, una omitida. Lint, typecheck y build correctos. Las suites dirigidas y general comparten algunas pruebas.
- Se usó Chromium Headless Shell 151.0.7922.34 en el sandbox Base44. Las dependencias y fuentes del navegador se restauraron en /tmp, sin instalar paquetes del sistema. Se aisló también la persistencia local de Wrangler para evitar reutilizar el Worker anterior y su caché de compilación.

### Repetición

Compilar con `npm run build`, iniciar `npm run preview:sdd` y ejecutar `DJ_BROWSER_CHANNEL=chromium node --test tests/salon-duo-navegador.js` (móvil y radio). Para escritorio, `DJ_BROWSER_CHANNEL=chromium DJ_TEST_WIDTH=1440 node --test --test-name-pattern="dúo simulado" tests/salon-duo-navegador.js`. En equipos con Edge no es necesaria la variable del navegador. Los casos se ejecutan con datos de fixture locales y WebSockets interceptados; no son llamadas facturadas.

Pendiente para aceptación final con proveedor: disponibilidad real de la versión Grant autorizada, turno efectivo y voz natural de Lya/Alfi, interrupción con micrófono físico, audición en equipos reales y escritorio con animación normal. No se cambió ni se probó en vivo ningún agente externo, no se publicó ni fusionó la rama y no se abrió una llamada real.
