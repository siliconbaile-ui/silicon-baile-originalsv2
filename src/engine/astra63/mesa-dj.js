export const recorridoFader=.27;
export const alturaFader=1.62;
export const fondoFader=-2.54;

export function gestoDj({mesaManual,consola,cruce,sonando,esVoz,habla}) {
  if(mesaManual?.current)return 'manual';
  if(habla || (esVoz && sonando))return 'escucha';
  if(!sonando)return 'espera';
  if(cruce)return 'fundido';
  return consola?.plato==='b'?'plato-b':'plato-a';
}

export function giraPlato(lado,{mesaManual,consola,cruce,sonando}){
  const manual=mesaManual?.current;
  if(manual)return Boolean(manual[lado]);
  return Boolean(sonando && (cruce || lado===(consola?.plato ?? 'a')));
}
