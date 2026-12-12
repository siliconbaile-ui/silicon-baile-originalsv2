# AGT-03 · POD-05 · Del chat al montaje privado

Base de la entrega `f8e4e51`. Solo administración en rama con Datos de prueba. Se conserva el estudio editorial y el circuito de autorización de derechos.

| Historia | Contrato | Aceptación | Caso negativo |
| --- | --- | --- | --- |
| QA-57 · investigar desde el chat | Botón Podcast o /podcast con tema. Investigación del panel, ficha propia o última búsqueda de la llamada. | Tema editable, autorización de búsqueda, enlaces y pasajes visibles. La búsqueda en vivo entrega un comprobante firmado por cuenta con caducidad. | Ninguna consulta automática con el borrador, la transcripción o los archivos. Los enlaces internos y los recibos alterados se rechazan. El modelo de voz nunca recibe el comprobante. |
| QA-56 · convertir la investigación en guion | crearGuionPodcastLya con una lectura o un identificador de investigación en dev, duración, enfoque y aceptación. | Una solicitud de IA sin herramientas. A y B alternan. El título y las líneas se revisan junto a la referencia numerada antes de guardar. | Rechazar hallazgos sin pasajes, referencias inválidas, cifras sin respaldo, otros titulares y uso sin autorización. |
| QA-56 · guardar sin publicar | guardarPodcastLya con propuesta firmada y aceptación explícita. listaPanelPodcastLya para reabrir borradores de esta cuenta. | Usa el Passport propio. Mantiene como máximo tres capítulos abiertos. Guarda un nuevo borrador con fuentes, sin original, separado del historial de voz y de la memoria. | No sobrescribir episodios previos. Rechazar una propuesta de otra cuenta, vencida o alterada. No insertar grabaciones en radio ni catálogo. |
| QA-56/57 · producir, corregir, escuchar | Editor de bloques de Podcast Factory dentro del diálogo. | Elegir voces distintas. Calcular antes de autorizar. Reproducir una frase o el montaje. Tras corregir una línea solo cambia su huella. | No sintetizar al abrir, al editar, al reanudar ni ante rechazo. Invalidar el montaje al modificar el guion y evitar reproducir audio sobre una llamada activa. |

Las fuentes del borrador permiten revisar el contenido. Una referencia no garantiza la exactitud de la paráfrasis. Las correcciones humanas requieren revisión editorial. Se usan datos sintéticos y fuentes públicas para las pruebas.

## Cómo probarlo en la rama

1. En Agent Connect, abre Lya con una cuenta administradora y Datos de prueba. Para un capítulo nuevo, la cuenta necesita su Startup Passport y un cupo libre.
2. Usa **Podcast** o escribe `/podcast Observatorio ALMA en Chile` y pulsa **Abrir** o Ctrl + Enter. Fuera de una llamada, también se reconoce «Crea un podcast sobre…». Durante la llamada solo el comando explícito desvía el texto al estudio. Los adjuntos permanecen en el borrador privado.
3. Revisa el tema antes de autorizar la búsqueda. También puedes elegir una investigación con pasajes o las fuentes de la llamada. Indica el enfoque, autoriza la redacción y revisa el diálogo con las referencias.
4. Guarda el guion y elige dos voces. Si sigues en llamada, termina la llamada antes de reproducir o editar. Pulsa **Calcular uso**. Autoriza únicamente las frases pendientes.
5. Edita una sola línea, pulsa **Guardar y calcular** y comprueba cuántas frases están pendientes. Tras el montaje puedes escuchar en el estudio y al volver al chat. La escucha privada caduca para nuevas reproducciones a los cinco minutos.
6. Para retomar un montaje, abre **Podcast**, elige el capítulo y las mismas voces, pulsa **Calcular uso** y **Montar sin generar**. Si aparecen caracteres nuevos, revisa las voces y el guion antes de autorizar.

## Evidencia del 12 de diciembre de 2026

- En la rama de Base44 con datos de prueba, la búsqueda sobre ALMA devolvió tres fuentes. ElevenLabs permitió leer un pasaje público. La IA de Base44 redactó un diálogo de tres intervenciones con una fuente citada. Se rechazaron el acceso anónimo, el comprobante modificado y la generación sin aceptación.
- Se creó un borrador privado. El reintento de guardado conservó el mismo capítulo. Las pruebas locales también cubren solicitudes simultáneas por titular en una misma instancia del servidor. La exclusión entre instancias independientes queda fuera de esa garantía.
- ElevenLabs generó las tres frases con dos voces en 219 caracteres. Tras corregir la segunda se generaron solo 77 caracteres. Las huellas SHA-256 de la primera y la tercera pista se conservaron. Los montajes de 12,49 y 12,51 segundos decodificaron correctamente con FFmpeg.
- La interfaz de la rama reabrió la versión corregida, comprobó las voces y la segunda frase, calculó cero caracteres pendientes y reprodujo el MP3 en el editor y en el chat. La captura del ensayo y los audios quedan fuera del repositorio. El ensayo no incluyó otra llamada de voz en directo.
- La compilación y la revisión estática pasaron. La batería SDD incluye 89 pruebas de lógica y 6 pruebas de navegador con datos de prueba locales. El caso de podcast cubre el tema, los permisos, las fuentes, el montaje, la corrección, la reapertura y la reproducción en el chat.
