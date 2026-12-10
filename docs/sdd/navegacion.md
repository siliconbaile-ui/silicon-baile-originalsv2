# Navegación y lecturas de módulos

| Área | Cambio | Aceptación |
| --- | --- | --- |
| Orbital y reproductor | Compartir una consulta de estación por sesión del navegador. | Abrir Orbital con el reproductor montado comparte la misma lectura. El audio sigue al cambiar de página. Los cambios de cabina fuerzan una lectura actual. |
| A la carta | Cargar juntos catálogo y página de episodios. | La navegación carga solo los datos de la biblioteca. Cambiar de cursor conserva permisos, paginación y el entorno Base44 seleccionado. |
| Agent Connect | Consultar opciones de contexto al aceptar preparar la llamada. | Abrir la sala de texto no consulta Neo4j para la llamada. El usuario ve las opciones antes de iniciar voz. |
| Ventana de la aplicación | Separar contenido, marcas y reproductor en filas de altura acotada. | El documento no se desplaza en móvil ni escritorio. Los listados y formularios largos se recorren en el panel central. La navegación y el reproductor conservan su posición. |

Las páginas de contenido privado conservan su control de sesión. Cada entrega de audio verifica en el servidor los derechos y la versión solicitada.

El recorrido de Chromium con el Worker local verifica que volver a A la carta da cero lecturas de parrilla o locutor. Orbital comparte una sola lectura de parrilla con el reproductor cuando es necesario actualizar los datos. La misma prueba comprueba que el reproductor sigue sonando al navegar y que Orbital, Startup Connect y la biblioteca caben en la ventana.

En tres peticiones por versión con el mismo fixture, la primera respuesta HTML de A la carta pasó de cinco lecturas de Base44 en `main` a tres en la rama. Se verificó un pie de 30 px, con los cuatro recursos cargados, en Startup Connect a 1440 × 900, Agent Connect a 390 × 844 y Orbital Radio a 1024 × 600.
