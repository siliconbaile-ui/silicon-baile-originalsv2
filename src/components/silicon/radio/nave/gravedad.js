// El reloj pertenece al salón. Pausar congela también la rampa y cambiar de
// dirección usa el valor actual, sin teletransportar a nadie.
export function transicionGravedad(valor,activa,dt,bloqueado,reducido,duracion=1.65) {
  if(bloqueado)return valor;
  if(reducido)return activa?1:0;
  return Math.max(0,Math.min(1,valor+(activa?1:-1)*dt/duracion));
}

function impulso(i,progreso) {
  const espera=((i*13)%23)*.012;
  const u=Math.max(0,(progreso-espera)/(1-espera));
  return u*u*(3-2*u);
}

// Anclas estables en metros. La galería lateral y los grupos junto a bancos
// tienen menos espacio libre. La fase propia evita un movimiento en bloque.
export function suspension(i,t,modo,x,progreso) {
  const q=impulso(i,progreso);
  const fase=t*(.79+.063*(i%5))+i*2.4;
  const onda=Math.sin(fase), deriva=q*(modo?.025:.071);
  const techo=modo==='descanso'?.48:modo || Math.abs(x)>3.7?.63:.96+.14*(i%4);
  const flotacion=q*(modo?.42:1);
  return {
    q,onda, alza:q*techo*(1+.14*Math.cos(fase*.83)),
    dx:deriva*onda, dz:deriva*Math.cos(fase*.71),
    cabeceo:flotacion*.17*Math.cos(fase*.67),
    inclinacion:flotacion*.139*onda,
    giro:q*.31*Math.sin(fase*.59),
  };
}

// En cabina se flota cerca de la mesa, manteniendo la posición de los micros.
export function elevacionCabina(i,t,progreso) {
  return impulso(i+32,progreso)*(i===2?.23:.14)*(1+.25*Math.sin(.97*t+i*2.31));
}
