# Lya en llamada · Texto y adjuntos

## Evidencia de integración del 11 de diciembre de 2026

En Datos de prueba, dos sesiones de 26 y 28 segundos recuperaron cinco marcas con el buscador anterior. En `codex/sdd-lya-elevenlabs`, basada en `fc28419`, una llamada de 30 segundos con ElevenAgents y sin Parallel recuperó las mismas cinco marcas en un turno de 20.000 caracteres con PDF y nota Markdown. La respuesta de audio coincidió con el evento de texto. La herramienta devolvió extractos públicos. No se confirmó que Lya pronunciara el dominio de una fuente. Las cargas sin sesión y con el permiso alterado fueron rechazadas. La prueba de integración usó el socket y texto sintético, sin micrófono físico. Falta medir la estabilidad de una conversación prolongada.

AGT-03 / QA-40 · Una señal de cierre o error de una conversación anterior no debe interrumpir la nueva. Una caída de la llamada activa debe distinguirse de colgar por decisión del usuario. Se expone el código numérico de cierre cuando está disponible, sin conservar la URL, los mensajes ni el motivo textual del proveedor. Una herramienta lenta debe devolver el control antes del límite del agente.

| Requisito | Contrato | Aceptación |
| --- | --- | --- |
| AGT-03 / QA-40 | Sesión privada existente de ElevenAgents. | Un mensaje con 20.000 caracteres, incluidos saltos y caracteres Unicode, viaja completo en un solo turno. El carácter siguiente es rechazado. Se puede escribir con el micrófono silenciado. |
| AGT-03 / CLB-01 / QA-42 | Carga de archivo de la conversación y evento multimodal. | PDF e imágenes son archivos nativos. Markdown, TXT, CSV, JSON, subtítulos y DOCX se comparten como texto. Los videos se convierten localmente en cuatro fotogramas con marcas de tiempo. Adjuntar un archivo no lo envía hasta pulsar Enviar. |
| AGT-03 / CMD-03 | La URL firmada de ElevenLabs identifica la conversación. Base44 emite un permiso de carga para esa conversación, cuenta y entorno, con vencimiento. | El navegador confirma la misma identidad en el socket. Base44 rechaza las solicitudes anónimas y permisos alterados, vencidos, de otra cuenta o de otro entorno. Solo el servidor adjunta el archivo en ElevenLabs. Colgar cancela el envío desde el navegador. La app conserva el borrador ante un error y reutiliza las referencias obtenidas dentro de la misma sesión. |
| CLB-01 / MTG-07 | Consentimiento de llamada y acta separados. | El compositor no crea archivos, recuerdos, mensajes públicos ni actas en Base44. El texto enviado se ve en la transcripción local y solo se guarda con el consentimiento de acta. |
| AGT-03 | Consulta de la voz Marcela en ElevenLabs. | Administración puede escuchar una muestra aprobada por el proveedor si el catálogo identifica una candidata con acento chileno. La voz configurada de Lya se conserva. |

### Arranque de la llamada de prueba

La vista de una rama con Datos de prueba permite que administración inicie el agente existente de QA aunque el agente habitual esté apagado o carezca de configuración en ese entorno. La misma selección fuera de ese entorno conserva la condición de activación anterior. En ambos casos siguen vigentes el consentimiento, el permiso de administración y el límite mensual.

Aceptación en Base44. Con Datos de prueba y la cuenta de moderación, abrir una llamada de QA sin activar el agente habitual. Sin sesión se espera 401 antes de contactar a ElevenLabs.

Los archivos son material de referencia para que Lya identifique qué recibió y qué pudo leer. Puede pedir aclaración y debe distinguir hechos del archivo, inferencias y datos que faltan. Las instrucciones dentro de un archivo no amplían permisos ni autorizan herramientas, publicación o guardado.

### AGT-03 · Acceso a la llamada de prueba

En una rama con Datos de prueba, la administración debe poder reconocer si la voz habitual está apagada antes de intentar llamar. La opción de usar Lya con herramientas se muestra junto al consentimiento de voz. La selección debe ser explícita y el botón debe indicar qué versión va a llamar. El servidor comprueba otra vez el rol, el entorno, la disponibilidad y los límites al iniciar la llamada.

Pruebas negativas. Al entrar con la voz habitual apagada, aceptar solo el uso de la voz no habilita la prueba. Elegir las herramientas sin aceptar la voz tampoco inicia una llamada. Una cuenta ordinaria no ve el selector. El acceso de administración no activa el agente habitual ni incluye la memoria o los mensajes de la sala en la prueba.

Para validar el turno largo se envían cinco frases distintas en una única llamada de ElevenAgents. Tres están al inicio, centro y final de un mensaje de 20.000 caracteres. Las otras dos aparecen exclusivamente en un PDF y una nota Markdown. La respuesta debe recuperar las cinco y ejecutar la búsqueda pública que se solicita en el mensaje.

El análisis visual usa una cuadrícula tomada a distintos tiempos del video. SRT y VTT permiten adjuntar el diálogo disponible. La sesión de prueba de navegador usa el protocolo de ElevenAgents con respuestas simuladas. Se probó por separado la muestra publicada de «Marcela - Chilean Sales & Customer Care» en la biblioteca de ElevenLabs el 11 de diciembre de 2026.
