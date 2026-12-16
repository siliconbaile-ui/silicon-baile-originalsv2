# Salón · RAD-02 · Ascenso y paseo, revisión V8

Sobre el árbol de V7 ya integrado en 5ca8ae0. El embarque de Silicon Baile conduce al mismo salón de Orbital Radio. El contrato anterior de B2Bytes se mantiene. Las dos llegadas son accesos escénicos al salón. Ni Cowork ni el mirador equivalen a entrar en oficinas operativas.

| Historia | Contrato de aceptación | Prueba negativa |
| --- | --- | --- |
| RAD-02.8a · Caminar | Desde Recepción, junto a popa, o Cowork a estribor, ver el mismo traje en tercera persona. WASD, flechas y mando táctil comparten dirección relativa a la mirada, arrastre, centrado y media vuelta. | El avatar no atraviesa las mesas, la pista elevada del DJ, el público, los bordes ni las barandas. Desplazamiento diagonal acotado y pasos independientes de la tasa de pantalla. |
| RAD-02.8b · Encontrarse | La ruta central pasa entre figurantes hacia la consola. La escalera de babor llega al estudio. La de estribor conduce al mirador público de Mando. Las dos permiten bajar. Cada punto de interés ofrece una acción explícita. | Ninguna aproximación inicia audio, conversación, grabación, navegación a otra app o acceso privado. Volver a una cámara fija retira el avatar. |
| RAD-02.8c · Flotar | G o botón táctil activa o desactiva una suspensión baja con respuesta visual. Mantener altura libre en escaleras y bajo galerías. Con movimiento reducido admitir desplazamiento deliberado sin oscilaciones. | Pausar, abrir un diálogo, perder el foco o esconder la pestaña corta el desplazamiento. No secuestrar teclas de escritura, accesibilidad ni controles de sonido. Sin WebGL conservar el plano equivalente. |

## API local

El motor de la sala recibe `paseo` con valor `recepcion`, `cowork` o inactivo. `bloquearPaseo` detiene entradas. `caminar(x, y)` acepta ejes de −1 a 1 con avance positivo y `flotar()` conmuta la suspensión. `alPiso`, `alAcercar` y `alFlotar` comunican cambios a la interfaz. Medidas en metros, −Z hacia el DJ. La posición pertenece a esta escena y desaparece al salir. No se guarda ni se transfiere ninguna ubicación.

## Pruebas

Ejecutar `node --test tests/paseo-salon.test.js`. Recorrer ambos accesos en navegador, incluyendo cambio de altura, pausa, controles, panel y salida a una vista fija. Distinguir la evidencia local de la comprobación en la rama del editor.

## Evidencia local sobre 5ca8ae0 y los cambios de V8

Pasaron las cinco pruebas unitarias de movimiento, colisiones, acceso por ambas escaleras, dirección y apoyo de las botas. ESLint aprobó los archivos del motor y sus pruebas.

Se abrió el motor de Three.js aislado de React en Edge con Playwright y WebGL por software, a 1080 × 670 y 390 × 701. Se comprobó la entrada de Recepción, la cápsula de Cowork, el giro hacia popa, el ascenso al estudio y al mirador, el regreso al encuadre fijo, la proximidad frente a la consola y la suspensión. Con G, X y F el traje subió y frenó. Al activar el bloqueo, G y W mantuvieron la posición y el estado de vuelo. Las alturas se limitan bajo las galerías y al acercarse al techo. Se recorre la escalera para cambiar de piso incluso al flotar.

Esta prueba aislada carece de audio y sesión. La comprobación integrada de ascenso, interfaz, transporte de audio y Base44 corresponde al recorrido ASC-01–04.
