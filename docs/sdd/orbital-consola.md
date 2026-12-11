# SDD · Consola de escucha de Orbital Radio

**Trazabilidad.** Extiende RAD-02 (estación y reproducción) del [mapa del mandato](mapa.json) y los recorridos [P1](escucha.md) y [P2](orbital-p2.md). La referencia visual entregada el 11 de diciembre de 2026 orienta la composición y el peso de los elementos.

| Historia | Contrato y aceptación | Prueba negativa |
| --- | --- | --- |
| Ubicarme en la radio de un vistazo | Hero orbital con vinilo, agenda ahora/siguiente y panel de escucha junto a la portada en escritorio. En móvil, acción principal y pestañas dentro de la ventana, con el reproductor siempre al alcance. | Ni el documento ni la vista de radio deben desbordar a 360 × 640 o 844 × 390. El área principal, las marcas y el reproductor no se superponen. |
| Elegir qué escuchar | Los estados de emisión, catálogo y reproducción siguen la lectura pública y el motor existente. Un original destacado abre el reproductor global y los demás quedan en la vista Originales. | Con la señal fuera del aire, mostrar el estado real. Con catálogo vacío, desactivar la escucha inicial y omitir un original destacado. Un borrador privado no aparece. |
| Cambiar de modo sin perder el audio | Las pestañas Radio, Originales, Parrilla y Cabina siguen disponibles con ratón, tacto y teclado. Ensayo solo aparece donde lo habilita el contrato existente. | Cambiar de pestaña u abrir A la carta no reinicia el elemento de audio ni pide acceso al micrófono. El vinilo respeta el ajuste de movimiento reducido. |
| Identificar a los proveedores | Un logotipo por marca en la franja tecnológica. ElevenLabs Grants conserva su placa en el reproductor. | Sin insignias de emisión, contadores editoriales ni metadatos de audio fijos que contradigan la información disponible. |

La entrega reutiliza la consulta pública de estación y el reproductor global. Los paneles de trabajo pueden desplazarse internamente cuando sus datos excedan la altura disponible.
