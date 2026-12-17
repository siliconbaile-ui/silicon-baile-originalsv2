# SPEC-DRIVEN AGENTIC MANDATE — SILICONBAILE ORIGINALS (PISTA V9)
# Architecture & Upgrade Spec: Editorial Studio Pro UI + Astra 6.3 3D Game Motion Engine

**Rol asignado:** Principal Frontend, Design Systems & Real-Time 3D Graphics Engineer (WebGL / Three.js / React Three Fiber / Web Audio API).  
**Modo de ejecución:** Spec-Driven Development (SDD) Agéntico con verificación automatizada por fases (*Gate-Driven*).  
**Objetivo:** Transformar completamente la experiencia visual (Desktop y Mobile, Dual Theme) y elevar el motor de animación, física y renderizado 3D al estándar **Astra 6.3** (movimiento estilo videojuegos a 60 FPS sincronizado con audio, BPM y voz en tiempo real), garantizando **cero regresiones funcionales** sobre la aplicación actual.

---

## 0. PROTOCOLO AGÉNTICO Y REGLAS DE OPERACIÓN (INVIOLABLES)

1. **Spec First, Code Second:** No escribas ni edites archivos de aplicación antes de completar la **Fase 0 (Auditoría & Contrato de Repositorio)** y generar el plan exacto mapeado a los archivos reales del repo.
2. **Invariantes de Cero Regresiones:**
   - **NO romper lógica de negocio ni motores existentes:** Mantén intactos el motor de audio/streaming, mezcla automática/manual, lógica de *Fundido* y *Voz sin solapar*, carga local de archivos en `Mi mezcla privada`, integraciones con **ElevenLabs**, **Neo4j**, **Base44**, **GitHub**, rutas, estados de parrilla, sesión privada en pestaña y contratos de `props`/eventos.
   - **NO eliminar pantallas ni acciones:** Preserva el 100% del recorrido V9 (`Radio`, `Vuelo`, `Cowork`/`Recepción`, `Lista`/`Mi mezcla privada`, `Baile`/`Salón orbital`, `Gravedad Cero`, `Fundido`, `Segundo`, `Gala`, `Vuelta`, `Dúo`/`Cabina`, `Regreso`) y todos sus botones y textos reales en español.
3. **Aislamiento de Capas:**
   - Capa 1: `Design Tokens & Theme Engine` (CSS Variables, Tailwind config, tipografía, Dual Theme).
   - Capa 2: `UI Chrome & Spatial HUD` (componentes de presentación y layouts).
   - Capa 3: `Astra 6.3 Motion & Audio-Sync Engine` (módulo desacoplado bajo `src/engine/astra63/` que envuelve o mejora la escena 3D sin romper el estado global de la app).
4. **Loop de Autoverificación (Self-Healing):** Al terminar cada fase debes ejecutar `typecheck`, `lint`, `build` y las pruebas disponibles. Si falla algo, corrige antes de avanzar al siguiente *gate*.

---

## 1. ESPECIFICACIÓN DEL SISTEMA VISUAL: "EDITORIAL STUDIO PRO" (DUAL THEME)

Estándar de referencia: **Linear + Vercel + Teenage Engineering + Apple Music Spatial**.  
**Principio cromático clave:** Reemplazar el contraste blanco/negro extremo y eliminar botones durazno/salmón saturados, degradados lodosos y cajas blancas detrás de logos. Usar superficies grafito aterciopeladas (Dark) y alabastro piedra (Light) con **micro-acentos cálidos champán/ámbar contenidos (máx. 4% de la pantalla)** y **color natural editorial en personajes, portadas y escena 3D**.

### 1.1 Tokens Semánticos (`src/styles/tokens.css`)
Implementar `:root`, `[data-theme="dark"]` y `[data-theme="light"]`, con selector discreto Sol/Luna (`15px`, `stroke-width: 1.5`) en el header superior, persistencia en `localStorage`, soporte a `prefers-color-scheme` y script anti-FOUC.

#### A. Modo Oscuro — `Velvety Obsidian` (suavizado, cero fatiga visual)
- `--bg-canvas`: `#0B0C0F` (grafito obsidiana suave, no negro `#000000` plano)
- `--bg-grid-line`: `rgba(255, 255, 255, 0.025)` (micro-retícula de `28px` con máscara radial)
- `--bg-surface-1`: `#121318` (tarjetas principales, modales, docks)
- `--bg-surface-2`: `#191B22` (inputs, tracks de segmented control, hover states)
- `--bg-hud-glass`: `rgba(14, 15, 20, 0.72)` con `backdrop-filter: blur(16px) saturate(130%)`
- `--border-hairline`: `rgba(255, 255, 255, 0.09)`
- `--border-hover`: `rgba(255, 255, 255, 0.18)`
- `--border-active`: `rgba(232, 213, 181, 0.45)`
- `--specular-top`: `inset 0 1px 0 rgba(255, 255, 255, 0.07)`
- `--text-primary`: `#F4F4F5` (blanco cálido suave)
- `--text-secondary`: `#A1A1AA`
- `--text-muted`: `#71717A`
- `--accent-champagne`: `#E8D5B5` (CTA primario suave, aro orbital fino, acento activo sutil)
- `--accent-champagne-muted`: `#C8AE82` (subtítulo `ORIGINALS`, eyebrow `A BORDO`, iconos `+`, índices `01`/`02`)
- `--accent-champagne-text`: `#121318` (texto sobre botón champán/marfil)
- `--accent-cyan-micro`: `#67E8F9` (uso microscópico < 1%: solo destello de audio voz IA / estado `Gravedad Cero` cuando aplica)
- `--accent-live`: `#10B981` (punto de `6px` para `EN VIVO`) / `--accent-standby`: `#D4A373` (punto `Fuera del aire`)

#### B. Modo Claro — `Precision Alabaster`
- `--bg-canvas`: `#F7F6F3` (alabastro piedra cálido ultra limpio)
- `--bg-grid-line`: `rgba(18, 19, 24, 0.03)`
- `--bg-surface-1`: `#FFFFFF`
- `--bg-surface-2`: `#F1F0EC`
- `--bg-hud-glass`: `rgba(255, 255, 255, 0.78)` con `backdrop-filter: blur(16px)`
- `--border-hairline`: `rgba(18, 19, 24, 0.09)`
- `--border-hover`: `rgba(18, 19, 24, 0.18)`
- `--border-active`: `rgba(18, 19, 24, 0.55)`
- `--shadow-card`: `0 1px 2px rgba(0,0,0,0.04), 0 10px 28px -6px rgba(0,0,0,0.05)`
- `--text-primary`: `#121318`
- `--text-secondary`: `#52525B`
- `--text-muted`: `#71717A`
- `--accent-champagne`: `#18181B` (botón primario sólido en Light para WCAG AAA) | `--accent-champagne-text`: `#FAFAFA`
- `--accent-champagne-muted`: `#9A7B4F` (calibrado para contraste AA sobre blanco)

### 1.2 Tipografía de Precisión
- **UI & Editorial (`--font-sans`):** `Geist`, `Inter`, sans-serif.
- **Datos, frecuencias, BPM, tiempos e índices (`--font-mono`):** `Geist Mono`, `JetBrains Mono`, monospace.
- **Reglas ópticas obligatorias:**
  - Títulos Display (`Orbital Radio`, `Salón orbital`, `Mi mezcla privada`): `font-weight: 650`, `letter-spacing: -0.035em`, `line-height: 1.08`.
  - Eyebrows (`A BORDO · PISO 01`, `GRAVEDAD CERO · PISO 01`, `02 / 05 · PACÍFICO`, `128 BPM · DANCE SYNC`, `REPRODUCIENDO`): `11px`, `font-mono`, `uppercase`, `letter-spacing: 0.12em`.
  - Todos los relojes (`0:00 / 5:00`, `4:55 / 5:00`, `0:05 / 1:00`), altitudes (`118 M`), BPM y numeración (`01`, `02`) con `font-variant-numeric: tabular-nums; white-space: nowrap;`.
- **Iconografía:** Unificar al 100% en `lucide-react` con `strokeWidth={1.5}` y escala óptica (`15px–16px` junto a texto `13px–14px`).

---

## 2. ESPECIFICACIÓN DE UI, HUD Y CORRECCIONES POR PANTALLA (V9 COMPLETO)

### 2.1 Barra Superior Global (`AppHeader`)
- Izquierda: Menú hamburguesa fino + Wordmark `SILICONBAILE` (peso 700, tracking `-0.03em`) con subtítulo `ORIGINALS` en `font-mono` `10px` color `--accent-champagne-muted`.
- Derecha: Toggle de tema Claro/Oscuro + botón de perfil circular hairline (`34px`).

### 2.2 Pantalla `01-Radio` (Orbital Radio — Desktop & Mobile)
- **Cabecera:** `Orbital Radio` a la izquierda; estado `• Fuera del aire` / `• En vivo` (sin caja pesada) + `A la carta disponible` a la derecha.
- **Hero Vinyl & Equalizer:** Disco de vinilo arquitectónico mate con surcos finos, aro orbital delgado en `--accent-champagne-muted`, halo atmosférico muy contenido y **espectro acústico vertical fino (28–36 barras)** reactivo al audio real.
- **Acciones:** CTA principal `▷ Escuchar originales` (`--accent-champagne`) + botón secundario hairline `A la carta`.
- **Parrilla (`Ahora según la parrilla` / `A continuación`):** Contenedor unificado dividido por una sola línea `1px solid var(--border-hairline)` (sin dos cajas desconectadas), conservando miniaturas cuadradas (`40px`, `rounded-lg`) con atmósfera editorial a color.
- **Tarjeta `Lya y Alfi` (FIX DE COLISIÓN OBLIGATORIO):**
  - Layout en grilla estricta `grid-cols-[1.15fr_0.85fr]` (o stack limpio en pantallas `< 360px`).
  - **Cero superposición de texto sobre los personajes:** `Lya y Alfi` deben mostrarse **a color natural realista**, recortados e iluminados suavemente en la columna derecha, con la pastilla `Embarcar` anclada limpiamente debajo o en esquina segura sin tapar rostros ni torsos.
  - Columna izquierda: título `Lya y Alfi`, botón pill `Hablar con Lya y Alfi` y enlaces limpios `Entrar a la nave ↗` y `Salón 3D ↗`.
- **Barra de Partners (`IIElevenLabsGrants`, `neo4j`, `Base44`, `GitHub`):**
  - **FIX:** Eliminar la caja blanca sólida detrás de `ElevenLabsGrants`. Renderizar los 4 logos en SVG monocromo limpio con `opacity: 0.65` (hover `1.0`) y altura óptica uniforme (`16px`).
- **Navegación Inferior (`Radio`, `Originales`, `Parrilla`, `Cabina`):** Borde superior hairline, estado activo marcado con icono + texto en `--accent-champagne` y micro-indicador superior de `2px`.

### 2.3 Pantalla `03-Lista` (`Mi mezcla privada`)
- **Segmented Control (`DJ automático` / `Mezclar a mano`):** Contenedor `#191B22` con tab activo en `--accent-champagne` y texto oscuro.
- **Banner `Arma tu sesión`:** Superficie `--bg-surface-2` con borde hairline y acento lateral izquierdo de `2px` en `--accent-champagne-muted` (eliminar degradado marrón/morado).
- **Biblioteca:** Input de búsqueda limpio + filas separadas por divisores `1px` (sin tarjetas apiladas), icono `+` en `--accent-champagne-muted` + botón hairline `Añadir archivos`.
- **Cola `Tu selección · N` (FIX DE WRAP OBLIGATORIO):**
  - Cada ítem debe ser una fila horizontal estricta `grid-template-columns: 28px minmax(0, 1fr) auto auto auto; align-items: center; gap: 8px;`.
  - **Prohibido romper `01` o `02` en dos líneas:** usar `font-mono tabular-nums whitespace-nowrap shrink-0 text-xs text-[var(--accent-champagne-muted)]`.
  - Selector compacto `Fundir ⌄` / `Voz ⌄` con borde hairline + botones de reordenar `↑` y eliminar `×` de `32px`.
- **Footer fijo:** CTA pill sólido `Mezclar con DJ Astroturista e ir a pista` + nota de sesión privada centrada en `11px` `--text-muted`.

### 2.4 Pantallas 3D (`01b-Vuelo`, `02-Recepción`, `04-Baile`, `05-Gravedad`, `06-Fundido`, `07-Segundo/Gala/Vuelta`, `08-Dúo`, `09-Regreso`)
- **HUD Espacial No Intrusivo (FIX DE SOLAPAMIENTO):**
  - Mantener zona superior limpia (`padding-top` controlado) para **nunca obstruir** la señalética arquitectónica 3D (`B2BYTES`, `SILICON BAILE ORIGINALS`, `DJ ASTROTURISTA`).
  - Fila superior HUD: Botón circular `←` + Eyebrow (`A BORDO · PISO 01` / `GRAVEDAD CERO · PISO 01`) y título (`Salón orbital` / `Recepción`) + chip compacto de telemetría (`• 128 BPM · DANCE SYNC`) + botón circular Mapa.
  - Barra de control flotante unificada (vidrio esmerilado `--bg-hud-glass`, divisores verticales `1px`): `360° · Girar` | CTA central (`Mezclar` / `Ir al fundido` / `Ir al relevo`) | `Lya y Alfi`.
  - Controles inferiores 3D: Joystick virtual minimalista a la izquierda (sin saturación), cluster central (`Parar >` / `Bailar >` + `Ver salón`), controles derechos (`Flotar` / `Aterrizar` + flechas `↑` `↓` en Gravedad Cero).
- **Eliminación de Reproductor Duplicado (FIX CRÍTICO):**
  - Fusionar la tarjeta flotante redundante (`DJ Astroturista · Mezclando`) dentro de un **único Dock de Audio de Precisión fijo al pie**:
    - Izquierda: Micro-ecualizador animado en vivo (5 barras finas) + título del track + estado contextual (`DJ Astroturista · Mezclando / Fundido / Voz sin solapar`).
    - Derecha: Loop, Micrófono, Prev, botón circular Play/Pause (`--accent-champagne`), Next, Volumen.
    - Base inferior: Barra de progreso fina de `2px` con relleno `--accent-champagne-muted` + línea inferior con `REPRODUCIENDO` (izquierda) y `0:00 / 5:00` en `font-mono tabular-nums` (derecha).

---

## 3. MOTOR 3D `ASTRA 6.3` — GAME-GRADE KINEMATICS, FÍSICA 0.0G Y AUDIO-SYNC

Crear una arquitectura modular bajo `src/engine/astra63/` (compatible con Three.js / React Three Fiber o el motor WebGL existente en el repo). Si el proyecto usa avatares procedurales/primitivos o GLTF/VRM, **Astra 6.3 debe soportar ambos mediante adaptadores de esqueleto/jerarquía** sin romper el render actual.

### 3.1 Contratos TypeScript Obligatorios (`src/engine/astra63/types.ts`)

```ts
export type AstraSceneMode =
  | 'flight'
  | 'reception'
  | 'dance'
  | 'zero_g'
  | 'crossfade'
  | 'voice_solo'
  | 'duo_cabin'
  | 'return_orbit';

export type DanceStyle = 'idle_groove' | 'club_bounce' | 'spin_flourish' | 'zero_g_drift' | 'talk_listen';

export interface AudioTelemetryFrame {
  timestamp: number;
  isPlaying: boolean;
  isVoiceMode: boolean;     // true en "Voz sin solapar" (pódcast/Lya y Alfi)
  bpm: number;              // p.ej. 124–132 BPM detectado o nominal
  beatPhase: number;        // 0.0 -> 1.0 fase continua del pulso
  beatImpulse: number;      // 0.0 -> 1.0 pico transitorio en cada kick/beat
  subBassEnergy: number;    // 20–90 Hz (impulsa caderas, rodillas, suelo y cámara)
  midEnergy: number;        // 250–2000 Hz (brazos, torso, cabezas)
  highEnergy: number;       // 4000–14000 Hz (muñecas, destellos, rim light)
  vocalAmplitude: number;   // 0.0 -> 1.0 para lip-sync / gestos de Lya y Alfi
  spectrumBands: Float32Array; // 32 bandas normalizadas para HUD y visuales 3D
}

export interface ZeroGravityConfig {
  gravityG: number;         // 1.0 (A bordo) -> 0.0 (Gravedad cero)
  buoyancyAmplitude: number;// oscilación vertical suave en metros
  angularDamping: number;   // inercia rotacional realista (0.92 - 0.98)
  targetAltitude: number;   // controlada por botones ↑ / ↓
  transitionDurationMs: number;
}

export interface CharacterKinematicProfile {
  id: string;
  role: 'player_astronaut' | 'dj_astroturista' | 'lya' | 'alfi' | 'crowd_agent';
  phaseOffset: number;      // 0..2π desfase único por figurante (anti-clon)
  energyScale: number;      // 0.75..1.25 expresividad individual
  grooveBias: number;       // variación personal de cadera/hombros
  ikFootLock: boolean;      // bloqueo de pies al suelo cuando gravityG > 0.5
}
```

### 3.2 Subsistema A — Audio-Sync & Beat-Matching Engine (AudioAnalyzerBridge.ts)

Conectar un AnalyserNode (fftSize = 1024, smoothingTimeConstant = 0.78) sin interrumpir el ruteo de audio existente (usar AudioContext compartido o fallback determinista si el stream es CORS-opaco para garantizar que el movimiento nunca se congele).

Extraer cada frame (requestAnimationFrame): subBassEnergy, midEnergy, highEnergy, vocalAmplitude y beatPhase con detector de picos (spectral flux + suavizado exponencial) para calcular beatImpulse y BPM estable.

Modo Voz sin solapar (isVoiceMode = true): Reducir automáticamente la intensidad de baile del público (crowdEnergy *= 0.28), transicionar al estado talk_listen (orientar sutilmente miradas hacia la cabina/escenario) y redirigir la energía a la animación vocal de Lya / Alfi / DJ.

### 3.3 Subsistema B — Character Rigging, Procedural Kinematics & Blending (KinematicRigController.ts)

Elevar todos los personajes de movimientos rígidos/mecánicos a calidad game engine (60 FPS):

Capa Base (Weight Transfer & Groove):

Desplazamiento lateral de pelvis en figura de 8 (sin(beatPhase * π)), rebote vertical en rodillas sincronizado con subBassEnergy, contra-rotación natural entre pelvis y tórax (espina dorsal en cadena: pelvis -> spine -> chest -> neck -> head).

IK de Pies y Contacto Real (ikFootLock):

En gravedad normal (gravityG >= 0.8), anclar las plantas de los pies al plano del suelo con pivote de talón/punta durante el desplazamiento lateral, evitando deslizamiento ("ice-skating").

Secundaria y Follow-Through (Spring-Damper Physics):

Aplicar amortiguadores armónicos (critically damped springs) en cabeza, hombros, antebrazos y manos para generar inercia natural y micro-retraso de 40–80ms respecto al torso (principio de animación overlapping action).

Máquina de Estados con Cross-Fade Suave (0.35s–0.6s):

idle_groove ↔ club_bounce ↔ spin_flourish (giro 360° con inclinación de torso) ↔ zero_g_drift ↔ talk_listen.

Nunca hacer cortes bruscos entre poses; interpolar cuaterniones con Quaternion.slerp y curvas ease-in-out cubic.

Desincronización Orgánica de Figurantes (CrowdChoreographer.ts):

Cada avatar del público recibe un CharacterKinematicProfile determinista con phaseOffset, energyScale, altura sutil (±6%) y selección de variaciones de brazos/paso cada 8–16 compases. Resultado: pista viva y creíble, nunca clones idénticos.

### 3.4 Subsistema C — Física de Gravedad Cero (ZeroGravityPhysics.ts)

Al activar Flotar (gravityG: 1.0 -> 0.0):

Transición progresiva en 800ms: los pies despegan con ligero impulso, las piernas adoptan postura relajada flotante (rodillas flexionadas 18°–25°, tobillos sueltos), brazos equilibrando con barrido lento (air glide).

Integrador de flotación con ruido Perlin/Simplex 3D de baja frecuencia (0.25 Hz) + respuesta inmediata y con inercia suave a los controles de altitud ↑ / ↓ y al joystick de movimiento.

Al activar Aterrizar (gravityG: 0.0 -> 1.0):

Descenso amortiguado con flexión de rodillas (landing squash & recovery) de 350ms antes de retomar el groove anclado al piso.

### 3.5 Subsistema D — DJ Astroturista & Lya/Alfi Voice-Sync (HeroPerformers.ts)

DJ Astroturista (Cabina):

Sincronización de cabeza y torso al beatImpulse.

Mano izquierda/derecha alternando entre jog wheel (scratching/cueing), crossfader (se dispara automáticamente al entrar en estado Fundido) y gesto de levantar mano en los drops (subBassEnergy > 0.78).

Los platos giratorios rotan continuamente y los vúmetros LED de la consola responden a spectrumBands.

Lya y Alfi (Cabina Dúo y Modo Voz):

Voice-Sync real: Movimiento de mandíbula/labios o brillo vocal reactivo a vocalAmplitude (con visemes o blendshapes si el modelo los expone, o micro-articulación de cabeza + torso + gesto de manos abiertas cuando habla).

Micro-vida: Parpadeo aleatorio natural cada 2.8s–5.5s, respiración constante en pecho (0.22 Hz) y eye-tracking / look-at suave hacia la cámara o hacia el interlocutor que está hablando.

### 3.6 Subsistema E — Dirección de Arte 3D, Materiales PBR, Cámara y Rendimiento (SceneDirector.ts)

Iluminación y Materiales PBR:

Mantener color natural y rico en los personajes con materiales calibrados (roughness: 0.42–0.65, metalness metálico solo en cascos/trajes/consola), añadiendo una luz de recorte (rim light) cálida champán + contra-luz fría espacial para separar siluetas del fondo con look de videojuego AAA.

Reflejos sutiles en el piso orbital y ondas de luz discretas que pulsan con beatImpulse sin quemar la imagen.

Cámara Cinemática Inteligente:

Interpolación suave (spring damping) en modo 360° · Girar, Ver salón (plano general estable) y seguimiento en tercera persona del astronauta. Micro-respiración de cámara imperceptible (< 0.5%) al ritmo del beat (desactivable con prefers-reduced-motion).

Presupuesto de Rendimiento (Performance Budget):

Objetivo: 60 FPS en Desktop, 45–60 FPS estables en Mobile.

dpr adaptativo (Math.min(window.devicePixelRatio, isMobile ? 1.5 : 2)), reutilización estricta de Vector3/Quaternion/Matrix4 fuera del useFrame / loop (cero garbage collection por frame), frustum culling y reducción automática de sombras si el frametime supera 22ms.

## 4. PLAN DE EJECUCIÓN AGÉNTICA POR FASES (GATES OBLIGATORIOS)

Ejecuta estrictamente en este orden y reporta el resultado de cada gate antes de pasar al siguiente:

### FASE 0 — Auditoría & Mapa de Arquitectura (SOLO LECTURA)

Inspecciona package.json, estructura de carpetas, librerías 3D (three, @react-three/fiber, @react-three/drei, etc.), sistema de audio, rutas/vistas del recorrido V9 y hojas de estilo.

Entrega un mapa breve:
- Qué archivos pertenecen a la capa visual/HUD.
- Qué archivos controlan la escena 3D, avatares y cámara.
- Qué archivos contienen lógica de negocio/audio/APIs (lista protegida: NO tocar contratos).

**Gate 0:** Confirmar compatibilidad de dependencias y que build actual compila limpio.

### FASE 1 — Sistema de Tokens, Tipografía y Dual Theme

Implementar tokens.css (Velvety Obsidian + Precision Alabaster), cargar Geist + Geist Mono (o Inter + JetBrains Mono) y agregar toggle de tema en AppHeader sin FOUC.

**Gate 1:** Verificar contraste WCAG AA/AAA en ambos temas y que typecheck + build pasan sin errores.

### FASE 2 — Refactor UI & HUD de Todo el Recorrido V9 (Desktop + Mobile)

Aplicar el diseño Editorial Studio Pro a:
- 01-Radio (Vinilo + espectro, parrilla unificada, fix de solapamiento en Lya y Alfi a color, partners limpios sin caja blanca).
- 03-Lista (Mi mezcla privada: fix de 01/02 en una línea tabular, eliminación de degradados sucios).
- 01b-Vuelo, 02-Recepción/Cowork, 04–09 (HUD espacial de vidrio esmerilado sin tapar carteles 3D + fusión del reproductor duplicado en un solo Dock inferior de precisión).

**Gate 2:** Revisar responsive en viewports 375x812, 390x844 y 1440x900; verificar cero colisiones y cero regresiones de clics/navegación.

### FASE 3 — Implementación del Motor 3D Astra 6.3

Crear src/engine/astra63/ con:
- types.ts
- AudioAnalyzerBridge.ts (FFT + BPM + beat impulse + fallback seguro)
- KinematicRigController.ts (groove, spine chain, IK de pies, spring follow-through, state blending)
- CrowdChoreographer.ts (desincronización orgánica de figurantes)
- ZeroGravityPhysics.ts (física 0.0G, Flotar / Aterrizar, control ↑/↓)
- HeroPerformers.ts (DJ Astroturista beat-matching + Lya & Alfi voice-sync)
- SceneDirector.ts (rim lighting PBR, cámara cinemática suave, DPR adaptativo)

Conectar Astra 6.3 a los estados existentes de la escena (Baile, Gravedad Cero, Fundido, Voz sin solapar, Dúo, Vuelo).

**Gate 3:** Verificar cero asignaciones de memoria (new Vector3/Quaternion) dentro del loop de render, soporte prefers-reduced-motion y degradación elegante si el audio está en pausa o sin CORS.

### FASE 4 — Verificación Integral, Performance & Entrega

Ejecutar lint, typecheck, test y build de producción.

Verificar la matriz de aceptación (Sección 5) en todas las pantallas del recorrido V9 (Desktop + Mobile, Dark + Light).

Entregar un resumen técnico conciso: archivos creados/modificados, arquitectura de Astra 6.3, parámetros ajustables de física/BPM y resultados de build.

## 5. CRITERIOS DE ACEPTACIÓN (DEFINITION OF DONE)
- [ ] Cero regresiones: Todas las rutas, botones, mezcla privada, subida de archivos, parrilla, cambio de pista, voz y controles 3D funcionan exactamente igual que antes.
- [ ] Estética Editorial Studio Pro: Cero botones durazno/salmón, cero caja blanca en ElevenLabsGrants, personajes Lya y Alfi y escena 3D a color natural, acentos champán sutiles y soporte completo Dark + Light.
- [ ] Bugs corregidos: Índices 01/02 en Mi mezcla privada siempre en una sola línea; tarjeta Lya y Alfi sin texto montado sobre los avatares; HUD 3D sin tapar SILICON BAILE / B2BYTES; reproductor unificado (sin doble barra flotante).
- [ ] Calidad Astra 6.3: Movimiento 3D fluido con transferencia de peso, follow-through, desincronización de público, transición suave a Gravedad Cero (0.0G), DJ sincronizado al pulso/fundido y Lya/Alfi reactivos a la voz.
- [ ] Rendimiento y Código Limpio: Build de producción verde, cero errores de consola/WebGL, cero memory leaks al desmontar escenas y animaciones respetando prefers-reduced-motion.
---
