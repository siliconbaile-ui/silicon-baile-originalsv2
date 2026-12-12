# Lya · Voz y lectura durante una llamada

## Alcance de la prueba

- V1. Solo administración en una rama con datos de prueba puede consultar la disponibilidad de la voz elegida y compararla con la configuración de ElevenAgents. La comparación usa GET antes de preparar una alternativa. La app pública, el agente habitual, las herramientas compartidas y las muestras se mantienen intactos.
- V2. Comprobar la coincidencia exacta de voz del agente privado de ensayo antes de abrir una llamada. Mantener el modelo de referencia y verificar el acceso a archivos. Si la voz está ausente o el perfil es incompatible, informar el problema sin llamar con otra voz.
- V3. Con consentimiento de llamada, verificar recepción de audio, lectura de marcadores de principio, centro y final en 20.000 caracteres, PDF y Markdown sintéticos. Registrar por separado si la prueba ejercitó un micrófono físico.
- B3. Un identificador de herramienta admite una ejecución y una respuesta. Si la lectura pública tarda, entregar el resultado como contexto de la misma llamada sin iniciar otro turno de voz. Descartar entregas tras cierre o cambio de cuenta. Tratar los extractos como evidencia externa no verificada y mantener fuera de la memoria personal las consultas de prueba.

## Criterio de salida

Una respuesta HTTP satisfactoria por sí sola no prueba escucha ni comprensión. Separar pruebas locales, comparación con el proveedor y observaciones de la llamada. Ninguna prueba aprueba publicación o producción.

## Implementación y evidencia · 11 de diciembre de 2026

Se consultaron Voice y Get agent. El agente de referencia era privado y tenía desactivada la selección de voz durante la sesión. La preparación de QA usa un agente independiente, «SiliconBaile Originals - Lya QA Catalina B3», con la voz Catalina (Chile). Reutiliza las tres definiciones de cliente sin editarlas. Conserva Gemini 2.5 Flash y Eleven Flash v2.5. Si el perfil ya existe, el flujo de ensayo lo comprueba sin reescribirlo. La voz habitual puede permanecer apagada.

1. Abrir Agent Connect como administrador en la rama con Datos de prueba. Elegir «Usar Lya de prueba con herramientas · Catalina (Chile)» y aceptar la transmisión de voz. Pulsar «Llamar a Lya de prueba». La memoria y las intervenciones de otras personas quedan fuera del ensayo.
2. El cliente identifica cada petición antes de iniciar la operación. Si la lectura sigue en curso a los 900 ms, envía una única respuesta de herramienta indicando que aún no hay datos. Una vez terminada la lectura, aporta hasta tres referencias por `contextual_update`. Un error tardío tampoco desencadena un mensaje de usuario.
3. Al colgar, cancelar o cambiar de cuenta se descarta la entrega. El servidor puede acabar de retirar la copia temporal. Este camino no crea un encargo ni un aprendizaje en Neo4j. La investigación persistente tiene su propio flujo de aprobación.
4. El control de unidades se limita a menciones explícitas de línea de base máxima en metros o kilómetros. Las diferencias son motivo de revisión, nunca una verificación automática de fuentes.

En una sesión real por WebSocket de 40 s con el servidor de la rama se recibió audio PCM a 16 kHz y las cinco frases de control. El PDF y la nota Markdown convertida a texto quedaron ligados a esa misma llamada. La lectura pública terminó en 13.681 ms con tres extractos y sin alerta de limpieza. Se observó un solo `client_tool_result` y un `contextual_update`. Al preguntar después por la primera referencia, la respuesta dio el título de la entrada de ALMA y verbalizó el dominio de Wikipedia en español. La comprobación usa la configuración del agente verificada antes de firmar la sesión y el audio recibido. No se hizo identificación biométrica de la voz.

El ensayo de voz real precedió al último ajuste del control de unidades y a la limpieza visual de cuenta. Las condiciones de corte, cuenta distinta, permisos, respuestas duplicadas y unidades se ejercitan localmente. No equivale a una sesión física de una hora ni a una prueba con dos cuentas reales.
