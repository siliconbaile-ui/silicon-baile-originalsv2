# DJ-07 · La cabina sigue sonando

| Caso | Contrato y aceptación | Límite y prueba negativa |
| --- | --- | --- |
| DJ-07.1 | Elegir, ordenar y quitar pistas, incluir un pódcast del catálogo o archivos del equipo. Pasar la cola al reproductor general. Los platos manuales A/B siguen disponibles. | Una lista vacía no arranca. Cerrar la preescucha manual libera los platos. Nunca publicar la mezcla. |
| DJ-07.2 | Dos platos bajo un único transporte. Fundido de potencia constante acotado por ambas duraciones. Pausa, salto, nivel, repetición y parada desde la cabina o el reproductor. Salir a pista y cambiar de ruta conserva el transporte. | Una carga tardía no resucita una sesión anterior. Limitar errores, soltar URL temporales y cerrar al salir de la cuenta. Al recargar se descarta la sesión. |
| DJ-07.3 | El banco privado se identifica por colección, huella y rol de administrador en revisión. Una pista propuesta solo sirve para escucha privada, sin modificación de derechos. | Bloquear usuarios ajenos, otra colección, denegadas y producción. No transferir audios a Git, B2Bytes, parrilla o catálogo. |
| DJ-07.4 | Giro completo por arrastre y media vuelta accesible. Personajes, luces y pista animados. Control de pausa, movimiento reducido y sala oculta. | Mantener mapa y encuadres. No atribuir una voz concreta a partir del nivel agregado ni simular presencia de usuarios. |

Validar con node:test, navegador local con audio sintético y pruebas independientes en la rama con datos dev. No iniciar llamadas ni emisiones.
