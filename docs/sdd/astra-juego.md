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
