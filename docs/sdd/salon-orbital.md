# Salón de Silicon Baile · SDD de la nave

13 de diciembre de 2026 · base f7c56fa · codex/sdd-avatares-orbital

La puerta sigue siendo /orbital-radio. B2Bytes conserva registro, ascenso, recepción, Cowork y el borrador de cada empresa. El salón se abre dentro del Observatorio de Silicon Baile. Las rutas nunca transportan conversaciones, adjuntos ni identificadores de clientes.

| Historia | Contrato y aceptación | Prueba negativa |
| --- | --- | --- |
| RAD-02 · Recorrer dos pisos | #observatorio → #salon-orbital. Recorrer esclusa, consola y cabina alta con teclado, puntero o táctil. Volver a la ventana o a Radio. | Entrar nunca inicia audio, voz, cámara ni una operación de escritura. La radio no descarga la sala hasta entrar. Con WebGL ausente queda el plano funcional. |
| RAD-02 · Cuidar el ritmo | Cámara con destinos acotados, pausa explícita y movimiento reducido. Una vista por pantalla. Liberar los recursos al salir. | No mantener bucles ocultos ni reproducir material por cambiar de piso. |
| AGT-03 · Distinguir personajes | Lya y Alfi se relevan en la guía escrita. DJ Astroturista conserva identidad artística separada en la consola. Una llamada ya consentida tiene prioridad. Usar el proveedor y controles de Agent Connect. | No confundir la guía con un agente conectado, atribuirle una escucha o animar los labios de otra persona. Sin clonación ni transferencia de sesiones de B2Bytes. |
| POD-05 · Grabar en 03 Crear | Toma local tras permiso explícito, máximo 60 s. Escuchar, descargar o descartar. El archivo queda en la memoria de la pestaña hasta salir del salón. | Una denegación, cierre o permiso tardío libera las pistas. No grabar con llamada o radio activa. |
| QA-29, 31–33 del paquete 2027 · Revisar | BRIE local en seco. Distinguir fuente no disponible, vacía, contradictoria, vencida y presente. Calcular SHA-256 del audio, versionar el objetivo y exportar el registro pendiente. | Sin autoridad para aprobar, promover memoria ni contabilizar créditos. Sin progreso se bloquea. Hasta tres revisiones por toma. |
| POD-05 · Sala de escucha | Acceso al mezclador A/B y al estudio existentes. Revisar el corte propio con un archivo local elegido por la persona, sin transferencia. | No insertar la música en el catálogo, exportar fotogramas, añadir a parrilla ni activar publicación desde el salón. |
| AGT-03 · Vista compartida | Cada rol recibe el nombre del lugar y su función en la guía. Adjuntar en la conversación real de Lya exige acción propia. El vídeo de referencia permanece local. | Sin captura silenciosa, acceso a otras ventanas, cámara permanente ni reenvío a otro agente. |

## El viaje de preguntas

La sala ocupa el lateral 03 Crear en contacto con 02 Silicon Baile. La consola se abre hacia el club. Al subir se llega al estudio con dos micrófonos y ventanal. El mapa 2D da acceso equivalente. La oficina de mando 01 queda detrás y fuera de esta experiencia. No se deducen dimensiones ni aislamiento acústico físico del plano conceptual.

El piloto BRIE de B2Bytes en sgBrie.js describe seis etapas con datos sintéticos. Aquí cada paso es verificable por una persona.

1. Percibir. Lya pregunta qué momento merece ser contado. Se puede simplemente mirar.
2. Comprender. Alfi pregunta a quién debería llegar y qué tendría que quedar claro. La persona corrige la interpretación.
3. Producir. Proponer una entrada y una pausa. DJ Astroturista permite comparar alternativas autorizadas en la consola.
4. Validar. Revisar fuentes, escuchar las dos voces y corregir solo la frase elegida en el estudio de Lya.
5. Consolidar. Guardar únicamente el borrador aprobado en su espacio. Ningún envío a la otra aplicación. La memoria personal en Aura requiere un consentimiento independiente.
6. Evolucionar. Pedir una mejora al volver y proponer otro ensayo. Sin autoaprendizaje ni emisión automática.

La pregunta de control sigue la investigación sobre [entendimiento compartido de Clark y Brennan](https://www.cs.cmu.edu/~illah/CLASSDOCS/Clark91.pdf). Dar una referencia concreta, dejar responder y confirmar antes de avanzar.

## Dirección del corte de revisión SB001

| Tramo aproximado | Decisión |
| --- | --- |
| 00:00–00:58 | Bienvenida íntima de Lya agente, traje claro, ventanal, paso a Alfi. Separar a los personajes de las personas del puente. |
| 00:58–02:00 | Esclusa, consola y antena. Diálogo a dos, micrófonos cercanos, tiempo para respirar. La antena es una referencia narrativa, sin salida real al aire. |
| 02:00–02:50 | Entrada de DJ Astroturista. La luz azul y el cobre señalan la mesa. El tempo y la tonalidad mencionados son guion, no mediciones de pistas. |
| 02:50–03:32 | Maniobra de la flota. Los nombres en el relato no implican patrocinio. |
| 03:32–05:00 | Llegada del capitán y cambio de traje. Tabla de madera con mezclador, onda azul, público, anillos. La persona conserva el control del fader. |

## Segunda entrega · condiciones de aceptación

- Conservar la voz de Lya Zd4IDDMASsg4bR4owiSg. Comprobar el espacio Grant, roles, versión, herramientas, coste y aislamiento por empresa. El perfil editorial de Alfi requiere verificación propia.
- Ensayar una única conversación [multivoz](https://elevenlabs.io/docs/eleven-agents/customization/voice/multi-voice-support) con identificación fiable del turno, [interrupción](https://elevenlabs.io/docs/eleven-agents/customization/conversation-flow), silencio y cierre. Si falta identificación mantener plano conjunto. Exigir saludo, réplica, interrupción y reconexión sin duplicar el borrador. Una voz sintetizada no acredita vídeo interactivo.
- Usar contexto de la escena local. Para mirar una aplicación, la persona debe [elegir la superficie](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getDisplayMedia) cada vez y revisar un fotograma antes de enviarlo a un destinatario con [entrada multimodal compatible](https://elevenlabs.io/docs/eleven-agents/customization/multimodal-input). Cancelar, cambiar de destinatario o cerrar detiene las pistas y descarta la previsualización. Probar rechazo, caducidad y dos empresas. Cámara, pantalla y micrófono son decisiones separadas.
- Repetir en Datos de prueba la secuencia de investigación, guion, generación por bloques, corrección de una frase y escucha privada. Comprobar que los demás bloques conservan su huella y que el catálogo no cambia. Parallel permanece desactivado.

## Corte de revisión del 13 de diciembre

1. Entrar por Orbital Radio → Entrar a la nave → Salón 3D. Arrastrar para mirar. Las teclas 1, 2 y 3 cambian de estación. G abre el mapa. La vista de mapa queda disponible cuando el navegador no tiene WebGL.
2. El icono de película abre el corte privado desde el disco del visitante. Elegir el MP4 de cinco minutos y pulsar «Mostrar fotogramas en el salón». Los monitores muestran referencias locales, sin transmisión en directo. Salir del salón libera la referencia.
3. Estudio → Mi toma → Grabar mi voz. Detener, escuchar, describir el objetivo y revisar con BRIE. Descargar audio e informe antes de salir. La huella identifica los bytes del audio. Por sí sola no acredita hechos, consentimiento editorial ni derechos.
4. Local, sobre f7c56fa. Compilación y lint correctos. Pasaron 104 pruebas SDD existentes y 3 de BRIE. En navegador local pasaron el recorrido del salón con SB001 y micrófono sintético en siete configuraciones de pantalla, dos pruebas del observatorio, el regreso a B2Bytes y una llamada simulada de Bitácora. La principal de Base44 se probó hasta el Observatorio. Las videollamadas reales quedan pendientes.
5. Para la última fase se reserva la ampliación de la pista social, el centro privado de mando de B2Bytes al fondo de la planta alta y el ventanal de doble altura del pódcast. Mantener la conexión lateral 02–03 y el acceso directo sin escaleras.

La ampliación sigue el [contrato de la segunda pasada](salon-v2.md), con criterios de aceptación y pruebas negativas definidos antes del cambio.

## Revisión panorámica · 13 de diciembre de 2026

Base del editor y GitHub 620c13d, árbol idéntico a e3d7027. Se conserva el flujo de [Bitácora en Base44](salon-base44.md). La rama de revisión es codex/sdd-salon-panoramico. El vídeo SB001 se consulta en el dispositivo del titular. Ningún fotograma forma parte de la aplicación.

| Historia | Contrato y aceptación | Prueba negativa |
| --- | --- | --- |
| SB-S4-01 · Pista | Alternar vista general y balcón. Reflejos, ventanales curvos, pasarelas altas y 32 figuras de baile y encuentro. La consola muestra al personaje DJ Astroturista y permite ver la mezcla de cerca. | Sin señal de público real ni reproducción por entrar. Con el corte local, ocultar al DJ 3D en vez de superponerlo al fotograma. |
| SB-S4-02 · Acceso | El mirador de mando muestra una carta celeste decorativa y permite volver la vista hacia la pista. Conservar 01–05 y la puerta exterior sin sesión. | No hay datos operativos, escritura, acceso directo al mando ni roles nuevos. |
| SB-S4-03 · Entrevista | Plano de los dos anfitriones y dos planos individuales, elegibles también en móvil. Las manos, respiración y miradas siguen la escena. Pausa y movimiento reducido detienen los ciclos. | La cámara evita la mesa. Mantener el encuadre vertical y teclado sin invadir campos de texto. Si se pierde WebGL, sigue funcionando el plano. |
| SB-S4-04 · Voz privada | Un solo enlace de ElevenAgents. La voz real activa un indicador conjunto si el emisor no es identificable. Mostrar subtítulos durante la llamada y detener el audio al interrumpir. | No atribuir palabras a partir de una etiqueta escrita, ni abrir un segundo micrófono. Sin perfil autorizado, mostrar el bloqueo y conservar la guía local. |
| SB-S4-05 · Evidencia de borrador | Tras la confirmación del servidor, permitir comprobar y descargar la huella BRIE de la revisión actual del guion y sus notas. Ámbito por titular, Passport y versión. | No enviar la toma, inferir derechos ni consolidar. Detectar otra cuenta, cambios de texto, revisión obsoleta y relectura inconsistente. Sin consultas al proveedor o al grafo. |

La evidencia separa pruebas con entidades locales, ejecución en el sandbox de la rama y recorrido por el editor. Las pruebas de voz simuladas no acreditan una sesión real.
