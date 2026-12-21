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
