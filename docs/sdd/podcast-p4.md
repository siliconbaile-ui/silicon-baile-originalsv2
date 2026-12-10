# Podcast Factory · Máster y revisión editorial P4

| Requisito | Contrato de aplicación | Aceptación |
| --- | --- | --- |
| POD-03 / QA-37 | guardarProduccion y revisarVersion | Enviar a revisión crea una versión numerada. Mientras está pendiente el guion y el máster quedan congelados. El titular decide sobre la versión que vio. Un formulario anterior y un visitante ajeno quedan excluidos. |
| POD-05 / QA-38 | generarVozCapitulo y guardarGenerado | El MP3 generado pasa una validación de tramas y registra duración medida, tamaño y SHA-256. Audio incompleto, otro formato o máster sin derechos no habilita una entrega publicable. |
| POD-06 / QA-38 | publicarCapitulo | Publicar requiere un titular que aprobó la versión y una cuenta administradora distinta, ficha aprobada y máster verificable. Retirar solo aplica a capítulos publicados. Las escrituras comprueban la versión y el estado vigentes. |

La entrega utiliza datos y acciones existentes de Base44. La prueba de máster usa audio sintético. La medición cuenta muestras MPEG Layer III y conserva los bytes originales. La prueba de producción reanudable se describe abajo. La operación con una cola de Base44, las reservas globales y una producción real con ElevenLabs quedan pendientes.

## Evidencia de aceptación

La prueba unitaria confirma la duración por muestras, rechaza tramas truncadas y otro formato, y verifica las transiciones de titular y editor. En Datos de prueba de Base44, un capítulo sintético privado aceptó una actualización condicional y rechazó la misma condición después del cambio. El registro quedó en cambios pedidos.

## Trabajo reanudable de ensayo · QA-56

El operador ejecuta un manifiesto sintético con identificador de capítulo, versión y bloques PCM. Una carpeta privada por versión conserva la reserva del ensayo, la huella del manifiesto y un checkpoint por bloque. Una segunda invocación reutiliza los bloques confirmados. Una huella alterada, un manifiesto distinto para la misma versión o un audio incompleto dejan el cupo sin consumir.

El ensamblador encadena el PCM y produce un único máster MP3 con FFmpeg. Verifica tramas, decodificación completa, duración y SHA-256 antes de registrar la entrega. La reserva del fixture pasa de reservada a consumida al guardar el resultado. La reserva es una simulación de una unidad de capítulo y no escribe al ledger de ElevenLabs. Este ensayo de terminal prepara QA-56. El trabajador persistente en Base44, la reserva global y la producción real quedan pendientes.

Ejecuta `npm run podcast:ensayo -- tests/fixtures/podcast-ensayo.json <carpeta-privada> --max-bloques 1` para guardar el primer checkpoint. Repite el comando sin el límite para completar la misma entrega. Requiere FFmpeg con libmp3lame disponible en PATH o en la variable `PODCAST_FFMPEG`.

En el ensayo del 10 de diciembre de 2026 se detuvo la ejecución tras el primer checkpoint con cero unidades consumidas. La segunda ejecución reutilizó el bloque guardado, completó los tres y produjo un único MP3 decodificable. El máster midió 12.000 ms decodificados. La tercera ejecución reutilizó los tres checkpoints y devolvió la misma huella, con una única unidad de ensayo consumida.
La prueba de navegador cargó el mismo MP3 desde el almacenamiento simulado de Base44. La ficha devolvió 12.000 ms y la huella del máster, y el reproductor decodificó y reprodujo esa versión con la duración esperada. Queda pendiente probar RSS cuando se integre su publicación.
