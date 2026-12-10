# Podcast Factory · Máster y revisión editorial P4

| Requisito | Contrato de aplicación | Aceptación |
| --- | --- | --- |
| POD-03 / QA-37 | guardarProduccion y revisarVersion | Enviar a revisión crea una versión numerada. Mientras está pendiente el guion y el máster quedan congelados. El titular decide sobre la versión que vio. Un formulario anterior y un visitante ajeno quedan excluidos. |
| POD-05 / QA-38 | generarVozCapitulo y guardarGenerado | El MP3 generado pasa una validación de tramas y registra duración medida, tamaño y SHA-256. Audio incompleto, otro formato o máster sin derechos no habilita una entrega publicable. |
| POD-06 / QA-38 | publicarCapitulo | Publicar requiere un titular que aprobó la versión y una cuenta administradora distinta, ficha aprobada y máster verificable. Retirar solo aplica a capítulos publicados. Las escrituras comprueban la versión y el estado vigentes. |

La entrega utiliza datos y acciones existentes de Base44. La prueba de máster usa audio sintético. La medición cuenta muestras MPEG Layer III y conserva los bytes originales. Las reservas atómicas, el job persistente por bloques, el ensamblado y una producción real con ElevenLabs requieren su propia iteración y evidencia de QA-56.

## Evidencia de aceptación

La prueba unitaria confirma la duración por muestras, rechaza tramas truncadas y otro formato, y verifica las transiciones de titular y editor. En Datos de prueba de Base44, un capítulo sintético privado aceptó una actualización condicional y rechazó la misma condición después del cambio. El registro quedó en cambios pedidos.
