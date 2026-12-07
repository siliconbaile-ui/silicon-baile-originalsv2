// Monthly caps of the SiliconBaile ledger (America/Santiago month). Generation is refused beyond them.
export const TOPE_CARACTERES_MES = 60000;
export const TOPE_MUSICA_SEG_MES = 600;
export const TOPE_TRANSCRIPCION_SEG_MES = 3600;
export const TOPE_AGENTE_SEG_MES = 10800;
export const MAX_LLAMADA_SEG = 3600;
export const MODELO_TRANSCRIPCION = 'scribe_v2';
// Proper names Scribe must spell exactly (keyterm prompting).
export const TERMINOS_CLAVE = ['SiliconBaile', 'Orbital Radio', 'Startup Network', 'Agent Connect', 'DJ Astroturista', 'ElevenLabs'];

export const MODELOS_VOZ = [
  { id: 'eleven_v4', nombre: 'Eleven v4 · más expresivo', limite: 20000 },
  { id: 'eleven_multilingual_v2', nombre: 'Multilingual v2 · estable en formato largo', limite: 10000 },
  { id: 'eleven_flash_v2_5', nombre: 'Flash v2.5 · rápido, mitad de costo', limite: 20000 },
];
export const MODELO_MUSICA = 'music_v2_5';
export const MODELOS_LOCUTOR = [['eleven_flash_v2_5', 'Flash v2.5 · baja latencia, mitad de costo'], ['eleven_v4_turbo', 'Eleven v4 Turbo · expresivo en tiempo real'], ['eleven_multilingual_v2', 'Multilingual v2 · estable']];