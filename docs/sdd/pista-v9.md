# V9 · Del ascenso al baile

Base c7b1dc4. En el editor se reprodujo el retorno a Radio al actualizar la vista en Recepción. Base44 sustituyó el marco y abrió /orbital-radio sin el fragmento del salón. El código de V8 dependía del fragmento y del estado React de ese documento. No se identificó qué disparó cada sustitución espontánea.

| Caso | Contrato | Verificación negativa |
| --- | --- | --- |
| NAV-09 | Dentro del editor, las vistas internas se seleccionan sin navegar el marco. Al reemplazarlo en la misma pestaña y origen, recuperar sala y cápsula durante 15 minutos. Un vuelo interrumpido vuelve a la terminal. El regreso explícito a Radio borra la marca. | Un ancla auxiliar, un fragmento vacío o Enter al aparecer la terminal no expulsan al visitante. Fuera del marco, conservar enlaces directos e historial. No guardar coordenadas, audio, credenciales, archivos, conversaciones ni datos de una cuenta. Sin almacenamiento, se mantiene el recorrido en memoria. |
| DJ-09 | Desde el paseo abrir Mezclar sin buscar el escenario o acercarse a consola y usar E. Cerrar sin empezar conserva la posición. Escoger dos temas y ceder al DJ devuelve el traje a pista bailando. El control de música permite escuchar el próximo fundido sin reiniciar la cola. | No mover el traje al cancelar. Pausa, siguiente y volver a la mezcla conservan el motor. No simular reproducción, abrir el micrófono o emitir. DJ-07 mantiene fin de sesión al recargar el documento. |
| QA-09 | Probar ambas anchuras en marco, con audio local sintético y una sustitución del marco. Probar el viaje y la mezcla en el editor con la biblioteca privada de ensayo. | Verificar el avance del tiempo, la transición y el segundo tema sin intervención en el cambio de pista. Separar la prueba del navegador de la del sandbox y documentar límites. |

## Segundo corte · Cabina y gravedad

Los contratos de [reparto](voz-alfi-v9.md), [gravedad](gravedad.md) y [mezcla](transiciones-dj.md) se verifican juntos. En pantalla táctil, un toque al centro del mando deja quieto al visitante. Al soltar, cancelar o perder el foco se detiene el desplazamiento. La cabina recuerda en memoria la cápsula del paseo para que entrar después por Consola y volver a bailar recupere el avatar.

En la prueba integrada se reproduce una lista de dos piezas musicales y una intervención marcada como Voz. Se observa el cruce de dos reproductores únicamente entre canciones, el paso a voz y el regreso a música sin superposición. Se flota, cambia de altura y aterriza sin reiniciar el transporte. Se revisa además el regreso manual al observatorio y a Radio. Los ensayos aislados de navegador usan archivos generados y eventos de voz sintéticos. La disponibilidad del dúo se comprueba de forma independiente en la rama con datos de prueba.

## NAV-10 · Nombres largos y rotación

En la vista previa de escritorio, el nombre largo de una pista del catálogo amplió la columna implícita de la aplicación. Al enfocar un control a la derecha se podía desplazar toda la escena. Limitar la columna al ancho disponible y mantener el título entero accesible en el reproductor. Probar una pista de nombre largo y revisar la interacción con mando, altura, sesión y regreso en escritorio, móvil, teléfono pequeño y apaisado. La prueba mide los límites del área y comprueba qué elemento recibe cada toque.

## EST-06 · Recorrido integral en sandbox Base44

Rama `codex/est-04-continuidad-audio`, base EST-05 `98d31359d2218b1762e7bbfd5441c85399695b90`. Se estabilizó la prueba de navegador sin modificar la aplicación: archivos musicales de 90 segundos, pausa deliberada durante cambios de viewport y capturas, observación de los eventos de medios del navegador y registro de los rangos realmente reproducidos. Las voces de ensayo tienen 23 y 18 segundos y no se adelantan durante la comprobación de integridad.

| Caso | Móvil | Escritorio |
|---|---|---|
| Embarque, navegación y retorno explícito | Cowork, sustitución de marco, reserva de modelos y recuperación de Blender | Recepción, paseo con W desde Z=11,94 hasta Z=1,58, E abre la consola y Cerrar conserva posición |
| Mando y título largo | 390×844, 320×568, 844×390, 375×812 | 1440×900 y anchos 1024, 844, 681 y 1346 |
| Cruce musical, gesto DJ, baile, gravedad y aterrizaje | Aprobado | Aprobado |
| Entrevista de ensayo sin salto ni solape | played = [0,23] | played = [0,23] |
| Relevo vivo B y edición de cola: Cancelar, Terminar, Saltar | Aprobado | Aprobado |
| Segunda voz tras editar; quitar última pista en bucle | played = [0,18], fin sin nuevo audio | played = [0,18], fin sin nuevo audio |
| Retorno a Radio, marco nuevo, errores JS/WebGL y POST | Aprobado; 0 errores, 0 POST observados | Aprobado; 0 errores, 0 POST observados |

Ejecuciones aprobadas en Chromium Headless Shell 151.0.7922.34, con reproducción de WAV sintéticos y datos locales, no usuarios ni entidades reales. Los dos tamaños se probaron por separado para evitar el límite del ejecutor. En escritorio con movimiento normal y escala de píxel 0,5 se verificaron el paseo (Z=1,42) y las anchuras, pero el recorrido largo falló al intentar pulsar Ir al fundido: el render/captura por software consumió la ventana y desapareció el control. El recorrido completo sí pasó con preferencia de movimiento reducido y escala de píxel 0,5, conservando los 1440 px CSS y el teclado. No se da por aprobada la versión completa de escritorio con movimiento normal ni se certifica fluidez en GPU física.

El navegador y sus bibliotecas y fuentes de QA se restauraron en caché y /tmp, sin instalar paquetes del sistema. Capturas temporales: /tmp/sb-est06-capturas. Ninguna publicación, llamada, micrófono ni generación externa fue necesaria.

### Repetición

- `npm run build`, `npm run preview:sdd` y, en otra terminal, `node scripts/bitacora-local.js --sin-ensayo`.
- Móvil: `DJ_BROWSER_CHANNEL=chromium DJ_TEST_WIDTH=390 node --test tests/pista-v9-navegador.js`.
- Escritorio en sandbox de software: `DJ_BROWSER_CHANNEL=chromium DJ_TEST_WIDTH=1440 DJ_TEST_DPR=0.5 DJ_TEST_REDUCED=1 node --test tests/pista-v9-navegador.js`. En equipos con GPU, ejecutar sin las dos últimas variables para comprobar el modo normal.
- Los rangos `played` y eventos prueban continuidad temporal de los audios sintéticos, no inteligibilidad de voz humana ni escucha física. El siguiente corte EST-07 corresponde a Lya y Alfi, empezando por el flujo simulado sin cargo y sin alterar agentes externos.
