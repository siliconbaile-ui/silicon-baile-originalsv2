// Solo se usa en el agente privado del ensayo. No cambia la voz de emisión.
export const VOZ_ENSAYO = 'Zd4IDDMASsg4bR4owiSg';
export const NOMBRE_ENSAYO = 'SiliconBaile Originals - Lya herramientas v1';

// La búsqueda del proveedor puede devolver coincidencias parciales o varias páginas.
// Un perfil compartido ya creado se inspecciona, nunca se reescribe desde Preparar.
const opciones = () => ({ signal: AbortSignal.timeout(8000) });

export async function identificarLya(solicitar) {
  const resultado = await solicitar('/v1/convai/agents?search=' + encodeURIComponent(NOMBRE_ENSAYO) + '&archived=false', opciones());
  const candidatos = resultado.agents?.filter(agente => agente.name === NOMBRE_ENSAYO);
  // Un resultado final puede incluir next_cursor. El indicador de paginación es has_more.
  if (!candidatos || resultado.has_more !== false || candidatos.length > 1) {
    throw new Error('No se pudo identificar un único perfil de Lya.');
  }
  const id = candidatos[0]?.agent_id;
  if (candidatos.length && !id) throw new Error('Falta el identificador del perfil de Lya.');
  return id || null;
}

export async function inspeccionarLya(solicitar) {
  const [voz, agente] = await Promise.all([
    solicitar('/v1/voices/' + VOZ_ENSAYO, opciones()),
    identificarLya(solicitar).then(async id => {
      if (!id) return null;
      const ficha = await solicitar('/v1/convai/agents/' + encodeURIComponent(id), opciones());
      if (ficha?.agent_id !== id) throw new Error('No se pudo verificar el perfil de Lya.');
      return ficha;
    }),
  ]);
  const perfil = compararPerfilQA(voz, agente);
  return { perfil, id: perfil.listo ? agente.agent_id : null, ausente: agente === null };
}

export function compararPerfilQA(voz, agente) {
  const cfg = agente?.conversation_config;
  const perfil = {
    nombre: voz?.name?.slice(0, 90) || null,
    disponible: voz?.voice_id === VOZ_ENSAYO,
    coincide: agente?.name === NOMBRE_ENSAYO && cfg?.tts?.voice_id === VOZ_ENSAYO,
    privado: agente?.platform_settings?.auth?.enable_auth === true,
    seleccionEnLlamada: agente?.platform_settings?.overrides?.conversation_config_override?.tts?.voice_id === true,
    modeloVoz: cfg?.tts?.model_id ?? null,
    modelo: cfg?.agent?.prompt?.llm ?? null,
    archivos: cfg?.conversation?.file_input?.enabled === true,
    herramientas: cfg?.agent?.prompt?.tool_ids?.length ?? 0,
  };
  const listo = perfil.disponible && perfil.coincide && perfil.privado && !perfil.seleccionEnLlamada
    && perfil.archivos && perfil.herramientas === 3 && perfil.modeloVoz === 'eleven_flash_v2_5'
    && perfil.modelo === 'gemini-2.5-flash';
  return { ...perfil, listo };
}
