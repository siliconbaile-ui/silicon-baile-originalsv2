import * as T from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';

// Un mapa de luz sobre el pavimento conserva los reflejos difusos en móvil.
// La posición de cada luminaria está en metros respecto del centro de la pista.
function luzCubierta(ctx, ancho, alto) {
  ctx.translate(ancho / 2, alto / 2);
  ctx.scale(ancho / 18, alto / 18);
  function reflejo(x, z, radio, largo, color) {
    ctx.save();
    ctx.translate(x, z);
    ctx.scale(radio, largo);
    const gradiente = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    gradiente.addColorStop(0, color + 'aa');
    gradiente.addColorStop(.23, color + '63');
    gradiente.addColorStop(.52, color + '22');
    gradiente.addColorStop(1, color + '00');
    ctx.fillStyle = gradiente;
    ctx.fillRect(-1, -1, 2, 2);
    ctx.restore();
  }
  ctx.globalCompositeOperation = 'lighter';
  for (const lado of [-1, 1]) {
    const tono = lado < 0 ? '#ffb56f' : '#74bde4';
    reflejo(lado * 1.6, -2.4, 2.9, 4, tono);
    for (const z of [-1.8, 1.4, 4.9]) {
      reflejo(lado * 4.76, z, 1.8, 2.1, '#efa063');
      reflejo(lado * 4.76, z, .21, 1.7, '#ffdfa7');
    }
    for (const z of [1.4, 4.25]) reflejo(lado * 6.1, z, .42, 2.7, tono);
    reflejo(lado * 1.08, 7, .32, 2.1, '#ffcf8c');
  }
  // Doble halo de la cornisa y divisiones de latón enrasadas en el anillo.
  for (const radio of [3.36, 4.48]) {
    const arco = ctx.createRadialGradient(0, 0, radio - .46, 0, 0, radio + .46);
    arco.addColorStop(0, '#ffc47c00');
    arco.addColorStop(.42, '#ffc47c2a');
    arco.addColorStop(.5, '#ffdfa667');
    arco.addColorStop(.58, '#ffc47c2a');
    arco.addColorStop(1, '#ffc47c00');
    ctx.strokeStyle = arco;
    ctx.lineWidth = .92;
    ctx.beginPath();
    ctx.arc(0, 0, radio, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let marca = 0; marca < 96; marca++) {
    ctx.rotate(Math.PI / 48);
    ctx.fillStyle = marca % 4 === 0 ? '#ffeed9ed' : '#e2aa7285';
    ctx.fillRect(3.78, -.014, marca % 4 === 0 ? .32 : .11, .028);
  }
}

function vidrio(ctx, ancho, alto) {
  const luz = ctx.createLinearGradient(0, 0, 0, alto);
  luz.addColorStop(0, '#efc497');
  luz.addColorStop(.07, '#c6e0ed75');
  luz.addColorStop(.5, '#5686ae52');
  luz.addColorStop(.9, '#82b4ddbd');
  luz.addColorStop(1, '#ecf7ff');
  ctx.fillStyle = luz;
  ctx.fillRect(0, 0, ancho, alto);
  const reflejo = ctx.createLinearGradient(0, 0, ancho, alto / 2);
  for (const inicio of [.08, .24, .67]) {
    reflejo.addColorStop(inicio, '#ffffff00');
    reflejo.addColorStop(inicio + .008, '#fff5ddac');
    reflejo.addColorStop(inicio + .13, '#e5f6ff00');
  }
  ctx.fillStyle = reflejo;
  ctx.fillRect(0, 0, ancho, alto);
}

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
  const lateral=new T.MeshBasicMaterial({
    map:dibujo(256,128,vidrio), transparent:true,opacity:.28,depthWrite:false,
  });
  const luzSuelo = new T.MeshBasicMaterial({
    map:dibujo(1024,1024,luzCubierta), transparent:true, depthWrite:false,
    blending:T.AdditiveBlending, toneMapped:false, opacity:.56,
  });
  const pavimento = objeto(new T.PlaneGeometry(18,18), luzSuelo, 0,.009,5);
  pavimento.rotation.x = -pi / 2;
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
    // Zanca y pasamanos desde la cubierta inferior hasta los dos descansos.
    // Los montantes quedan fuera de la banda transitable de 5,59 a 7,53 m.
    const pendiente = Math.atan2(3.6, 6.12);
    for (const x of [5.23,7.88]) {
      caja(lateral,s*x,2.26,1.73,.025,.77,7.04,pendiente);
      caja(negro,s*x,1.69,1.73,.129,.25,7.09,pendiente);
      caja(cobre,s*x,1.79,1.73,.14,.058,7.09,pendiente);
      caja(ambar,s*x,2.635,1.73,.08,.018,7.09,pendiente);
    }
    for (let i=0; i<14; i++) {
      const altura = .16 + i*.227;
      const z = 4.47 - i*.397;
      caja(acero, s*5.218, altura/2, z, .035, altura, .32);
      caja(cobre, s*5.191, altura/2, z, .028, altura, .029);
    }
    // Suspendida bajo la pasarela, la línea clara se refleja en la pista.
    caja(negro,s*4.744,3.25,9.88,.16,.17,10.16);
    caja(cobre,s*4.655,3.237,9.88,.021,.083,10.16);
    caja(blanco,s*4.638,3.247,9.88,.014,.018,10.16);
    for(const z of [6.4,9.25,12.2,14.65]) {
      caja(negro,s*4.74,3.136,z,.26,.071,.39);
      caja(ambar,s*4.74,3.088,z,.16,.025,.23);
    }
    // Ojo de buey panorámico. Dos costados biselados dejan Saturno en el eje.
    caja(negro,s*7.1,6.96,16.67,3.96,6.8,.28);
    caja(nogal,s*7.1,6.96,16.495,3.73,6.7,.052);
    for (let i=0;i<16;i++) {
      caja(acero,s*(5.38+i*.23),6.96,16.433,.105,6.6,.049);
    }
    caja(cobre,s*5.13,5.57,16.36,.181,4.18,.31);
    caja(ambar,s*5.02,5.57,16.36,.043,4.18,.25);
    caja(cobre,s*4.4,8.38,16.36,.18,2.14,.31,0,0,s*pi/4);
    caja(ambar,s*4.292,8.32,16.36,.044,2.12,.25,0,0,s*pi/4);
    halo(s*5.04,5.87,16.18,2.4,6.2,0xffb161,.43).rotation.y=pi;
    // La estrella de cuatro puntas está en relieve sobre la placa de popa.
    const x = s*6.97;
    caja(cobre,x,5.72,16.408,2.18,3.47,.088);
    caja(negro,x,5.72,16.33,2.09,3.37,.113);
    for (const i of [-1,1]) {
      caja(ambar,x+i*.99,5.72,16.249,.017,3.24,.037);
      for (const j of [-1,1]) {
        caja(blanco,x+i*.34,5.72+j*.086,16.24,.675,.033,.052,0,0,-i*j*.239);
        caja(ambar,x+i*.079,5.72+j*.475,16.24,.032,.912,.052,0,0,i*j*.164);
      }
    }
    halo(x,5.72,16.187,2.6,3.12,0xffad69,.49).rotation.y=pi;
  }
  caja(cobre,0,9.12,16.36,7.37,.19,.31);
  caja(ambar,0,9.007,16.36,7.37,.03,.25);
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
    luzSuelo.opacity=espejo?.visible ? .34 : .56;
  }
  return { reflejar, liberar:()=>espejo?.getRenderTarget().dispose() };
}
