import { fragmentosDeVoz } from './salon-voz.js';

export const VERSION_CONSENTIMIENTO_ACTA = 'acta-lya-v1';

export const TEXTO_CONSENTIMIENTO_ACTA =
  'Al solicitar el acta, autorizo que esta transcripción se envíe a la IA de Base44 para redactar el documento y extraer tareas explícitas. El acta y la transcripción completa se guardarán en Meeting Studio y serán visibles para mi cuenta y la administración de la app. Esta acción no publica audio ni texto en Orbital Radio.';

export const VERSION_ACTA_DUO='acta-duo-v1';
export const TEXTO_ACTA_DUO='Autorizo el envío de la transcripción de mi conversación con el dúo a la IA de Base44 para redactar el acta y extraer tareas. Meeting Studio guardará el acta y la transcripción para mi cuenta y la administración. No se guarda audio ni se publica en la radio.';

export function transcribir(mensajes,duo=false){
  return mensajes.map(({quien,texto})=>{
    if(quien==='tu')return 'Participante: '+texto;
    if(!duo)return 'Lya: '+texto;
    return fragmentosDeVoz({quien,texto},'duo')
      .map(f=>(f.nombre==='Lya y Alfi'?'Dúo':f.nombre)+': '+f.texto).join('\n');
  }).join('\n');
}
