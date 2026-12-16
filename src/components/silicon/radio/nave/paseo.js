import { reparto } from './figuracion.js';

// Metros del Salón. Las dos escaleras empiezan en Z=4.795 y sus centros
// están a ±6.56 del eje. Los límites incluyen el ancho del traje.
const pie=4.795;
const largo=18*.34;
const altura=18*.2;
const margen=.33;
const limites=(n,min,max)=>Math.max(min,Math.min(n,max));
const barreras=[
  [0,-2,2.74+margen],
  ...reparto.map(([x,z])=>[x,z,.61]),
  ...[-1,1].flatMap(s=>[[s*7.14,7.05,.42+margen],[s*4.74,14.98,.57]]),
];

export function desembarcar(puerta) {
  return puerta==='cowork'
    ? {x:6.19,z:10.86,rumbo:0,paso:0}
    : {x:0,z:11.94,rumbo:0,paso:0};
}

export function cota(x,z) {
  if (Math.abs(x)<5.1) return 0;
  return altura*limites((pie-z+.17)/largo,0,1);
}

export function alturaLibre(x,z) {
  // La galería de popa y los costados están más bajos que el anillo central.
  // Comenzar a descender antes del borde para entrar con el casco libre.
  const antesDePopa=14.50-z;
  const antesDeGaleria=Math.max(4.63-Math.abs(x),4.7-z);
  return 1.02+limites(Math.min(antesDePopa,antesDeGaleria),0,1.13);
}

export function cercaDe({x,z}) {
  if(z<=-1.46 && Math.abs(x)>5) return x<0?'puente':'mando';
  if(Math.abs(x)<2.84 && z<2.14) return 'mesa';
  if(Math.hypot(x,z-5)<4.88) return 'esclusa';
  return null;
}

export function transitable(x,z) {
  const lateral=Math.abs(x);
  if(lateral>8.22 || z>15.78) return false;
  if(lateral>=7.02 && z>5.31 && z<8.83) return false;
  if (z<pie+.18) {
    // Nadie atraviesa la baranda ni alcanza el escenario por detrás.
    if (lateral<4.9) {
      if (z<-.93) return false;
    } else {
      const superior=z<pie-largo-.31;
      if(lateral<(superior?5.27:5.59) || lateral>(superior?8.22:7.53)) return false;
      if (z<(x<0?-3.36:-7.91)) return false;
    }
  }
  return !barreras.some(([cx,cz,r])=>(x-cx)**2+(z-cz)**2<r*r);
}

// Avance relativo a la cámara. Subpasos de 4 cm impiden saltarse un pilar
// tras una pausa de renderizado. Se desliza por tangentes, nunca teletransporta.
export function avanzar(p, lateral, frente, giro, dt) {
  if(![lateral,frente,giro,dt].every(Number.isFinite))return 0;
  const norma=Math.max(1,Math.hypot(lateral,frente));
  const distancia=limites(dt,0,.10)*2.38/norma;
  const n=Math.ceil(distancia*Math.hypot(lateral,frente)/.04);
  if(!n)return 0;
  const c=Math.cos(giro),s=Math.sin(giro);
  const dx=(lateral*c-frente*s)*distancia/n;
  const dz=(-frente*c-lateral*s)*distancia/n;
  let recorrido=0;
  for(let i=0;i<n;i++) {
    let x=p.x+dx,z=p.z+dz;
    for(const [cx,cz,r] of barreras) {
      const u=x-cx,v=z-cz;
      if(u*u+v*v>=r*r)continue;
      const factor=(r+.00001)/Math.hypot(u,v);
      x=cx+u*factor;
      z=cz+v*factor;
    }
    if(!transitable(x,z)) {
      if(transitable(x,p.z)) z=p.z;
      else if(transitable(p.x,z)) x=p.x;
      else break;
    }
    recorrido+=Math.hypot(p.x-x,p.z-z);
    p.x=x;
    p.z=z;
  }
  if(recorrido>.0001) {
    p.paso=(p.paso+recorrido*Math.PI/0.60)%(2*Math.PI);
    const angulo=Math.atan2(-dx,-dz)-p.rumbo;
    p.rumbo+=Math.atan2(Math.sin(angulo),Math.cos(angulo))*Math.min(1,dt*13);
  }
  return recorrido;
}

// Reduce la distancia trasera antes de atravesar el casco o el techo de
// la galería. Si no queda espacio, la vista pasa a la altura del visor.
export function distanciaCamara(p,giro,alturaOjo,maxima) {
  const s=Math.sin(giro),c=Math.cos(giro);
  const piso=cota(p.x,p.z);
  for(let t=.12; t<maxima; t+=.12) {
    const x=p.x+s*t,z=p.z+c*t, lateral=Math.abs(x);
    if(lateral>8.44 || z>15.98 || z<-9.32)return t-.12;
    if(x>5.2 && z< -8.03 && piso>3.5)return t-.12;
    const y=piso+1.32+(alturaOjo-piso-1.32)*t/maxima;
    if(lateral>4.56 && z<4.93 && cota(x,z)>y-.36)return t-.12;
    if(lateral>4.56 && z>=4.76 && z<=15.11 && y>3.12 && y<4.68)return t-.12;
    if(z< -3.55 && ((lateral>3 && lateral<4.38) || (x< -4.72 && y>3.45)))return t-.12;
    if(z< -1.12 && lateral<2.45 && y<3.12)return t-.12;
  }
  return maxima;
}
