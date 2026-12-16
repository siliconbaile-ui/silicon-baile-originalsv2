# V9 · Gravedad compartida en el salón

Base b1f1633. Los figurantes siguen siendo personajes locales de la escena. El movimiento toma como entrada la suspensión elegida por el visitante, sin llamadas, datos de otras personas, audio nuevo ni acceso al mando.

| Historia | Contrato y aceptación | Prueba negativa |
| --- | --- | --- |
| G-01 · Despegar en grupo | En el paseo, G y el botón de flotación elevan al visitante y a los 32 figurantes. Cada posición tiene fase, deriva y postura propias. La elevación varía con la altura libre. | Mantener separados los centros, proteger los pasillos y las galerías, conservar la sombra en el suelo. |
| G-02 · Cabina | DJ, auriculares y manos se elevan juntos. Lya y Alfi se suspenden con recorrido corto frente a sus micrófonos. Los monitores conservan prioridad. | Mantener escala y rasgos de retratos. No mover la mesa ni atribuir voz o vídeo en directo al personaje. |
| G-03 · Aterrizar | La gravedad vuelve al aterrizar, salir del paseo o entregarle la mezcla al DJ. La animación cambia de sentido desde el estado actual. Mantener el transporte musical independiente. | Panel, pausa y pestaña oculta congelan la transición. El movimiento reducido aplica la postura sin animación continua. No acumular errores ni dejar personajes suspendidos al terminar. |

El lienzo expone `data-gravedad` como progreso de suspensión entre 0 y 1, y `data-flotantes` como número de figurantes levantados. La primera cifra expresa la transición visual elegida. La segunda excluye al visitante y a los tres anfitriones.

Validar con `node --test tests/gravedad-salon.test.js` y comprobar el recorrido de la rama por separado.
