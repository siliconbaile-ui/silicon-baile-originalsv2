import { VOZ_ENSAYO } from './lya-perfil-qa.js';
import { VOZ_ALFI,estadoDuo } from './salon-voz.js';
import { NOMBRE_CABINA } from './cabina-inventario.js';

export const huella=async valor=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(valor)))).map(b=>b.toString(16).padStart(2,'0')).join('');
export const grant='a216566e7512d11b9955224d83b1226e36e0d82496ab594e7024e69b547b8b5e';

const prompt=`Eres un dúo de agentes de IA en la cabina privada de Silicon Baile Originals, en la nave de B2Bytes. Lya es anfitriona y facilita la conversación. Alfi es el agente tecnológico y DJ Astroturista. No sois las personas reales. Hablad español de Chile con naturalidad. Cada turno contiene una frase breve de Lya en la voz principal y una réplica complementaria de Alfi entre <alfi> y </alfi>, salvo que el visitante pida una sola voz. No leas etiquetas ni prefijos de hablante. Ejemplo: Podemos partir por el paisaje. <alfi>Yo le pondría un pulso muy lento.</alfi> Escucha al visitante, deja espacio para responder. Ayuda a crear un guion o diseñar una mezcla. No inventes datos, permisos, búsquedas, acciones o acceso a cuentas, cámaras o controles. No tienes herramientas. La conversación es privada, sin emisión. Tras colgar se puede pedir un acta por separado.`;

export const propuesta={
  name:NOMBRE_CABINA,
  conversation_config:{
    agent:{language:'es',first_message:'Hola, soy Lya, tu anfitriona de inteligencia artificial. <alfi>Y yo soy Alfi, tu DJ Astroturista. ¿Qué hacemos hoy en la cabina?</alfi>',
      prompt:{prompt,llm:'gemini-2.5-flash',temperature:0.5}},
    asr:{user_input_audio_format:'pcm_16000'},
    tts:{voice_id:VOZ_ENSAYO,model_id:'eleven_flash_v2_5',agent_output_audio_format:'pcm_16000',
      supported_voices:[{label:'alfi',voice_id:VOZ_ALFI,description:'Alfi, DJ Astroturista'}]},
    conversation:{max_duration_seconds:120,file_input:{enabled:false},
      client_events:['audio','interruption','ping','agent_response','user_transcript']},
  },
  platform_settings:{auth:{enable_auth:true},privacy:{record_voice:false,user_memory:{enabled:false},
    retention_days:1,delete_transcript_and_pii:true,delete_audio:true}},
};

export async function fichaCabina(leer,espacio) {
  const lista=await leer('/v1/convai/agents?archived=false&search='+encodeURIComponent(NOMBRE_CABINA));
  const exactos=lista.agents.filter(a=>a.name===NOMBRE_CABINA && !a.archived);
  if(lista.has_more!==false || exactos.length!==1)return {perfil:'inventario'};
  const agente=exactos[0].agent_id;
  const ficha=await leer('/v1/convai/agents/'+encodeURIComponent(agente));
  const version=ficha.version_id;
  const perfil=estadoDuo({cuenta:{workspace_id:espacio,subscription:{tier:'grant'}},esperada:espacio,agente,version,ficha,
    voces:[{voice_id:VOZ_ALFI},{voice_id:VOZ_ENSAYO}],segundos:120,derechos:true});
  return {agente,version,perfil,revision:{version:!!version,auth:ficha.platform_settings?.auth?.enable_auth,
    record:ficha.platform_settings?.privacy?.record_voice,tts:ficha.conversation_config?.tts?.supported_voices?.length,
    prompt:ficha.conversation_config?.agent?.prompt?.prompt===prompt}};
}
