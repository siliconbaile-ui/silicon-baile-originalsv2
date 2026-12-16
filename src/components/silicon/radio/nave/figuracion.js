import * as T from 'three';
import { suspension } from './gravedad.js';

// Metros. El eje local Z apunta a la pareja. La cámara tiene libre el corredor central.
export const reparto = [-1,1].flatMap(s => [
  [s*1.32,1.62,-s*.6], [s*2.86,1.13,-s*.29], [s*4.1,2.46,-s*1.22],
  [s*1.36,3.4,-s*2.1], [s*2.89,3.2,-s*2.52], [s*3.86,4.92,-s*1.65],
  [s*1.1,5.12,-s*.37], [s*2.59,5.68,-s*.83], [s*1.39,7.29,-s*2.73],
  [s*3.09,7.67,-s*2.21], [s*4.22,8.86,-s*1.2,'charla'], [s*4.27,7.45,-s*1.25,'charla'],
  [s*5.15,6.58,-s*.92,'charla'], [s*5.38,7.68,s*2.04,'charla'],
  [s*7.65,6.36,-s*1.69,'descanso'], [s*7.65,7.78,-s*1.28,'descanso'],
]);

export function gesto(i,t,modo) {
  const pista=!modo, fase=t*(pista?2.78+.09*(i%4):1.48)+i*3.72;
  return {
    balance:Math.sin(fase)*(pista?.087:.017),
    altura:modo==='descanso'?.49:pista?.872+.042*Math.cos(fase*2):.91,
    giro:Math.cos(fase*.88)*(pista?.32:.1),
    brazos:Math.sin(fase*1.02)*(pista?.39:.08),
  };
}

// Un lote opaco para todas las articulaciones. Dos apoyos fijos y rodillas resueltas
// por intersección de dos segmentos de igual longitud evitan patinar sobre la pista.
export function crearPublico(mundo) {
  const esferas=new T.InstancedMesh(new T.SphereGeometry(1,9,7),
    new T.MeshStandardMaterial({roughness:.49,metalness:.16}),reparto.length*39);
  esferas.instanceMatrix.setUsage(T.DynamicDrawUsage);
  esferas.frustumCulled=false;
  mundo.add(esferas);
  const pieles=[0x945641,0xd99871,0x6c3827,0xe4b28a,0xb87850,0x543026];
  const pelo=[0x1c1011,0x371c17,0xdb9851,0x241518,0x52413c,0xbeb5b8,0x141119];
  const ropa=[0xd98545,0x246379,0x9a3142,0x413869,0x26807e,0xe0d2b6,0x25334a,0x9c5180,0x5b6b9c];
  const tmp=new T.Object3D(), raiz=new T.Matrix4(), eje=new T.Vector3(0,1,0);
  const v=new T.Vector3(), m=new T.Matrix4(), tono=new T.Color();
  let n=0, inicial=true;
  function cuerpo(color,x,y,z,rx,ry,rz,angulo=0) {
    tmp.position.set(x,y,z);
    tmp.rotation.set(0,0,angulo);
    tmp.scale.set(rx,ry,rz);
    dibujar(color);
  }
  function dibujar(color) {
    tmp.updateMatrix();
    esferas.setMatrixAt(n,m.multiplyMatrices(raiz,tmp.matrix));
    if(inicial) esferas.setColorAt(n,tono.set(color));
    n++;
  }
  function tramo(color,x,y,z,X,Y,Z,r) {
    v.set(X-x,Y-y,Z-z);
    tmp.position.set((X+x)/2,(Y+y)/2,(Z+z)/2);
    tmp.scale.set(r,v.length()/2+r*.57,r);
    tmp.quaternion.setFromUnitVectors(eje,v.normalize());
    dibujar(color);
  }
  const tinta=0x151a2b, oro=0xe7a875;
  const actitud=new T.Euler();
  return function posar(t,gravedad=0,segundos=t) {
    n=0;
    let flotantes=0;
    reparto.forEach(([x,z,a,modo],i)=>{
      const vuelo=gravedad>0?suspension(i,segundos,modo,x,gravedad):null;
      const q=vuelo?.q??0, onda=vuelo?.onda??0;
      const {balance:b,altura:h,giro:g,brazos:u}=gesto(i,t,modo);
      const sentado=modo==='descanso', k=sentado?1:.94+.043*(i%4);
      raiz.makeRotationY(a).scale(v.set(k,k,k)).setPosition(x,0,z);
      const piel=pieles[i%6], cabello=pelo[i%7], tela=ropa[(i*5)%9];
      const cx=b*1.25, color=i%4===1?tela:tinta;
      cuerpo(0x0c0c17,0,.012,sentado?.38:0,.38-.11*q,.011,.24-.07*q);
      if(q>0){
        flotantes++;
        // Girar en la cadera después de proyectar la sombra sobre la pista.
        raiz.makeRotationFromEuler(actitud.set(vuelo.cabeceo,a+vuelo.giro,vuelo.inclinacion,'YXZ')).scale(v.set(k,k,k));
        const e=raiz.elements;
        raiz.setPosition(x+vuelo.dx-h*e[4],vuelo.alza+h*(k-e[5]),z+vuelo.dz-h*e[6]);
      }
      cuerpo(color,b,h,0,.176,.155,.133);
      cuerpo(tela,cx,h+.254,0,.193,.299,.132,-b);
      cuerpo(tela,cx,h+.412,0,.245,.117,.123,-b);
      cuerpo(oro,b,h+.085,0,.174,.025,.115);
      cuerpo(piel,cx,h+.522,0,.071,.095,.072);
      cuerpo(piel,cx+g*.06,h+.696,.025,.119,.164,.134,-g*.45);
      cuerpo(piel,cx+g*.18,h+.68,.152,.026,.034,.027);
      if(i%8!==5) cuerpo(cabello,cx,h+.78,-.006,.132,.105,.152,-g*.45);
      if(i%3===0) cuerpo(cabello,cx,h+.87,-.09,.094,.099,.1);
      if(i%3===1) cuerpo(cabello,cx,h+.63,-.082,.147,.204,.108);
      for(const s of [-1,1]) {
        const flexion=q*(sentado?.063:.17)*(1+s*.55*onda);
        const px=s*.205, pz=sentado?.48+q*s*.058*onda:s*(i%2?.09:-.067)-flexion*.83;
        const hx=b+s*.102, dy=h-.095-flexion, dx=hx-px;
        const d=Math.hypot(dx,dy,pz);
        const l=Math.sqrt(Math.max(0,.448**2-d*d/4))/Math.hypot(dy,pz);
        const kx=(hx+px)/2, ky=(h+.095+flexion)/2+pz*l, kz=pz/2+dy*l;
        tramo(color,hx,h,0,kx,ky,kz,.099);
        tramo(color,kx,ky,kz,px,.098+flexion,pz,.072);
        cuerpo(tinta,px,.066+flexion,pz+.041,.085,.065,.155);
        cuerpo(oro,px,.099+flexion,pz,.081,.022,.09);
        const ax=cx+s*.201, ay=h+.409-s*b*.18, az=s*g*.35;
        const levantar=!modo && (s===1?i%3===0:i%4===1);
        const theta=(1-q)*(levantar?2.25+u:modo?.29:.61+s*u)+q*((modo?.74:1.38)+s*.34*onda);
        const ex=ax+s*.284*Math.sin(theta), ey=ay-.284*Math.cos(theta), ez=az+.103;
        const beta=(1-q)*(levantar?2.95-u:sentado?.3:1.16+s*u)+q*(1.87-s*.5*onda);
        const wx=ex-s*.081, wy=ey-.264*Math.cos(beta), wz=ez+.264*Math.sin(beta);
        tramo(tela,ax,ay,az,ex,ey,ez,.074);
        tramo(i%3?tela:piel,ex,ey,ez,wx,wy,wz,.057);
        cuerpo(piel,wx,wy,wz,.051,.071,.056);
        cuerpo(oro,ax,ay,az,.078,.078,.078);
      }
    });
    esferas.count=n;
    esferas.instanceMatrix.needsUpdate=true;
    inicial=false;
    return flotantes;
  };
}
