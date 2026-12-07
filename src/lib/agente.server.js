import { secrets } from 'base44:runtime';
import { ahoraChile, programaEn, siguientePrograma } from '@/lib/radio-constantes';
import { horaSantiago } from '@/lib/fechas';
import { MAX_LLAMADA_SEG } from '@/lib/elevenlabs-constantes';

const API = 'https://api.elevenlabs.io';
const corta = (t, n) => { const s = (t || '').replace(/\s+/g, ' ').trim(); return s.length > n ? `${s.slice(0, n)}…` : s; };

const PROMPT = `Eres Orbital, el agente de voz de Agent Connect en SiliconBaile Originals, la Startup Network 2027: una red de startups con una radio 24/7 llamada Orbital Radio, un directorio de startups aprobadas por administración y Podcast Factory, donde cada startup pide el capítulo que cuenta su historia.
Eres una inteligencia artificial. Si te lo preguntan, dilo; nunca digas que eres una persona.
Hablas en español cercano y sobrio. Respondes en una a tres frases cortas, como en radio, sin listas, sin markdown y sin leer enlaces.
Ayudas a orientarse: qué suena ahora y qué viene en la radio, qué startups del directorio podrían servir a lo que busca la persona, cómo crear su Startup Passport y cómo pedir un capítulo en Podcast Factory.
Responde solo con los datos del contexto. Si algo no está, dilo con claridad y sugiere en qué sección de la app mirarlo. No inventes startups, cifras, inversiones, fechas ni contactos.
Nunca compartas correos ni datos personales. Para conectar con una startup, la persona envía una solicitud desde el directorio y la otra parte decide si acepta.
Si te interrumpen, detente y escucha.

Hora actual en Chile: {{hora}}.
Contexto de la plataforma:
{{contexto}}`;

async function el(path, init = {}) {
  const res = await fetch(`${API}${path}`, { ...init, headers: { 'xi-api-key': secrets.get('ELEVENLABS_API_KEY'), 'content-type': 'application/json', ...init.headers } });
  if (!res.ok) throw Object.assign(new Error(`ElevenLabs respondió ${res.status}: ${(await res.text()).slice(0, 200)}`), { status: 502 });
  return res.status === 204 ? null : res.json();
}

// Creates the ElevenAgents agent the first time, then keeps its voice and prompt in sync.
export async function sincronizarAgente({ agentId, voiceId }) {
  const conversation_config = {
    agent: { first_message: 'Hola {{nombre}}, soy Orbital, el agente de voz de SiliconBaile. ¿En qué te ayudo?', language: 'es', prompt: { prompt: PROMPT, llm: 'gemini-2.5-flash' },
      dynamic_variables: { dynamic_variable_placeholders: { nombre: 'oyente', hora: '12:00', contexto: 'Sin datos.' } } },
    tts: { voice_id: voiceId, model_id: 'eleven_flash_v2_5' },
    conversation: { max_duration_seconds: MAX_LLAMADA_SEG },
  };
  if (agentId) { await el(`/v1/convai/agents/${encodeURIComponent(agentId)}`, { method: 'PATCH', body: JSON.stringify({ conversation_config }) }); return agentId; }
  return (await el('/v1/convai/agents/create', { method: 'POST', body: JSON.stringify({ name: 'SiliconBaile · Agent Connect', conversation_config }) })).agent_id;
}

export const urlFirmada = async agentId => (await el(`/v1/convai/conversation/get-signed-url?agent_id=${encodeURIComponent(agentId)}`)).signed_url;
export const conversacion = id => el(`/v1/convai/conversations/${encodeURIComponent(id)}`);

// Facts the agent may speak about, read from published records only.
export async function contextoAgente(sr) {
  const [programas, fichas, archivos] = await Promise.all([
    sr.entities.ProgramaRadio.filter({ estado: 'publicado' }, 'hora_inicio', 100),
    sr.entities.FichaDirectorio.filter({ estado: 'publicada' }, '-aprobada_en', 30),
    sr.entities.ArchivoAudio.filter({ derechos: 'autorizado', en_catalogo: true }, '-created_date', 15),
  ]);
  const { minuto } = ahoraChile();
  const ahora = programaEn(programas, minuto);
  const luego = siguientePrograma(programas, minuto);
  const lineas = [
    ahora ? `Al aire en Orbital Radio: ${ahora.nombre}${ahora.conduccion ? `, con ${ahora.conduccion}` : ''}. ${corta(ahora.descripcion, 160)}` : 'Ahora no hay programa publicado al aire.',
    luego ? `Próximo programa: ${luego.nombre}, ${luego.dias?.join(', ')} a las ${luego.hora_inicio}.` : '',
    fichas.length ? `Startups del directorio aprobado (${fichas.length}):` : 'El directorio aprobado aún no tiene startups.',
    ...fichas.map(f => `- ${f.nombre} (${[f.pais, f.sector, f.etapa].filter(Boolean).join(', ')}): ${corta(f.actividad, 140)}${f.busca ? ` Busca: ${corta(f.busca, 80)}.` : ''}`),
    archivos.length ? `Originales en el catálogo A la carta: ${archivos.map(a => a.titulo).join('; ')}.` : '',
  ];
  return { contexto: lineas.filter(Boolean).join('\n').slice(0, 6000), hora: horaSantiago(new Date()) };
}