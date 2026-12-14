import * as T from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';

// El vidrio del mirador se orienta hacia la pista. La carta es una ilustración local.
function carta(c,w,h) {
  const cielo=c.createLinearGradient(0,0,w,h);
  cielo.addColorStop(0,'#101323');
  cielo.addColorStop(.48,'#184154');
  cielo.addColorStop(1,'#080e1c');
  c.fillStyle=cielo;
  c.fillRect(0,0,w,h);
  c.strokeStyle='#a3d7fb20';
  for(let i=0;i<w;i+=30){
    c.beginPath(); c.moveTo(i,0); c.lineTo(i,h); c.stroke();
    c.beginPath(); c.moveTo(0,i); c.lineTo(w,i); c.stroke();
  }
  for(let i=1;i<225;i++) {
    const x=(Math.sin(i*27.32)+1)*w/2,y=(Math.cos(i*42.321)+1)*h/2;
    c.fillStyle=i%3?'#ffcc915c':'#ecffff80';
    c.fillRect(x,y,2,2);
  }
  for(let n=0;n<2;n++){
    const x=w*(n?.826:.174),y=h*.5;
    c.strokeStyle='#7de0ff9c';
    for(let i=0;i<6;i++){
      c.beginPath(); c.ellipse(x,y,42+25*i,17+9*i,n?.32:-.32,0,Math.PI*2); c.stroke();
      c.fillStyle=i%2?'#ffbd7c':'#8de9ff';
      c.beginPath(); c.arc(x+Math.sin(i*6.9)*(42+24*i),y+Math.cos(i*2)*34,4,0,Math.PI*2); c.fill();
    }
    c.beginPath(); c.arc(x,y,17,0,Math.PI*2); c.fill();
  }
}

export function arquitectura({ mundo, render, objeto, dibujo, caja, halo, cilindro, cobre, ambar, negro, azul, nogal, cristal, blanco }) {
  const pi=Math.PI;
  const acero = new T.MeshStandardMaterial({color:0x373344,metalness:.52,roughness:.33});
  const lateral=new T.MeshBasicMaterial({color:0x86bdcd,transparent:true,opacity:.11,depthWrite:false,side:T.DoubleSide});
  const arco=new T.TorusGeometry(9.06,.14,8,80,pi);
  const filo=new T.TorusGeometry(8.86,.019,6,80,pi);
  // Costillas continuas de los dos costados y ventanas del entrepiso.
  for(const z of [1.18,6.52,10.98]){
    objeto(arco,cobre,0,1.27,z);
    objeto(filo,ambar,0,1.27,z);
    for(const s of [-1,1]) {
      cilindro(negro,8.94*s,.67,z,.185,1.34,.185);
      halo(s*8.4,4.1,z+.06,1.6,4.8,0xffb96b,.28);
    }
  }
  for(const s of [-1,1]){
    for(let j=0;j<2;j++){
      const z=7.35+j*5.1;
      caja(nogal,s*6.86,3.35,z,4.27,.16,5.12);
      caja(negro,s*6.86,3.24,z,4.25,.08,5.11);
      caja(ambar,s*4.72,3.36,z,.044,.034,5.1);
      for(const y of [3.64,4.51]) caja(cobre,s*4.71,y,z,.068,.058,5.1);
      caja(lateral,s*4.71,4.06,z,.022,.81,5.1);
      for(let i=-3;i<=3;i++) caja(acero,s*4.72,3.98,z+i*.82,.055,1.05,.055);
    }
    // Continuación de la galería sobre la entrada, para la contravista de Mando.
    caja(negro,s*7.6,5.08,13.2,2.52,1.33,.1);
    for(let i=0;i<11;i++) caja(i%3?cobre:ambar,s*(6.45+.235*i),5.08,13.12,.04,1.2,.03);
  }
  caja(nogal,0,3.4,15.78,17.92,.28,2.26);
  caja(cobre,0,3.5,14.62,17.88,.09,.067);
  caja(ambar,0,3.26,14.63,17.88,.027,.03);
  caja(lateral,0,4.02,14.64,9.5,.91,.026);
  caja(cobre,0,4.5,14.64,9.51,.064,.071);
  for(let i=-5;i<=5;i++) caja(acero,i*.946,4,14.64,.045,1.04,.06);
  for(const s of [-1,1]) {
    caja(acero,s*4.74,1.66,14.98,.36,3.32,.4);
    caja(ambar,s*4.74,1.63,14.77,.06,3.18,.04);
    caja(negro,s*6.82,4,5.09,4.14,.87,.07);
    caja(cobre,s*6.82,4.44,5.09,4.18,.04,.09);
    for(let j=-6;j<=6;j++) caja(j%3===0?ambar:cobre,s*6.82+j*.31,4,5.04,.023,.72,.04);
  }
  caja(acero,0,.43,16.47,18.44,.86,.46);
  caja(ambar,0,.88,16.35,18.43,.036,.42);
  for(const x of [-8.7,-4.3,4.3,8.7]) caja(cobre,x,5,16.55,.159,10,.18);
  // Carta orbital en dos alas. La franja central lleva la señalética de la sala.
  const mapa=dibujo(1536,320,carta);
  const banda=new T.MeshBasicMaterial({map:mapa});
  objeto(new T.CylinderGeometry(4.49,4.49,1.72,72,1,true,-1.29,2.58),banda,0,5.8,-9.45).scale.z=.563;
  for(let i=0;i<51;i++){
    const a=(i-25)*.051;
    const x=Math.sin(a)*4.5,z=Math.cos(a)*2.565-9.45;
    caja(i%5===0?ambar:azul,x,6.97,z,.047,i%5?.067:.166,.045);
    caja(acero,x,4.25,z,.176,.79,.06,0,a);
  }
  // Aislamiento de vidrio curvo, molduras de latón y luz rasante en la mesa de mezcla.
  for(const s of [-1,1]){
    caja(negro,s*2.12,.94,-2.02,.16,.93,.59,0,0,-s*.29);
    caja(cobre,s*2.18,.94,-2.02,.045,.93,.62,0,0,-s*.29);
    halo(s*1.99,.3,-1.87,1.87,1.65,0xffb25c,.39,true);
    halo(s*3.65,3.58,-3.63,1.56,1.56,0x739fff,.32);
    const a=-6.69+s*1.71;
    for(let j=-2;j<=2;j++) {
      caja(nogal,a,5.92,-6.18+.125*j,.065,4.46,.04);
      caja(ambar,a,6.44,-6.17+.125*j,.068,1.04,.016);
    }
    for(const y of [4.17,7.93]) caja(cobre,a,y,-6.14,.17,.05,3.71);
    caja(cristal,a,6.02,-7.45,.04,3.76,1.01);
  }
  for(const r of [1.48,1.67,1.965]){
    const curva=objeto(new T.TorusGeometry(r,.009,5,56,pi),r>1.9?cobre:blanco,0,1.495,-2);
    curva.scale.y=.357;
    curva.rotation.x=-pi/2;
  }
  const piel=new T.MeshBasicMaterial({color:0xffe2ae,transparent:true,opacity:.035,depthWrite:false});
  objeto(new T.CylinderGeometry(4.8,4.8,3.3,64,1,true,-.57,1.14),piel,0,5.1,-9.22).scale.z=.62;
  // Suelo pulido. Evitar una segunda pasada de escena en teléfonos y GPU sin textura flotante.
  let espejo;
  function reflejar(activo) {
    if(activo && !espejo && render.extensions.has('EXT_color_buffer_float')) {
      espejo=new Reflector(new T.PlaneGeometry(17.8,24),{
        color:0xbfa99e,textureWidth:480,textureHeight:272,multisample:0,clipBias:.001,
      });
      espejo.material.transparent=true;
      espejo.material.depthWrite=false;
      espejo.material.blending=T.CustomBlending;
      espejo.material.blendSrc=T.ConstantAlphaFactor;
      espejo.material.blendDst=T.OneMinusConstantAlphaFactor;
      espejo.material.blendAlpha=.27;
      espejo.rotation.x=-pi/2;
      espejo.position.set(0,.005,3.5);
      mundo.add(espejo);
    }
    if(espejo) espejo.visible=activo;
  }
  return { reflejar, liberar:()=>espejo?.getRenderTarget().dispose() };
}
