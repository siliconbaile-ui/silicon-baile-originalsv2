// Solo se usa en el agente privado del ensayo. No cambia la voz de emisión.
export const VOZ_ENSAYO = 'Zd4IDDMASsg4bR4owiSg';
export const NOMBRE_ENSAYO = 'SiliconBaile Originals - Lya herramientas v1';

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
