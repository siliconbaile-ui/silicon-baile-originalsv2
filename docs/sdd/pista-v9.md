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
