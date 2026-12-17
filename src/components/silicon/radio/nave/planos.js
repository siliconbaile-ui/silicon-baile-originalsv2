// Metros, en el sistema local del salón. Cada objetivo pertenece a un espacio público.
export const planos = {
  esclusa: [
    ['Pista central', [0, 3.05, 13.4], [0, 2.35, -3.5]],
    ['Balcón', [4.54, 5.4, 9.76], [-.46, 1.47, 2.33]],
    ['Galería de estribor', [6.02, 4.93, 6.12], [9.25, 4.74, 12.12]],
  ],
  mesa: [
    ['Escenario', [.19, 2.33, -.12], [0, 1.82, -2.42]],
    ['Mezclador', [-.56, 3, -.21], [0, 1.6, -2.02]],
    ['Desde la cabina', [1.06, 2.72, -3.52], [-.16, 1.50, -.94]],
  ],
  puente: [
    ['Mesa', [-6.64, 5.32, -1.51], [-6.68, 5.12, -4.9]],
    ['Lya', [-7.23, 5.38, -3.85], [-7.566, 5.24, -5.53]],
    ['Alfi', [-6.15, 5.38, -3.85], [-5.814, 5.24, -5.53]],
  ],
  mando: [
    ['Mirador', [0, 5.65, .45], [0, 5.48, -8.15]],
    ['Vista al club', [0, 6.14, -5.85], [0, 1.52, 5.34]],
    ['Contraplano desde popa', [1.15, 5.22, 15.65], [0, 3.56, -7.18]],
  ],
};

// Con dos voces, el nivel de salida de una única pista no identifica al hablante.
export function actividadVocal({ habla, voz, quieto, nivel }) {
  const amplitud = !quieto && habla ? Number(nivel?.()) : 0;
  const pulso = Number.isFinite(amplitud) ? Math.min(1, Math.max(0, amplitud * 5)) : 0;
  return { lya: voz === 'lya' ? pulso : 0, alfi: voz === 'alfi' ? pulso : 0, grupo: voz === 'duo' ? pulso : 0 };
}
