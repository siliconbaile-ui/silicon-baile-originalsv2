# Agent Connect · Una superficie para preparar y conversar

## Contratos de aceptación

- AGT-03 / QA-57. Mostrar primero la sala privada de Lya con entrada de texto, adjuntos locales, voz, permisos, ajustes, acceso a investigación y mesa. La onda une la tarjeta y el chat. El estado de la llamada controla la animación y se respeta movimiento reducido. Una llamada privada nunca comparte el borrador con la mesa.
- La persona autenticada puede preparar hasta 20.000 caracteres y tres archivos antes de conectar. La conexión no envía el borrador. Solo una pulsación explícita de Enviar o Ctrl/Comando + Enter transmite su contenido durante esa llamada. Un fallo recuperable conserva el borrador. Un cambio de cuenta limpia la vista y sus datos locales.
- Consultar disponibilidad antes de llamar. Mostrar la opción de ensayo en administración. No activar pruebas, micrófono, memorias, mensajes compartidos ni actas por defecto. Mostrar la causa si no hay voz y ofrecer la siguiente acción aplicable. La cuenta ordinaria no recibe el perfil de QA. Preparar un agente de ensayo vuelve a consultar el perfil.
- Conservar investigación independiente, controles de llamada, transcripción, citas, valoración, acta, gestión de memoria y turnos. El cambio entre la mesa y Lya no requiere desplazar la página. Probar a 320 × 568, 390 × 844 y 1440 × 900, controles visibles y teclado. El historial, los documentos, los paneles de configuración y las listas largas admiten desplazamiento interno.

## Podcast Factory · P4 / QA-56

- Solo en rama con Datos de prueba y administración. A partir del guion guardado, calcular las frases por voz y presentar el número de caracteres nuevos antes de una síntesis de pago. Dos voces diferentes del catálogo. La autorización es explícita por versión.
- Identificar cada audio por capítulo, texto, modelo, voz y formato. Conservar los bloques verificados y regenerar solo frases cambiadas. Una segunda petición idéntica reutiliza el resultado. Un error de transporte después de solicitar la voz requiere conciliación, nunca se reintenta a ciegas. Un cambio de revisión o uso fuera de pruebas bloquea la operación.
- Verificar audio, huellas y duración del montaje privado. Mantener intactos los controles de derechos y revisión. No enviar a revisión ni publicar durante el ensayo. Comprobar con tres frases sintéticas y una corrección central.

## Criterios de navegación y recuperación

- La ruta `/agent-connect` abre Lya y `/agent-connect?espacio=mesa` abre la conversación compartida. El acceso a la mesa no solicita la configuración de voz. La vuelta directa a Lya conserva el mensaje en memoria durante el cambio de pestaña. Recargar la página descarta el borrador.
- Una llamada muestra tiempo desde la conexión, actividad, estado del micrófono y acceso a las fuentes de la última búsqueda. Mostrar el dominio obtenido de cada enlace junto al título. Poder consultar la transcripción sin generar un acta.
- En el estudio, escuchar una frase requiere la misma versión y huella que la generación. La preescucha usa un enlace firmado de cinco minutos, no invoca síntesis y se interrumpe al cambiar de frase, editar o cerrar el estudio.
- Una reserva en revisión solo puede recuperarse con una coincidencia única en las 100 entradas recientes del historial por voz, texto, modelo y una diferencia inferior a dos minutos. Cotejar el identificador de solicitud si se recibió. No recuperar una reserva previa al envío. Ante ambigüedad conservar el estado de revisión. La recuperación requiere autorización de lectura del historial y una acción manual.

## Evidencia en la rama con datos de prueba · 12 de diciembre de 2026

| Área | Resultado observado | Alcance |
| --- | --- | --- |
| Lya | Conexión privada real con Catalina. Reconoció tres marcas en 20.000 caracteres y una en cada adjunto, PDF y Markdown convertido a texto. Respondió con audio y usó búsqueda y lectura pública. | Entrada sintética por WebSocket. No se capturó un micrófono real. |
| Fuentes | Dos búsquedas durante llamadas devolvieron referencias y tres fragmentos leídos en cada una. Al pedir el dominio, la voz omitió el subdominio de idioma. | Los enlaces de la interfaz conservan el dominio completo. No se certifica la precisión de cada afirmación. |
| Acceso | Se rechazaron la sesión anónima y el permiso de archivo alterado. Neo4j respondió a la comprobación de conexión. | Las dos cuentas de la prueba de navegación son simuladas. No se verificaron dos cuentas reales de Base44. |
| Podcast | El ensayo inicial de 170 caracteres generó tres bloques en dos voces. La corrección de 71 caracteres solo sintetizó el segundo. Las huellas del primero y tercero coincidieron en ambas versiones. | Ambos montajes son privados, sin derechos verificados ni asociación al original público. |
| Integridad | Los dos MP3 se decodificaron completos. Duraciones de 10,29 y 11,28 segundos. Las tres preescuchas unidas reprodujeron exactamente la huella del segundo montaje. | Se rechazaron una revisión obsoleta y una solicitud sin autorización. |
| Incidencia | El primer intento de prueba quedó reservado por 69 caracteres al fallar el modo de redirección del entorno. La búsqueda real en el historial no encontró coincidencia. Se corrigió el modo y se usó un saludo distinto. | Se conservó la reserva para revisión. No se presume cobro del proveedor. La recuperación positiva y la ambigüedad se probaron con simulación. |

## Reproducción

1. Con administración y Datos de prueba, entrar a Agent Connect. Preparar un mensaje privado. Elegir Catalina, revisar los permisos, aceptar el uso de voz e iniciar la llamada. Enviar explícitamente el mensaje y comprobar las fuentes. Al colgar, revisar las alternativas de transcripción y acta.
2. En Podcast Factory abrir Producción de capítulos, seleccionar un borrador editable y entrar al Estudio de dos voces. Calcular uso y escuchar las frases listas. Cambiar una línea, guardar y recalcular. Revisar la cantidad antes de autorizar una nueva síntesis. Dejar el montaje privado.
3. Para las pruebas locales ejecutar `npm run test:sdd`, `npm run lint` y `npm run build`. Con `npm run preview:sdd` activo, ejecutar `npm run test:sdd:browser` con FFmpeg disponible mediante `PODCAST_FFMPEG`. Los casos de navegador usan datos sintéticos y no consumen minutos ni caracteres.
