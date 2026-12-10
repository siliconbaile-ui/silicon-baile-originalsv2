# Orbital Radio · P2 en ensayo

## Requisitos y alcance

| Requisito | Código y contrato | Criterio del ensayo |
| --- | --- | --- |
| RAD-03 | `GET /api/public/station/orbital/schedule` y parrilla de Orbital | Proyecta la programación publicada de Base44 a intervalos UTC con inicio inclusivo y fin exclusivo. Vista en America/Santiago. Pruebas de jornadas de 23 y 25 horas, medianoche y solapes. |
| RAD-01 / RAD-05 | `GET /api/radio/ensayo` y reproductor de ensayo | Dos oyentes reciben los mismos bytes para el mismo número de segmento. Un cliente que se incorpora busca el segmento vigente. Reproducción por gesto. |
| RAD-02 | `scripts/orbital-origen.js` | Proceso local separado que conserva su reloj y heartbeat aun sin oyentes. Al detener el pulso, el origen responde 503. |
| RAD-04 / RAD-07 | Sonda de navegador y `scripts/orbital-probar.js` | Lee dos respuestas HTTP. Comprueba PCM, energía, versión y sesión de origen, avance de secuencia, huellas y heartbeat. Caducan los segmentos antiguos y la conformidad visual. El estado público sigue en `off_air`. |

## Decisión de arquitectura · ensayo HTTP segmentado

La parrilla editorial reutiliza los registros `ProgramaRadio` ya publicados. Se proyecta para el día local y los seis siguientes, más un bloque de la víspera que se extienda al día actual. Los minutos inexistentes se ajustan al primer instante representable. Una hora repetida resuelve a su primera aparición. Los solapes se evitan en la edición y, si existen registros históricos en conflicto, se conserva el primer intervalo por orden de inicio e ID. Los espacios sin programación permanecen visibles como ausencia de programa.

El transporte de ensayo usa WAV PCM mono en segmentos de dos segundos numerados por UTC. La repetición de tonos es una fuente sintética de la rama. El panel de Base44 exige una URL de vista previa de rama y Datos de prueba. El proceso de referencia solo escucha en loopback. La sonda se ejecuta como consumidor HTTP independiente del proceso de origen.

La iteración editorial resuelve por reloj el manifiesto persistente de ensayo. Antes de abrir un medio, el origen comprueba las autorizaciones vigentes, la huella del derivado PCM y la del original cuando existe. Una reserva independiente entra en otra sesión. Sin una fuente autorizada o sin ventana, el origen responde 503. Para playout público quedan pendientes la operación del origen independiente, la coordinación de los cambios de sesión entre réplicas y el registro de incidentes. El ensayo de 72 horas, dos redes y la autorización editorial son condiciones para plantear el paso a emisión pública. El contrato de ingreso de observaciones queda para el momento en que haya un principal de servicio y almacenamiento con protección contra repetición.

## Reproducción de la evidencia

Corre `npm run test:sdd`, `npm run lint` y `npm run build`. Con `npm run preview:sdd` en una terminal, ejecuta `npm run test:sdd:browser` en otra. El ensayo usa dos contextos de navegador con el mismo reloj del servidor, comprueba el avance y valida la sonda desde el consumidor de los segmentos.

Para la prueba independiente, ejecuta `npm run orbital:origen` en una terminal y `npm run orbital:sonda` en otra. La sonda imprime un resultado JSON y sale con código distinto de cero cuando falta evidencia.

En la vista previa de Base44, activa Datos de prueba, abre Orbital Radio y usa **Escuchar señal de ensayo** y **Verificar señal**. La parrilla muestra los datos editoriales de ese entorno. Los tonos se generan en código sin usar proveedores de voz ni almacenamiento privado.

## Interfaz de una pantalla · RAD-01 y RAD-05

Orbital ocupa el alto visible del navegador. En escritorio, la portada, Ahora y A continuación, el área de trabajo y el reproductor caben sin desplazar el documento. Fichas extensas, listas largas y la cabina pueden desplazar su propio panel. El control activo y los modos siguen accesibles con teclado.

En móvil, la vista inicial prioriza el vinilo y los dos botones de escucha. Originales, Parrilla, Cabina y Ensayo usan el mismo espacio de pantalla. El reproductor persistente conserva la reproducción al cambiar de modo. El registro de ensayo permanece montado cuando se ve otra pestaña. El distintivo ElevenLabs Grants conserva su tratamiento anterior y comparte el pie tecnológico con Neo4j, Base44 y GitHub.
