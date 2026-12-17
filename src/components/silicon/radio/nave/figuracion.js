import { CrowdChoreographer } from '../../../../engine/astra63/CrowdChoreographer.ts';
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
export function crearPublico(mundo,brillo) {
  const coreografia=new CrowdChoreographer(reparto.length);
  const esferas=new T.InstancedMesh(new T.SphereGeometry(1,10,7),
    new T.MeshStandardMaterial({roughness:.64,metalness:0}),reparto.length*64);
  esferas.instanceMatrix.setUsage(T.DynamicDrawUsage);
  esferas.boundingSphere=new T.Sphere(new T.Vector3(0,2,5),11);
  mundo.add(esferas);
  // El perfil de la chaqueta va desde la cintura hasta el cuello.
  const patron=[[0,-.042],[.17,-.036],[.173,.055],[.15,.17],[.174,.284],
    [.203,.366],[.216,.428],[.202,.45],[.096,.503],[.064,.514],[0,.515]];
  const corte=new T.LatheGeometry(patron.map(([r,y])=>new T.Vector2(r,y)),16);
  const trajes=new T.InstancedMesh(corte,esferas.material,reparto.length);
  const sombra=new T.MeshBasicMaterial({map:brillo??null,color:0x040512,transparent:true,
    opacity:.92,depthWrite:false});
  const sombras=new T.InstancedMesh(new T.PlaneGeometry(1,1),sombra,reparto.length);
  // Mangas y pantalones tienen sección firme en la articulación y puño estrecho.
  const perfil=[[0,-1.15],[.66,-1.07],[.76,-.95],[.84,-.54],[1,.45],[1,.87],[.82,1.08],[0,1.12]];
  const cono=new T.LatheGeometry(perfil.map(([r,y])=>new T.Vector2(r,y)),10);
  const extremidades=new T.InstancedMesh(cono,esferas.material,reparto.length*8);
  for(const lote of [trajes,sombras,extremidades]){
    lote.instanceMatrix.setUsage(T.DynamicDrawUsage);
    lote.boundingSphere=esferas.boundingSphere;
    mundo.add(lote);
  }
  const pieles=[0x945641,0xd99871,0x6c3827,0xe4b28a,0xb87850,0x543026];
  const pelo=[0x1c1011,0x371c17,0xdb9851,0x241518,0x52413c,0xbeb5b8,0x141119];
  const ropa=[0xb86a38,0x174251,0x762035,0x383252,0x265957,0xdfd6ba,0x25334a,0x783951,0x555b75];
  const tmp=new T.Object3D(), raiz=new T.Matrix4(), eje=new T.Vector3(0,1,0);
  const v=new T.Vector3(), m=new T.Matrix4(), tono=new T.Color();
  let n=0,segmento=0,inicial=true;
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
    v.set(x-X,y-Y,z-Z);
    tmp.position.set((X+x)/2,(Y+y)/2,(Z+z)/2);
    tmp.scale.set(r,v.length()/2,r);
    tmp.quaternion.setFromUnitVectors(eje,v.normalize());
    tmp.updateMatrix();
    extremidades.setMatrixAt(segmento,m.multiplyMatrices(raiz,tmp.matrix));
    if(inicial)extremidades.setColorAt(segmento,tono.set(color));
    segmento++;
  }
  const tinta=0x151a2b, oro=0xe7a875;
  const actitud=new T.Euler();
  return function posar(t,gravedad=0,segundos=t, escucha=0,audio) {
    n=0;
    segmento=0;
    let flotantes=0;
    reparto.forEach(([x,z,a,modo],i)=>{
      const vuelo=gravedad>0?suspension(i,segundos,modo,x,gravedad):null;
      const q=vuelo?.q??0, onda=vuelo?.onda??0;
      const {balance:b,altura:h,giro:g,brazos:u,size,wave}=coreografia.pose(i,t,modo,escucha,audio?.subBassEnergy||0,audio?.midEnergy||0);
      const sentado=modo==='descanso', k=sentado?1:size;
      raiz.makeRotationY(a).scale(v.set(k,k,k)).setPosition(x,0,z);
      const piel=pieles[i%6], cabello=pelo[i%7], tela=ropa[(i*5)%9];
      const cx=b*.68, color=i%4===1?tela:tinta;
      const ancho=.94+.04*(i%4);
      const peloLargo=i%3===1;
      const mirada=cx+g*.035, cara=h+.689, ojo=cara+.012;
      const parpadeo=(segundos+i*.897)%(2.8+(i%7)*.44)<.12;
      tmp.position.set(0,.019,sentado?.38:0);
      tmp.rotation.set(-Math.PI/2,0,0);
      tmp.scale.set(1.95-q*.55,1.3-q*.34,1);
      tmp.updateMatrix();
      sombras.setMatrixAt(i,m.multiplyMatrices(raiz,tmp.matrix));
      if(q>0){
        flotantes++;
        // Girar en la cadera después de proyectar la sombra sobre la pista.
        raiz.makeRotationFromEuler(actitud.set(vuelo.cabeceo,a+vuelo.giro,vuelo.inclinacion,'YXZ')).scale(v.set(k,k,k));
        const e=raiz.elements;
        raiz.setPosition(x+vuelo.dx-h*e[4],vuelo.alza+h*(k-e[5]),z+vuelo.dz-h*e[6]);
      }
      cuerpo(color,b,h,0,.169,.146,.127);
      tmp.position.set(b,h,0);
      tmp.rotation.set(0,g*.32,b*.72,'YXZ');
      tmp.scale.set(ancho,1,i%3===1?.74:.68);
      tmp.updateMatrix();
      trajes.setMatrixAt(i,m.multiplyMatrices(raiz,tmp.matrix));
      if(inicial)trajes.setColorAt(i,tono.set(tela));
      cuerpo(i%2?oro:tinta,b,h+.06,0,.182,.015,.134);
      if(i%3!==0){
        cuerpo(i%2?oro:tinta,cx,h+.305,.123,.006,.174,.006,b*.72);
        cuerpo(oro,cx-.094,h+.363,.112,.036,.007,.01,b*.72);
      }
      cuerpo(oro,b,h+.06,.132,.034,.021,.016);
      cuerpo(tinta,cx,h+.494,0,.108,.023,.099);
      cuerpo(piel,cx,h+.529,0,.064,.096,.067);
      cuerpo(piel,mirada,cara,.02,.112,.144,.122,-g*.14);
      cuerpo(piel,mirada,cara-.051,.066,.087,.091,.073);
      cuerpo(piel,mirada,cara-.012,.14,.018,.031,.019);
      cuerpo(0x622e2b,mirada,cara-.059,.136,.034,.006,.005);
      if(i%8!==5){
        cuerpo(cabello,mirada,cara+.081,-.004,.122,.092,.143,-g*.16);
        cuerpo(cabello,mirada,cara+.009,-.054,.116,.117,.094);
        cuerpo(cabello,mirada-.033,cara+.089,.098,.088,.039,.057,.27);
      }
      if(i%3===0)cuerpo(cabello,mirada,cara+.136,-.092,.071,.075,.077);
      if(peloLargo)cuerpo(cabello,mirada,cara-.106,-.088,.13,.205,.104);
      for(const s of [-1,1]) {
        cuerpo(piel,mirada+s*.105,cara,.016,.022,.039,.028);
        cuerpo(cabello,mirada+s*.043,ojo+.026,.131,.031,.006,.009,-s*.14);
        cuerpo(0x352322,mirada+s*.043,ojo,.135,.021,parpadeo?.001:.008,.007);
        cuerpo(i%2?oro:tinta,mirada+s*.043,ojo,.14,.005,parpadeo?.001:.005,.005);
        if(peloLargo)cuerpo(cabello,mirada+s*.106,cara-.038,.024,.037,.137,.046,-s*.09);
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
        const levantar=modo?0:Math.max(0,Math.min(1,(s===1?i%3===0:i%4===1)?.88+.45*wave:.61*s*wave))*(1-escucha);
        const theta=(1-q)*(modo?.29:.61+s*u+levantar*1.66)+q*((modo?.74:1.38)+s*.34*onda);
        const ex=ax+s*.284*Math.sin(theta), ey=ay-.284*Math.cos(theta), ez=az+.103;
        const beta=(1-q)*(sentado?.3:1.16+s*u+levantar*(1.79-2*s*u))+q*(1.87-s*.5*onda);
        const wx=ex-s*.081, wy=ey-.264*Math.cos(beta), wz=ez+.264*Math.sin(beta);
        tramo(tela,ax,ay,az,ex,ey,ez,.074);
        tramo(i%3?tela:piel,ex,ey,ez,wx,wy,wz,.057);
        cuerpo(piel,wx,wy,wz,.051,.071,.056);
        cuerpo(tela,ax,ay,az,.081,.089,.079);
        cuerpo(i%2?tinta:oro,wx,wy+.038,wz-.025,.05,.018,.048);
        cuerpo(piel,wx-s*.039,wy,wz+.033,.022,.034,.021);
        cuerpo(color,kx,ky,kz,.078,.077,.081);
        cuerpo(0x726967,px,.035+flexion,pz+.045,.086,.031,.155);
      }
    });
    esferas.count=n;
    for(const lote of [esferas,extremidades,trajes,sombras])lote.instanceMatrix.needsUpdate=true;
    inicial=false;
    return flotantes;
  };
}
