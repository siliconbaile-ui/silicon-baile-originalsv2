# Bitácora 01 · La Tierra por la ventana

Extensión del recorrido de Orbital Radio y del borrador de Podcast Factory sobre main 8b3dc93. El episodio de B2Bytes queda reservado para revisión interna.

| Historia y requisito | Contrato y aceptación | Prueba negativa |
| --- | --- | --- |
| RAD-02 · Entrar en la nave desde la radio | Vista Orbital comparte pantalla con el reproductor. Cabina, Luna, Saturno y ruta interestelar cambian con los capítulos o por temporizador. Permite pausar, volver y reducir el movimiento. | Sin sonido ni micrófono al entrar. En móvil y escritorio ningún control esencial fuera de la ventana. |
| POD-05 · Escuchar y leer el piloto | Once intervenciones ordenadas de Lya y Alfi con subtítulos por turno. La duración la determina el audio. Distinguir narración y fuentes, pistas propuestas y música autorizada. | No solapar voces. La falta de audio debe permitir leer. Nunca presentar una maqueta como voz o avatar acreditado. |
| AGT-03 · Conversar y recuperar el borrador | Selección de interlocutores. Separar sesión de agente real, guía local y petición pendiente de una persona. Transferir únicamente intervenciones elegidas al borrador y recuperar tras recarga. | Sin contactos automáticos, duplicados tras reintento, identidad humana fingida ni publicación. |
| POD · Preparar producción privada | Mantener el guion editable y los papeles en el contrato de producción de dos voces. Los agentes son personajes distintos de los humanos. | No tocar archivos originales, producción, perfiles, identidades o licencias. Registrar por separado las pruebas locales y del proveedor. |

## RAD-02 · Llegada desde B2Bytes tras fusionar una rama

Base de revisión `8a4c50a`. Al cerrar la rama desaparecía la única entrada al viaje. Conservar la puerta externa en `/orbital-radio`, sin parámetros ni sesión compartida.

| Historia | Aceptación | Prueba negativa |
| --- | --- | --- |
| RAD-02a · Entrar a la nave desde la radio | El observatorio visual abre en la misma ventana con o sin ensayo. Cuatro vistas, cambio manual o cada 25 segundos, pausa, movimiento reducido, vuelta al mismo panel. | El visitante sin ensayo que abre un enlace antiguo a #vista-orbital recibe el observatorio y una indicación de disponibilidad. Sin cargar el piloto, el intercomunicador ni borradores. |
| RAD-02b · Mantener el viaje en equipos pequeños | La radio conserva su reproductor y sus estados. Cargar el panorama solicitado al entrar, sin adelantar las demás imágenes. Poder volver ante un fallo de carga. | Sin micrófono, inicio de audio ni escritura por navegar. Probar móvil, escritorio, rotación, pestaña oculta y reducción de movimiento. |
| AGT-03 · Preservar la voz de Lya | Validar un único agente privado de herramientas con la voz original en ambos modos. La preparación verifica un agente existente sin sobrescribirlo. | No usar la voz de otra configuración, no operar sobre perfiles ambiguos, no modificar el agente de emisión. |

Evidencia reproducible en `tests/observatorio-navegador.js`, `tests/puerta-b2bytes-navegador.js`, `tests/bitacora-navegador.js` y `tests/lya-llamada.test.js`. El servidor conserva los permisos de ensayo, titular y consentimiento.
