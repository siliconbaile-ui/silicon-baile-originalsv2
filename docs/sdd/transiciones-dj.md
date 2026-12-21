# DJ-07.2 y DJ-09 · Transiciones de la sesión privada

Base local `b1f1633`, rama `codex/sdd-pista-v9`, Windows y Node 24.19.0. El recorrido parte de **Mezclar → DJ automático** y usa el transporte de la aplicación.

| Historia | Contrato y aceptación | Caso negativo |
|---|---|---|
| DJ-07.1 · Elegir el tratamiento | En cada fila, **Fundir** conserva el cruce musical y **Voz** protege un pódcast o una pista mixta. La elección se mantiene al reordenar y se aplica al entregar la selección. | Una extensión, un ID, la duración o la procedencia privada no indican el contenido. No guardar preferencias en servidor. |
| DJ-07.2 · Música continua | Dos pistas en Fundir comparten como máximo cinco segundos o un tercio de la más corta. La suma de los cuadrados de las ganancias equivale al cuadrado del volumen. | Si el segundo plato tarda, falla o se queda sin datos, conservar el primero al nivel elegido y retirar el indicador de cruce. |
| DJ-07.2 · Palabra completa | Voz se reproduce al nivel elegido desde el inicio hasta el fin. Solo la música adyacente baja al salir o sube al entrar. Dos voces se suceden sin superponerse. | Una precarga, una pausa o una búsqueda no deben arrancar la segunda voz antes del fin de la primera pista. |
| DJ-09 · Estado verificable | `dj.cruce` requiere reproducción confirmada de ambos platos. `dj.protegeVoz` identifica un relevo que protege la palabra. | Ignorar firmas, eventos y rechazos de una carga obsoleta. Al promover una carga pendiente, esperar su respuesta sin repetir la solicitud. |
| EST-01 · Recuperación de carga | A los 5 s sin avance, la consola ofrece saltar. A los 12 s, vuelve a cargar la pista una vez desde el último punto disponible. Si sigue estancada durante 12 s, permite reintentar o elegir otra pista. | Las firmas vencidas se descartan. La espera se suspende al pausar. Una búsqueda bloqueada también vence. |
| EST-02 · Límite de fallos | Una vuelta de errores agota los saltos automáticos. El usuario conserva la selección y puede retomar desde otra pista. | Los cortes a 350 ms no reinician el contador. Se recupera el margen tras 10 s continuos de avance, al terminar una pista o al elegir una nueva manualmente. |
| EST-03 · Relevo y edición en vivo | Al ceder A/B, toma la pista audible dominante desde su posición, conserva el volumen general y lleva el resto de la selección en el orden elegido. Al reorganizar la cola activa, conserva el plato que suena. | Si se quita la pista que suena, exige elegir Terminar esta pista, Saltar ahora o Cancelar. Al terminar la única pista retirada, la sesión deja de tocar incluso en bucle. |
| EST-04 · Recuperar el punto del relevo | Mantener la posición solicitada mientras llegan firma y metadatos. Un reintento automático o manual de la misma pista recupera ese punto o el avance confirmado. | Saltar a otra pista invalida el destino anterior. Una firma obsoleta no reproduce y un evento repetido de metadatos no vuelve a aplicar una posición consumida. |
| EST-05 · Entrega de platos vivos | Si la fuente dominante está lista y vigente, el motor conserva el elemento de audio, el grafo y la posición; la cabina libera su propiedad al transporte persistente. Entre músicas, el saliente baja y el dominante llega al nivel automático durante 180 ms nominales, sin crear otro reproductor. | Si la pista está pausada, buscando, cerca del final, desfasada o sin datos, conservar el camino de recuperación EST-04. Una pista Voz no mantiene un saliente audible. Pausa, salto, fin y cierre liberan ambos platos. |

El catálogo ofrece título y colección. El banco de ensayo proyecta el título y los archivos locales usan el nombre. Ninguna fuente proporciona un tipo editorial obligatorio. La mención explícita de pódcast o episodio propone **Voz**. Los demás conservan **Fundir**, una preferencia de reproducción que se puede cambiar. No se analiza el contenido sonoro ni se alteran permisos o derechos.

## Verificación

En la raíz, ejecutar `node --test tests/dj-pista.test.js tests/transiciones-dj.test.js`. Las pruebas usan platos controlados y una firma simulada. No acreditan escucha acústica, acceso al banco ni funcionamiento en un dispositivo real.

Resultado local del 15 de diciembre de 2026 sobre la base indicada con los cambios de la sesión. Pasaron las 12 pruebas, incluidas la promoción de un intento pendiente sin reiniciarlo y la entrada musical después de una voz sin duración precargada. `npm run lint` y `git diff --check` sobre el cambio del DJ terminaron sin errores.

Para una escucha manual, añadir música, una grabación hablada y otra canción. Marcar la segunda como Voz y comenzar. Comprobar la primera y la última palabra, repetir con dos canciones y pausar durante el fundido. La mezcla debe reanudarse sin reiniciar la segunda canción ni duplicar pistas.

## EST-04 · Verificación directa en Base44

- Rama de revisión `codex/est-04-continuidad-audio` (`6b28848a6100e0223b544c9e`).
- La rama anterior quedó fusionada y de solo lectura. La nueva parte de `9ab722596bbbd4ebaf91b05055913230bdf2478b`, que contiene EST-03 (`a310af7d28a63a7d3cb2957ffef224070193a6cb`) sin diferencias en los archivos del motor DJ, consola y pruebas revisados.
- Antes del arreglo, tres de cuatro casos nuevos reprodujeron reinicios a cero: firma vencida (9,25 s), reintento manual tras dos demoras (6 s) y reintento tras avance confirmado (8 s). El caso negativo de salto a otra pista ya pasaba.
- Después del arreglo: 25/25 pruebas dirigidas, typecheck, lint y build correctos. Suite SDD: 108 aprobadas, una omitida, ninguna fallida. Entorno: sandbox de Base44, Node 24.22.1, platos controlados y firmas simuladas.
- El recorrido de navegador requiere Edge, ausente en el sandbox. Se descargó Chromium Headless Shell en la caché temporal, pero el lanzamiento falló por falta de `libglib-2.0.so.0`. No se instalaron dependencias del sistema ni se modificó la infraestructura.
- Pendiente: recorrido real en móvil y escritorio, medición del silencio y del nivel en el relevo A/B con crossfader en A, B y centro, escucha de una entrevista real sin solape. Ninguna llamada de voz o publicación fue iniciada.

## EST-05 · Continuidad del relevo A/B

Base de trabajo `bcf34e413346dd80cbf4574e95a9fad6f586fa95` (EST-04), rama `codex/est-04-continuidad-audio`. Se conserva el transporte persistente y la selección privada; los elementos manuales se mueven al host del motor, no se duplican. La elección al centro conserva A cuando ambos suenan. El saliente queda disponible para precargar la próxima pista al terminar la entrega. La rampa usa interpolación de potencia, no análisis editorial ni corrección de fase de las grabaciones.

### Evidencia de regresión

- Seis casos nuevos del motor fallaban antes del cambio. Después del arreglo se añadieron tres casos negativos adicionales: fuente no vigente/búsqueda, saliente Voz y salto o cierre en plena entrega. Total dirigido: 34/34.
- La prueba `tests/relevo-est05-navegador.js` recorrió la app con Chromium Headless Shell 151.0.7922.34, a 390 × 844 y 1440 × 900, con WAV sintéticos de 60 s, selección de cuatro pistas y la entrevista marcada Voz. Los seis relevos A, B y centro conservaron elemento, fuente, contexto en ejecución, avance de posición, cola y retorno desde el baile. No se observaron eventos pause, seeking, loadstart, emptied ni play en el plato dominante durante cada relevo.
- Un AudioWorklet de QA mide la suma de las ganancias del contexto manual, ahora propiedad del motor. Cada caso registró 224 bloques en los primeros 650 ms. Ninguno registró silencio sostenido por debajo del 25 % de la referencia RMS. Este umbral y la ventana corta permiten detectar cortes, no certificar sonoridad perceptual. La señal final respecto de la referencia fue aproximadamente +0,2 %, -0,1 %, +0,7 % en móvil (A/B/centro), y +0,1 %, -0,4 %, -8,8 % en escritorio. En centro hay variaciones instantáneas por la suma de ondas distintas: el pico medido fue 1,42 veces la referencia, por debajo del límite de ensayo 1,5. No equivale a una escucha acústica física.
- La prueba extensa `tests/pista-v9-navegador.js` avanzó en móvil por embarque, reserva/recuperación de modelos, mezcla automática, fundido, baile, gravedad y cuatro tamaños de mando. Se detuvo esperando Entrevista.wav después de las rotaciones: la última captura muestra que la cola había vuelto a Bahía.wav. No se declara aprobado el recorrido completo ni se atribuye sin más el fallo al audio. Pendiente estabilizar esa comprobación y repetir ambas anchuras.
- El navegador se habilitó con Chromium y bibliotecas/fuentes Debian descargadas y extraídas únicamente a `/tmp/sb-browser-deps` (sin instalar paquetes del sistema ni cambiar infraestructura). Capturas en `/tmp/sb-est05-capturas` durante el ensayo. No se usaron datos reales, llamadas ni generación multimedia de proveedores.

### Repetir la prueba

Compilar con `npm run build`. En una terminal ejecutar `npm run preview:sdd`; en otra, `node scripts/bitacora-local.js --sin-ensayo --medir-relevo`. Ejecutar `node --test tests/relevo-est05-navegador.js`. El navegador por defecto es Edge; con Chromium instalado, usar `DJ_BROWSER_CHANNEL=chromium`. La bandera del proxy habilita únicamente el módulo de medición de QA en loopback; no agrega rutas de producción. `DJ_FOTOS` puede apuntar a un directorio temporal de capturas.

Pendiente EST-06: asegurar un recorrido amplio reproducible sin que las rotaciones consuman la ventana de la pista esperada; repetir las decisiones Terminar/Saltar/Cancelar, el último archivo, la entrevista íntegra y escuchar en teléfonos reales.

## EST-06 · Cierre del recorrido automatizado

Se completaron dos recorridos del navegador, móvil 390×844 y escritorio 1440×900 con movimiento reducido, incluyendo mezcla musical, pistas Voz de 23 y 18 s reproducidas íntegramente según `HTMLMediaElement.played`, edición Cancelar/Terminar/Saltar y fin de la última pista retirada incluso en bucle. No se observó solape de pistas Voz. Las limitaciones del render por software y los comandos reproducibles están en [pista-v9.md](pista-v9.md). No se alteró el motor de EST-05. Pendiente escucha humana y escritorio con animación normal.

## EST-07 · Convivencia de mezcla y conversación

La llamada adquiere un permiso exclusivo de foco del transporte antes de iniciar la conexión. El motor DJ conserva el plato pausado, deshabilita cambios de reproducción y solo lo reanuda si era el mismo motor activo, turno y cuenta. No reanuda una pausa manual. La cabina manual queda detenida hasta una acción explícita del usuario. Dos pruebas integradas con mezcla y voz simuladas (móvil/escritorio) y una prueba de radio pública pasaron; [evidencia y límites](voz-alfi-v9.md).
