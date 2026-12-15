# Radio y nave · revisión del 14 de diciembre de 2026

Base de revisión 450313a en Base44, equivalente a c93f852 local. Rama codex/sdd-salon-panoramico. Mantener /orbital-radio, las entradas por fragmento, el regreso con borrador de B2Bytes y los permisos de la versión anterior. Sin cambios en producción.

| Historia | Contrato y aceptación | Casos negativos |
|---|---|---|
| RAD-01/02 · Primer minuto | Escuchar o entrar a la nave desde la portada en escritorio y móvil. Mostrar la fuente y el título de la escucha. El botón principal y el transporte usan el mismo reproductor. Acceso directo al salón y regreso a Radio. | Sin emisión ni catálogo, explicar el estado y permitir revisar la programación y visitar la nave. Sin reproducción automática ni micrófono. No confundir parrilla y directo. |
| NAV-05 · Ventana única | Cinco destinos habituales y el resto agrupado por tarea. En todas las rutas de la aplicación, también acceso y registro, mantener el documento dentro de la ventana. Dividir el contenido extenso en vistas anterior y siguiente al cambiar el tamaño, manteniendo estado, teclado y foco. | Sin perder acciones al reducir altura, navegar o abrir un formulario. Conservar las áreas de edición, historial y diálogos cuando requieran lectura interna, sin bloquear ampliación. |
| SB-S5-01 · Tripulación | Usar el original de B2Bytes de 1254 × 1254 en la portada, el estudio y la consola. La capa de retratos se lee del mismo origen sin adjuntar archivos. Revisar planos generales e individuales, encuadres verticales, pausa, mapa y recuperación al retirar SB001. | Sin atribuir vídeo ni voz en vivo a una ilustración. Al fallar la imagen, conservar la escena y los controles. No incluir vídeo, voces, información de clientes ni nuevas credenciales. |
| SB-S5-02 · Simplificar | Conservar el acceso a los modos de radio, inventario completo de destinos, control de audio, guía, toma local, diálogo de voz y verificación BRIE. | No abrir herramientas de producción o conceder derechos por navegar. No duplicar la sesión. |

El titular autorizó expresamente usar el archivo de la recepción de B2Bytes en esta rama de repositorio público. Origen de la imagen en B2Bytes, src/components/command-canvas/room/portraits/tripulacion.webp, SHA-256 dc083b35160f19863c2ca40491c1598ba542ee2aac4d6b0b3d7f06b0b44aafe2. Se conserva sin editar. Es una ilustración de los agentes.

Verificar con pruebas de escucha, puerta, observatorio, salón, dúo y una matriz de navegación en navegador. Contrastar el árbol de la rama y las pruebas disponibles en Base44. Registrar por separado resultados de simulación, sandbox y proveedor.

## Solicitudes mientras llegan los datos

NAV-05. Cuando se cambia de vista y una consulta amplía la página, conservar la vista elegida y volver al inicio con «Vista anterior». Si el contenido se reduce a una sola vista, volver a su inicio. Una posición libre alcanzada por teclado conserva su desplazamiento al medir de nuevo.

La prueba retrasa la lectura de Solicitudes, entra a la segunda vista antes de que termine la consulta y comprueba el regreso al inicio después de que cambie la altura. Usa datos simulados y verifica 390 × 844.

## Continuidad de escucha durante el embarque

RAD-02. A 390 × 844, iniciar un original del catálogo, entrar al observatorio, abrir el Salón 3D y el estudio, y regresar a la radio. El mismo elemento de audio debe seguir reproduciendo la misma fuente y avanzar durante el recorrido. La navegación no debe pedir el micrófono. Comprobar con un archivo de ensayo.

## Cabina V6

| Historia | Aceptación | Caso negativo |
| --- | --- | --- |
| AGT-03 · Hablar desde Radio | El botón de portada abre el estudio 3D y comprueba el dúo. Un perfil autorizado muestra el consentimiento y el inicio de una sola llamada. | Sin configuración válida se muestra el diagnóstico. Abrir la cabina no pide micrófono ni abre una llamada. La guía escrita permanece accesible. |
| RAD-02 · Lado opuesto | Desde Pista se puede mirar por la galería de estribor y desde Mando se puede mirar desde popa hacia el puente. | El mando sigue siendo privado. Los planos no requieren sonido ni animación continua. |
| POD-05 · Mezclar a bordo | En Consola se abre una mesa A/B dentro del salón. Cargar un audio local por lado, reproducir y cruzar el fader. Cerrar detiene ambas pistas. | Los archivos locales no se suben. Abrir la mesa no reproduce nada. La mezcla del salón no ofrece controles de emisión. |

## AGT-03 · Conversación dentro de la cabina

El mapa, la guía y el acceso directo abren el mismo panel del salón. Ningún control de conversación navega a Agent Connect. Se mantienen el lienzo, la cámara, la toma y el reproductor. El panel se aparta al conectar y los controles de voz permanecen disponibles durante el recorrido.

- Dúo. Usar exclusivamente sesionSalon con versión y consentimiento del dúo. Si no está listo, explicar que Alfi no participa. Nunca iniciar otra llamada como sustitución automática.
- Lya. Consultar estadoVozPruebaLya e iniciarAgente con el consentimiento vigente, sin memoria ni mensajes de la mesa. El perfil de ensayo exige administrador, datos de prueba, verificación del perfil y autorización de herramientas. Elegirlo explícitamente. Los visitantes sin sesión conservan la guía.
- Regresión en tests/salon-duo-navegador.js. Comprobar con sesiones sintéticas que entrar no abre el micrófono, denegar no crea un canal, la elección explícita de Lya no arranca el dúo y el dúo no llama al perfil individual. Cambiar de vista, silenciar, escribir y colgar sin perder la escena ni duplicar conexiones. Una llamada real requiere perfiles habilitados por el servidor.
### AGT-03 · Al colgar en la nave

Una llamada individual con mensajes permite abrir «Transcripción y acta» dentro del salón. Descargar el texto es local. Para redactar y guardar se reutiliza actaLlamada con la autorización independiente de Meeting Studio. Salir del panel y volver no debe repetir la solicitud. Ni las palabras del usuario ni el acta se envían por el mero hecho de colgar. Si la llamada excede los límites del acta, ofrecer la transcripción local completa. El contrato de acta individual no admite conversaciones del dúo. La prueba SB-S4-05 intercepta el servidor, verifica consentimiento y cuenta las solicitudes.
## AGT-03 · Verificar el espacio y el acta del dúo
- Comprobación por POST a /api/cabina-inventario. Solo diagnóstico sin firma, para administradores en rama con datos de prueba. Los cuatro ajustes se resuelven por huellas de Grant, perfil y versión autorizada solo cuando faltan todos. Una configuración parcial bloquea la sesión. Lya conserva su voz original y Alfi usa la misma voz autorizada de Diego / DJ Astroturista.
- La aprobación vincula una versión específica. Una identidad ambigua, un plan distinto, una versión sin permiso o voces ausentes impiden el inicio. No usar agentes de B2Bytes ni sustituir voces.
- Acta del dúo. Separar en la transcripción los turnos del participante y el dúo. Atribuir a Alfi únicamente las etiquetas explícitas de ElevenAgents. No inferir el hablante por posición. Consentimiento propio después de colgar y una sola escritura por envío. Rechazar datos del dúo en el contrato individual.
- SB-S4-06 · El panel de la cabina permite descargar la transcripción y solicitar el acta del dúo con acta-duo-v1. Cerrar y reabrir el panel conserva el resultado. Prueba de integración en la rama con audio de entrada sintético sobre Saturno y ElevenAgents real. Se recibieron dos voces en una sesión de 35 s, tres mensajes y un acta recuperable con consentimiento, sin tareas inferidas. Se retiraron las operaciones temporales de prueba del diagnóstico.
