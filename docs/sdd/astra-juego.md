# Astra 6.3 · revisión de la nave

Base ec9b2d1. La fase 1 de temas ya está en main. Se conserva el reproductor, las rutas y la capa de voz.

| Historia | Contrato y archivos | Aceptación y prueba negativa |
| --- | --- | --- |
| HUD-26 | PlayerBar, SalonOrbital, ColaDj y estilos de estación | Un único pie permite reabrir una mezcla y controlar audio. El salto al fundido o relevo continúa en la escena. Un título largo nunca empuja el mando, los dígitos de orden o los retratos. |
| VIAJE-26 | Recepción, giro 360°, mapa y mando | Al cruzar los dos pisos se conservan destino, pausa, cola y posición. En pantalla pequeña no se ocultan acciones. |
| RITMO-26 | AudioAnalyzerBridge y lectura de canales del motor DJ | Escuchar ambos canales ponderados sin conectar otra salida. El silencio y la voz no se muestran como tempo medido. |
| CUERPO-26 | KinematicRigController, CrowdChoreographer, HeroPerformers, ZeroGravityPhysics | Apoyo de pies, gestos distintos, mezcla y vuelo sin saltos. En modo reducido se elimina deriva ornamental. No atribuir una voz desconocida a un retrato. |
| LUZ-26 | SceneDirector y salón Three.js | Presupuesto adaptativo, liberación de recursos y visibilidad a ambos lados del salón. No presentar resultados de GPU emulada como medición de un móvil físico. |

Pruebas de cada fase con typecheck, lint, build, test:sdd y recorridos locales en los tamaños de la especificación. Revisión en rama de Base44 sin publicar.

## Extensión del contrato de personajes y transporte a Blender

1. Permitir material corporal con procedencia y licencia. Conservar el original fuera de la compilación. Capa base de movimiento capturado, reloj en pulsos, articulaciones y acentos aditivos, apoyo y amortiguación al soltar.
2. Exportar un viajero de revisión GLB con su movimiento para inspección en Blender. Validar la vuelta por GLTFLoader, las cotas, los nombres de articulación, texturas, materiales y la duración. Ningún archivo arbitrario sustituye a los anfitriones aprobados.
3. Objetivo de producción para héroes con 52–65 huesos, influencias normalizadas (hasta cuatro), LOD, KTX2 y expresiones ARKit donde existan. Un retrato, la amplitud de voz y un dibujo de referencia no equivalen a esa captura.
4. Comparar AgX, entorno PMREM, luces y reflejos a distintas escalas. Los efectos de pantalla completa y WebGPU requieren evidencia de coste y compatibilidad antes de activarse. Priorizar la estabilidad del flujo sobre la resolución forzada.

### Procedencia del movimiento del salón

The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.
[CMU Graphics Lab](https://mocap.cs.cmu.edu/) · [Salsa 60_01](https://mocap.cs.cmu.edu/subjects/60/60_01.amc), SHA-256 d06e823aeb985cfa9382ac54c09a0ed4cd716e34e68a90f535065974dfc7201f. Usar dentro de la experiencia, sin revender datos. Doce curvas de gesto relativas, muestras 301–1257 cada cuatro fotogramas, empalme suave de 15 muestras. Se adaptan a un ciclo escénico de 16 pulsos a 120 BPM nominales, sin atribuir ese tempo a la grabación original. Los ejes se normalizan y limitan para el traje. Las pisadas dependen del control y del apoyo local. No es una reconstrucción literal del bailarín.

## Integración de Blender en la nave

| Historia | Implementación | Comprobación |
| --- | --- | --- |
| BL-01 | `scripts/astra-exportar.py` lee una escena ya guardada. Exporta únicamente Viajero y su armadura, sin el plató. | Exigir 52 huesos, visor separado, tres acciones útiles y origen Blender. Reabrir el GLB en Three.js. |
| BL-02 | Cargar el traje desde la misma aplicación solo al caminar. Una figura por visitante, su rumbo y su posición se mantienen al resolver la carga. | Comparar altura, suela y orientación con el traje de reserva. Sin iluminación o cámara heredadas. Un archivo inválido conserva el control local. |
| BL-03 | Un mismo personaje cruza el salón, las escaleras y la mezcla. Se libera el esqueleto al abandonar la escena. | Dos cápsulas, pausa, movimiento reducido, subida, aterrizaje, recarga del marco sin envío y continuidad musical. |
| BL-04 | Proyecto de Blender con escenario independiente del GLB. | Abrir una copia aparte, comprobar marcadores de baile, flotación y marcha. Ningún cambio del archivo de trabajo original. |

### Entrega del viajero

- La fuente de edición es `SiliconBaile-Salon.blend`. El archivo de juego se obtiene con Blender en segundo plano, `--disable-autoexec --python-exit-code 1 --python scripts/astra-exportar.py -- Viajero-Salon.glb`. Copiar el resultado `Viajero-Salon.glb.gz` como `src/components/silicon/radio/nave/viajero.glb.gz` y ejecutar `node --test tests/astra-blender.test.js` antes de actualizar la revisión.
- La cabina conserva la cámara y las luces del juego. Se usa gzip nativo y se admite un servidor que ya lo haya descomprimido. La prueba del marco conserva la política de scripts restrictiva y bloquea una descarga a propósito para comprobar el traje de reserva.
- Los gestos de brazos, muñecas y manos siguen los clips de Blender. La posición, los apoyos en pendiente, la pelvis y el giro responden al control del visitante. Las acciones de edición duran ocho, cuatro y dos segundos. La referencia de movimiento se mantiene en los metadatos del GLB.

## DJ Astroturista en la consola

| Historia | Criterio de aceptación | Verificación |
| --- | --- | --- |
| DJ-BL-01 | Al entrar al salón aparece el DJ en su mesa. Si falla la descarga, la figura de reserva ocupa la cabina y el visitante conserva el control. | En móvil, devolver 503 para los modelos y comprobar la reserva. Recargar el marco y comprobar que el viajero y DJ Astroturista cargan desde sus GLB. |
| DJ-BL-02 | Durante una mezcla automática las manos siguen el plato que suena y el desplazamiento del fader durante el cruce. Cuando llega una entrevista, el DJ escucha. La pausa devuelve al DJ a su postura de reposo. | Comparar los gestos con la reproducción real de tres archivos locales en los dos elementos de audio. Comprobar la flotación, el relevo a voz y la vuelta a Radio. |
| DJ-BL-03 | Durante la intervención manual la mano acompaña el crossfader que el visitante controla en la consola. | Con dos WAV locales en reproducción, llevar el crossfader a sus dos extremos mediante teclado y comprobar que coinciden el porcentaje mostrado y la posición que recibe el DJ. |

El recorrido automático está en `tests/pista-v9-navegador.js` y la comprobación de la consola manual en `tests/salon-navegador.js`. Ambos usan el worker de la compilación local en 8796 y el proxy de prueba en 8798 con `--sin-ensayo`. Los audios de estas pruebas se generan en memoria. El render de Blender y las capturas del navegador documentan visualmente la colocación del personaje y la escala de la consola.

### Identidades y actuación en el salón

- El visitante conserva el casco y el control de desplazamiento. El DJ usa el rostro autorizado de Alfi, auriculares y traje azul grafito. Los 10 segundos del vídeo personal sirven como referencia local.
- Comprobar en Consola la expresión, los apoyos de mano, la dirección de la mirada, el plato activo y ambos sentidos del fundido. En reposo se detienen los vinilos. El contraplano evita atravesar la cabeza.
- Comprobar la pista con público vestido, sombras y galería. Verificar en móvil y escritorio los turnos de los agentes y el regreso a la mezcla. El canal conjunto solo se atribuye cuando el evento identifica al hablante.

### DJ-10 y NAV-10 · Actuación y carga por etapas

- En Consola, el DJ conserva rostro y auriculares. El visitante mantiene su casco. Escenario muestra una pose relajada asimétrica, manos sobre las superficies, con desplazamiento de peso, mirada hacia el canal en uso y transición suave al auricular. Verificar el encuadre en vertical y horizontal y el contacto con los dos platos y el fader. Ningún gesto debe depender del número de cuadros.
- El vuelo conserva los cinco tramos con baja tasa de cuadros. Al pausar u ocultar la página se congela. Una interrupción de WebGL permite reintentar o entrar directamente. Si falla la etapa del salón, conservar el reproductor, dar salida y permitir la recuperación dentro de la misma vista.
- El Observatorio conserva el fondo anterior durante la transición. Una respuesta atrasada no sustituye el destino actual. Las descargas GLB tienen plazo, un reintento limitado ante fallos transitorios y una figura de reserva ante error persistente. Al salir se cancelan sin crear otra escena. Probar 503, interrupción de red, datos erróneos y cancelación. Ninguna recuperación inicia llamadas ni emite audio nuevo.
