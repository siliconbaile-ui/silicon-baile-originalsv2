# P2 · Manifiesto editorial y contingencia

| Requisito | Aceptación |
| --- | --- |
| RAD-03 | El manifiesto fija estación, revisión de política, ventana UTC y medios. Alterar su contenido rompe su huella. Una ventana vencida bloquea la escucha. |
| RAD-04 | El estado de ensayo incluye la huella que aceptó el origen, la sesión, el segmento y la versión. Las sondas comparan sesión y bytes, prueban energía y avance y guardan la evidencia por red. |
| RAD-07 | Revalida los permisos del máster y el original vinculado antes de servir. Si cae el principal se abre una sesión para la reserva autorizada. Sin candidato, devuelve 503. |
| RAD-02 | El origen de referencia de Node admite el mismo manifiesto y masters PCM. Corre en loopback. El despliegue de un origen duradero de estación sigue siendo una decisión operativa. |

El manifiesto de ensayo vive en Datos de prueba, como registro administrativo de mantenimiento. Lo vinculan la referencia `orbital-p2-manifiesto-ensayo` y la huella SHA-256 del contenido. Cada medio es WAV PCM mono 16 kHz alineado a tramos de dos segundos. `Tres tonos` conserva su original MP3 y el manifiesto referencia el derivado PCM. La reserva es un archivo propio. Ninguno de los dos másteres PCM se incluye en el catálogo de escucha individual.

La vista previa de Base44 sirve los medios de prueba con la misma función de selección que el origen de referencia. La descarga de los bytes se hace desde el almacenamiento privado y se valida antes de servir. La decisión de reserva se refleja en una sesión distinta. Una solicitud con una sesión desactualizada recibe 409 y el reproductor vuelve a consultar el reloj. El ejercicio local permite simular la caída del principal y de ambos medios sin afectar a otros oyentes.

Para repetir contra el origen Node, guarda una copia del manifiesto y los WAV nombrados por su SHA-256 en un directorio privado. Ejecuta `npm run orbital:origen -- <manifiesto.json> <carpeta>` y, en otra terminal, `npm run orbital:sonda`. No guardes enlaces firmados, sesiones de usuario ni credenciales en los manifiestos.

## Captura de 72 horas

En dos equipos conectados a redes distintas, abre la misma rama de Base44 con Datos de prueba. En Orbital Radio despliega **Registro de 72 horas**, elige la red y copia la misma hora futura de **Inicio compartido (UTC)**. Inicia ambas capturas antes de esa hora. Las muestras previas sirven para comprobar conectividad. La ventana común dura 72 horas desde el inicio acordado.

Mantén ambos navegadores y sus sesiones activos. El almacenamiento es local por origen de vista previa. La suspensión del equipo, cambios de dominio de la vista previa o huecos de más de 65 segundos se reflejan en la evidencia, sin reconstruir muestras. Al final, exporta ambos JSON y ejecuta `npm run orbital:comparar -- red-a.json red-b.json`. Comprueba cobertura, discrepancias, fallos y coincidencias de segmento. Las redes declaradas se validan con dos conexiones reales. El registro inicial de un solo equipo no certifica dos redes ni habilita emisión pública.

Para cotejar solo el arranque, ejecuta `npm run orbital:comparar -- --arranque red-a.json red-b.json`. Ambas capturas deben estar iniciadas antes de la misma hora UTC y registrar una muestra válida en los primeros 65 segundos. Deben compartir al menos un segmento con la misma sesión y huella en los primeros cinco minutos. El resultado informa por separado la evidencia completa de 72 horas.
