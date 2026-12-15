import { VOZ_ENSAYO } from './lya-perfil-qa.js';

export const VERSION_DUO='privada-lya-duo-v1';
export const AVISO_DUO='Autorizo enviar mi voz y lo que escriba a ElevenLabs durante una llamada privada con Lya y su invitado Alfi, ambos agentes digitales. Hasta dos minutos. La app registra mi aceptación y el consumo. Sin cámara, adjuntos, memoria personal ni emisión. Puedo silenciar o colgar en cualquier momento.';
export const VOZ_ALFI='b9zH3RUFagRj96TIbiLc';
const id=x=>typeof x==='string' && /^[A-Za-z0-9_-]{6,100}$/.test(x);
export function configuracionDuo({ clave, esperada, agente, version, derechos }) {
  const ajustes = [
    ['ELEVENLABS_API_KEY', 'clave', Boolean(clave)],
    ['ELEVENLABS_GRANT_WORKSPACE_ID', 'vinculo', id(esperada)],
    ['SB_DUO_AGENT_ID', 'version', id(agente)],
    ['SB_DUO_VERSION_ID', 'version', id(version)],
    ['SB_DUO_VERSION_AUTORIZADA', 'autorizacion', derechos === true],
  ];
  const pendientes = ajustes.filter(([, , valido]) => !valido);
  return pendientes.length
    ? { estado: pendientes[0][1], ajustes: pendientes.map(([nombre]) => nombre) }
    : null;
}
export function estadoDuo({cuenta,esperada,agente,version,ficha,voces,segundos,derechos}) {
  if(!id(esperada) || cuenta?.workspace_id!==esperada || !/^(startup[_ -])?grant$/i.test(cuenta?.subscription?.tier||''))return 'workspace';
  if(!id(agente) || !id(version) || ficha?.agent_id!==agente || ficha?.version_id!==version || ficha.archived)return 'version';
  if(!derechos || ![VOZ_ENSAYO,VOZ_ALFI].every(v=>voces?.some(x=>x?.voice_id===v)))return 'voces';
  const c=ficha.conversation_config, t=c?.tts, p=c?.agent?.prompt, s=ficha.platform_settings;
  const extra=t?.supported_voices;
  if(t?.voice_id!==VOZ_ENSAYO || !Array.isArray(extra) || extra.length!==1 ||
     extra[0]?.label!=='alfi' || extra[0].voice_id!==VOZ_ALFI ||
     !p?.prompt?.includes('<alfi>') || !p.prompt.includes('</alfi>'))return 'reparto';
  if(c.agent.language!=='es' || t.agent_output_audio_format!=='pcm_16000' ||
    c.asr?.user_input_audio_format!=='pcm_16000' || !Number.isInteger(c.conversation?.max_duration_seconds) ||
    c.conversation.max_duration_seconds<=0 || c.conversation.max_duration_seconds>120)return 'audio';
  if(s?.auth?.enable_auth!==true || s?.privacy?.record_voice!==false || s?.privacy?.user_memory?.enabled ||
    c.conversation.file_input?.enabled || s?.overrides?.conversation_config_override?.tts?.voice_id ||
    s?.overrides?.conversation_config_override?.agent?.prompt?.prompt ||
    [p.knowledge_base,p.tool_ids,p.tools,p.mcp_server_ids,p.native_mcp_server_ids].some(x=>x?.length) ||
    Object.entries(p.built_in_tools||{}).some(([k,v])=>k!=='end_call' && !!v) ||
    Object.keys(ficha.workflow?.nodes||{}).some(k=>k!=='start_node'))return 'privacidad';
  if(!Number.isFinite(segundos) || segundos<120)return 'presupuesto';
  return 'listo';
}
