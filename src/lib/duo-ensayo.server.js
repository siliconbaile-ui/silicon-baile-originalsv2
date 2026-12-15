import { NOMBRE_CABINA } from './cabina-inventario.js';

// Huellas de la revisión privada. No se escriben IDs en Git ni secretos en la app compartida.
export const huella=async valor=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(valor)))).map(b=>b.toString(16).padStart(2,'0')).join('');
const grant='a216566e7512d11b9955224d83b1226e36e0d82496ab594e7024e69b547b8b5e';
const agentePrueba='f15eaa39f98de9608ac8a79777dbe6985faf6e6cb5fca34655f44007213490fa';
const versionAutorizada='7bbea80fe7a73e9b017de4f1e80de70e72355662b28e83816308db08349a3b1a';

export const esAgenteCabina=async id=>!!id && await huella(id)===agentePrueba;

export async function resolverEnsayo(leer,cuenta) {
  if(!cuenta?.workspace_id || await huella(cuenta.workspace_id)!==grant ||
     !/^(startup[_ -])?grant$/i.test(cuenta.subscription?.tier||''))return {estado:'workspace'};
  const lista=await leer('/v1/convai/agents?archived=false&search='+encodeURIComponent(NOMBRE_CABINA));
  const exactos=lista.agents.filter(a=>a.name===NOMBRE_CABINA && !a.archived);
  if(lista.has_more!==false || exactos.length!==1)return {estado:'version'};
  const agente=exactos[0].agent_id;
  if(!await esAgenteCabina(agente))return {estado:'version'};
  const ficha=await leer('/v1/convai/agents/'+encodeURIComponent(agente));
  const version=ficha.version_id;
  if(ficha.agent_id!==agente || !version || await huella(version)!==versionAutorizada)return {estado:'autorizacion'};
  return {agente,version,esperada:cuenta.workspace_id,derechos:true,ficha};
}
