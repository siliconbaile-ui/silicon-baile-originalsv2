import { AudioAnalyzerBridge } from '../../../../engine/astra63/AudioAnalyzerBridge.ts';
import { HeroPerformers } from '../../../../engine/astra63/HeroPerformers.ts';
import { SceneDirector, pixelBudget } from '../../../../engine/astra63/SceneDirector.ts';
import * as T from 'three';
import { manosDj, trajeDj } from './gestos-dj';
import tierra from './cabina.webp';
import saturno from './saturno.webp';
import tripulacion from '../../art/tripulacion.webp?no-inline';
import { crearPublico } from './figuracion';
import { transicionGravedad, elevacionCabina } from './gravedad.js';
import { montarEstudio } from './estudio-vivo';
import { anfitrion } from './anfitriones';
import { arquitectura } from './arquitectura';
import { planos, actividadVocal } from './planos';
import { montarPaseo } from './paseo-3d';
import { giraPlato, gestoDj, alturaFader, fondoFader, recorridoFader } from '../../../../engine/astra63/mesa-dj.js';

// Metros. La esclusa mira hacia -Z. El puente lateral queda a 3,6 m del salón.
const pi = Math.PI;

function dibujo(w, h, pintar) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  pintar(c.getContext('2d'), w, h);
  const mapa = new T.CanvasTexture(c);
  mapa.colorSpace = T.SRGBColorSpace;
  mapa.anisotropy = 4;
  return mapa;
}

function veta(ctx, w, h) {
  ctx.fillStyle = '#5e311f';
  ctx.fillRect(0, 0, w, h);
  for (let j = -30; j < h + 30; j++) {
    ctx.strokeStyle = j % 4 ? '#340b0455' : '#fdc07845';
    ctx.beginPath();
    for (let i = 0; i <= w; i += 4) ctx.lineTo(i, j + 7 * Math.sin(i / 80 + j / 56) + 2 * Math.sin(i / 28 + j / 11));
    ctx.stroke();
  }
}

function suelo(ctx, w, h) {
  ctx.fillStyle = '#202031';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 45000; i++) {
    ctx.fillStyle = i % 2 ? '#ffffff09' : '#00000017';
    ctx.fillRect(Math.random() * w, Math.random() * h, 7, 1);
  }
  for (let i = 0; i < w; i += 128) {
    ctx.fillStyle = '#080914';
    ctx.fillRect(i, 0, 2, h);
    ctx.fillRect(0, i, w, 2);
    ctx.fillStyle = '#ffffff1c';
    ctx.fillRect(i + 2, 0, 1, h);
    ctx.fillRect(0, i + 2, w, 1);
  }
}

const radial = (ctx, w, h) => {
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  for (const [i,a] of [[0,1],[.1,.6],[.36,.16],[1,0]]) g.addColorStop(i, 'rgba(255,255,255,' + a + ')');
  ctx.fillStyle = g;
  ctx.fillRect(0,0,w,h);
};

export function montarSalon(canvas, opciones, perder) {
  const render = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  const mundo = new T.Scene();
  const camara = new T.PerspectiveCamera(54, 1, .05, 95);
  const destino = new T.Vector3();
  const punto = new T.Vector3();
  const objetivo = new T.Vector3();
  const rumbo = new T.Vector3();
  const foco = new T.Vector3();
  const audio=new AudioAnalyzerBridge(), gestos=new HeroPerformers();
  let baile=0,gravedad=0;
  const platillos=[];
  const vistos = new Set();
  const geometria = new T.BoxGeometry();
  const disco = new T.CylinderGeometry(1, 1, 1, 64);
  const cara = new T.PlaneGeometry();
  const lotes = new Map();
  const matriz = new T.Object3D();
  const mate = (color, metalness = .15, roughness = .54, map = null) =>
    new T.MeshStandardMaterial({ color, metalness, roughness, map });
  const luz = color => new T.MeshBasicMaterial({ color,toneMapped:false });
  const nogal = mate(0xffffff, .12, .41, dibujo(512, 256, veta));
  const cobre = mate(0xd68b53, .46, .36);
  const platoCepillado=new T.MeshPhysicalMaterial({color:0x79818b,anisotropy:.69,roughness:.4,metalness:.77,clearcoat:.48});
  const pared = mate(0x29263a, .32);
  const negro = mate(0x0b0d17);
  const cuero = mate(0x874331);
  const crema = mate(0xe2bda4);
  const cristal = new T.MeshBasicMaterial({ color: 0x8acfff, transparent: true, opacity: .14, depthWrite: false });
  const ambar = luz(0xffcc8a), blanco = luz(0xffeed3), azul = luz(0x74ccff);
  const brillo = dibujo(128,128,radial);
  const texturas = [brillo];
  const director=new SceneDirector(mundo,render,brillo);
  let fuera = false, fotograma, ultimo = -100, segundos = 0, estacion, ancho, alto;
  function objeto(geo, mat, x, y, z) {
    const mesh = new T.Mesh(geo,mat);
    mesh.position.set(x,y,z);
    mundo.add(mesh);
    return mesh;
  }
  // Compartir los lotes de balaustres, teclas y luces reduce el coste en móvil.
  function pieza(geo, mat, x,y,z, w,h,d, rx=0,ry=0,rz=0) {
    matriz.position.set(x,y,z);
    matriz.rotation.set(rx,ry,rz);
    matriz.scale.set(w,h,d);
    matriz.updateMatrix();
    const clave = geo.id + ':' + mat.id;
    if (!lotes.has(clave)) lotes.set(clave,{ geo,mat,lista:[] });
    lotes.get(clave).lista.push(matriz.matrix.clone());
  }
  const caja = (...args) => pieza(geometria, ...args);
  const cilindro = (...args) => pieza(disco, ...args);
  function aro(mat,x,y,z,radio,tubo,vertical=false) {
    const mesh = objeto(new T.TorusGeometry(radio,tubo,8,96),mat,x,y,z);
    if (!vertical) mesh.rotation.x = pi/2;
    return mesh;
  }
  function halo(x,y,z,w,h,color=0xff9040,opacidad=.48,reflejo=false) {
    const o = new T.MeshBasicMaterial({ map:brillo, color, transparent:true, opacity:opacidad,
      blending:T.AdditiveBlending, depthWrite:false });
    const m = objeto(cara,o,x,y,z);
    m.scale.set(w,h,1);
    if (reflejo) m.rotation.x = -pi/2;
    return m;
  }
  function rotulo(x,y,z,w,titulo,subtitulo,giro=0) {
    const map = dibujo(1024,200,(c,a,b) => {
      c.textAlign = 'center';
      c.font = 'bold 93px Arial';
      c.fillStyle = '#fff1da';
      c.fillText(titulo,a/2,98,960);
      c.font = 'bold 37px Arial';
      c.fillStyle = '#ffb66e';
      c.fillText(subtitulo,a/2,b-26,940);
    });
    const cartel=objeto(cara,new T.MeshBasicMaterial({ map, transparent:true, toneMapped:false, depthWrite:false }),x,y,z);
    cartel.scale.set(w,w/5,1);
    cartel.rotation.y=giro;
  }
  mundo.background = new T.Color(0x060918);
  mundo.add(new T.HemisphereLight(0xffefe6,0xabbaff,.47));
  const contra=new T.DirectionalLight(0x90caff,1.8);
  contra.position.set(1,4,-8);
  mundo.add(contra);
  const sol = new T.DirectionalLight(0xffe1c1,1.8);
  sol.position.set(-4,7,4);
  mundo.add(sol);
  function lampara(x,y,z,color,intensidad,radio) {
    const l = new T.PointLight(color,intensidad,radio,1.65);
    l.position.set(x,y,z);
    mundo.add(l);
  }
  lampara(-1.16,3.38,-1.07,0xffd6b5,7.6,7);
  lampara(-6.4,6,-3.6,0xffab62,18,7);
  lampara(1.16,2.77,-3.41,0x6dbdff,6.2,5);
  const cielo = new T.TextureLoader().load(tierra, () => { if (!fuera) invalidar(); });
  cielo.colorSpace = T.SRGBColorSpace;
  const vista = objeto(cara, new T.MeshBasicMaterial({ map:cielo }),-9.38,6.9,-13);
  vista.scale.set(40,19.3,1);
  const cieloPopa=new T.TextureLoader().load(saturno,()=>{if(!fuera) invalidar();});
  cieloPopa.colorSpace=T.SRGBColorSpace;
  const popa=objeto(cara,new T.MeshBasicMaterial({map:cieloPopa}),0,7.9,17.46);
  popa.rotation.y=pi;
  popa.scale.set(32,16,1);
  const ventanalEstribor=objeto(cara,popa.material,9.37,5.49,10.1);
  ventanalEstribor.rotation.y=-pi/2;
  ventanalEstribor.scale.set(15,8.1,1);
  const babor=objeto(cara,vista.material,-9.37,5.49,10.1);
  babor.rotation.y=pi/2;
  babor.scale.set(15,8.1,1);
  const salon=arquitectura({mundo,render,objeto,dibujo,caja,halo,cilindro,cobre,ambar,negro,azul,nogal,cristal,blanco});
  caja(mate(0xffffff,.18,.4,dibujo(1024,1024,suelo)),0,-.12,3,19,.24,28);
  caja(negro,0,10.64,3,19,.2,28);
  lampara(0,5,6,0xffc99f,17,10);
  const posar=crearPublico(mundo,brillo);
  const paseo=montarPaseo(mundo,canvas,opciones,invalidar,brillo);
  // La esclusa conserva el código de color de los dos atraques.
  // El anillo central deja libre el ojo de cámara hacia la tarima.
  for (const [x,z,r,tono] of [[0,11.94,1.69,ambar],[6.19,10.86,1.21,azul]]) {
    for(const radio of [r,r+.11])aro(radio===r?tono:cobre,x,.014,z,radio,.017);
    halo(x,.018,z,r*3.4,r*2.14,x?0x39b8fc:0xff9858,.42,true);
  }
  for (const lado of [-1,1]) {
    caja(cobre,lado*1.08,.015,13.38,.04,.025,5.45);
    for(let i=0;i<8;i++) caja(ambar,lado*.82,.019,10.11+i*.78,.045,.018,.22);
    for(let i=0;i<8;i++) caja(lado>0?azul:ambar,lado*6.19,.019,5.13+i*.62,.048,.015,.24);
    const x=lado*6.78;
    caja(negro,4.63*lado,4.06,6.42,.073,.63,2.45);
    caja(lado<0?ambar:azul,4.63*lado,3.74,6.42,.074,.021,2.45);
    rotulo(4.58*lado,4.06,6.42,2.32,lado<0?'ESTUDIO':'MIRADOR',lado<0?'03   /   CREAR':'01   /   EXTERIOR',-lado*pi/2);
    // Iluminación empotrada en la cara inferior de cada galería de llegada.
    for(const dx of [-1,1]) {
      const carril=lado*(6.19+dx*.86);
      caja(cobre,carril,3.182,9.86,.095,.036,10.08);
      caja(lado>0?azul:ambar,carril,3.158,9.86,.041,.014,10.06);
    }
    for(let i=0;i<12;i++) {
      caja(pared,x,3.181,5.07+i*.85,4.21,.032,.06);
      caja(blanco,lado*6.19,3.159,5.07+i*.85,.33,.022,.042);
    }
  }
  for(const [x,w,rotuloPuerta,cinta] of [[0,4.2,'RECEPCIÓN',ambar],[6.43,3.32,'COWORK',azul]]) {
    caja(negro,x,2.56,16.39,w,.91,.08);
    caja(cinta,x,2.08,16.39,w,.034,.085);
    rotulo(x,2.56,16.34,w-.19,rotuloPuerta,'05   /   EMBARQUE',pi);
  }
  // El mirador tiene una baranda ante el ventanal. Su indicador es escénico.
  caja(cristal,6.94,4.06,-8.99,4.07,.9,.056);
  caja(cobre,6.94,4.53,-8.99,4.07,.06,.06);
  caja(azul,6.94,3.65,-8.99,4.07,.04,.08);
  for(const x of [5.42,6.96,8.5]) caja(negro,x,4.04,-8.995,.04,.93,.075);
  for(const x of [5.64,7.8]) caja(azul,x,3.613,-5.34,.024,.018,6.88);
  caja(negro,6.69,4.21,-8.51,2.71,1.22,.33);
  caja(cobre,6.69,4.83,-8.51,2.75,.042,.42);
  caja(azul,6.69,4.76,-8.327,2.67,.028,.04);
  rotulo(6.69,4.35,-8.332,2.31,'MIRADOR','B2BYTES    /    MANDO PRIVADO');
  // Líneas ópticas de la pista y la galería suspendida.
  for(const r of [3.68,4.28,4.48,4.72,5.04]) {
    aro(r===4.48?blanco:cobre,0,.012,5,r,.016);
    aro(cobre,0,8.38,5,r,.068);
    aro(r===4.48?blanco:ambar,0,8.31,5,r,.024);
  }
  for(let i=0;i<32;i++){
    const a=i*pi/16, x=4.49*Math.cos(a), z=5+4.49*Math.sin(a);
    if(i%4===0) cilindro(cobre,x,9.42,z,.018,2.12,.018);
    cilindro(blanco,x,8.23,z,.055,.12,.055);
    if(i%2===0) halo(x,.016,z,.83,3.5,0xffb477,.5,true);
  }
  for(const lado of [-1,1]){
    for(const z of [6.36,7.78]){
      caja(cuero,lado*7.76,.306,z,.866,.286,1.4);
      caja(cuero,lado*8.12,.74,z,.168,.922,1.4);
      caja(ambar,lado*7.34,.18,z,.04,.022,1.4);
    }
    cilindro(nogal,lado*7.14,.591,7.05,.42,.074,.42);
    cilindro(cobre,lado*7.14,.29,7.05,.097,.58,.097);
    for(let j=0;j<11;j++) {
      const z=-6+j*1.91;
      caja(ambar,lado*8.6,9.2,z,.024,1.9,.12);
      halo(lado*7.91,.014,z,2.3,4.4,0xffb779,.45,true);
    }
  }
  caja(pared,0,.27,-9.9,19,.54,.4);
  caja(ambar,0,.55,-9.66,19,.035,.05);
  for (const x of [-8.6,-4.15,4.15,8.6]) {
    caja(negro,x,4.3,-10,.24,8.6,.42);
    caja(cobre,x+.1,4.3,-9.76,.05,8.6,.05);
  }
  for (const z of [-9.45,-6.7,-1.35,4.15,8.2,12.6]) {
    caja(pared,0,10.18,z,14,.36,.45);
    caja(ambar,0,9.97,z,13.2,.042,.12);
    for (const lado of [-1,1]) {
      caja(pared,lado*8.83,4,z,.46,8,.48);
      caja(cobre,lado*7.78,9,z,.41,3.3,.46,0,0,lado*.77);
      caja(blanco,lado*7.58,8.87,z,.05,3.14,.22,0,0,lado*.77);
      caja(ambar,lado*8.56,4,z,.045,7.55,.23);
      halo(lado*8.5,4,z+.2,2,7);
    }
  }
  for (const s of [-1,1]) {
    {
      caja(nogal,s*9.28,5,-2.86,.18,11,16.28);
      caja(nogal,s*9.28,1.57,11.14,.18,3.14,11.72);
      caja(nogal,s*9.28,9.43,11.14,.18,2.14,11.72);
      for(const y of [3.14,8.36]) caja(cobre,s*9.16,y,11.14,.21,.14,11.72);
      for(const z of [5.28,9.19,13.09,17]) caja(cobre,s*9.15,5.75,z,.26,5.22,.16);
    }
    for (let i=0;i<80;i++) {
      const z=16-i*.338;
      if(z<5.28) caja(pared,s*9.11,5,z,.13,10.1,.068);
    }
    // Pasarela alta, vidrio y escalera iluminada.
    caja(nogal,s*6.97,3.43,-5.65,4.34,.34,8.6);
    caja(cobre,s*6.97,3.45,-1.33,4.36,.2,.12);
    caja(blanco,s*6.97,3.36,-1.252,4.18,.026,.04);
    caja(ambar,s*4.78,3.36,-5.6,.038,.055,8.48);
    caja(cristal,s*4.88,4.05,-5.6,.025,.86,8.58);
    caja(cobre,s*4.88,4.5,-5.6,.065,.06,8.58);
    for (let i=0;i<8;i++) caja(cobre,s*4.88,4.03,-1.42-i*1.19,.055,.94,.055);
    for (let i=0;i<18;i++) {
      const z=4.625-i*.34, h=.2*(i+1);
      caja(pared,s*6.56,h/2,z,2.65,h,.34);
      caja(ambar,s*6.56,h-.046,z+.174,2.52,.025,.02);
      if (i%3===0) for(const r of [-1,1]) caja(cobre,s*6.56+r*1.32,h+.39,z,.047,.85,.047);
    }
    for(const r of [-1,1]) caja(cobre,s*6.56+r*1.32,2.69,1.73,.075,.09,7.12,.531);
    // Pilas acústicas enmarcan el escenario.
    const x=s*3.66;
    caja(negro,x,2.1,-4.38,1.04,4.2,.94);
    for(const d of [-.51,.51]) {
      caja(cobre,x+d,2.09,-3.88,.052,4.14,.08);
      caja(ambar,x+d,2.09,-3.83,.014,3.88,.026);
    }
    for (const y of [.62,1.66,2.7,3.62]) {
      cilindro(pared,x,y,-3.84,.436,.12,.436,pi/2);
      cilindro(negro,x,y,-3.765,.362,.05,.362,pi/2);
      aro(cobre,x,y,-3.72,.415,.019,true);
      aro(y>3?azul:cobre,x,y,-3.72,.15,.018,true);
    }
    for (const z of [-3.5,1.1,5.3]) {
      halo(s*3.56,.018,z,1.3,5.1,0xff8240,.52,true);
      caja(cobre,s*3.3,.014,z,.042,.018,4);
      caja(ambar,s*3.21,.014,z,.024,.018,4);
    }
    for(let i=0;i<8;i++) {
      const a = i*.19-.66, px=s*(5.33+Math.cos(a)*2.5), pz=-5.9+Math.sin(a)*2.5;
      caja(cuero,px,.42,pz,.87,.4,.52,0,-s*a);
      caja(cuero,px+s*.36,.85,pz,.19,.92,.5,0,-s*a);
    }
  }
  for(const r of [1.96,2.36,2.72,3.12]) {
    aro(cobre,0,7.63,-2,r,.09);
    aro(blanco,0,7.548,-2,r,.028);
  }
  for(const r of [2.83,3,3.16]) aro(r===3?azul:ambar,0,.028,-2,r,.016);
  cilindro(negro,0,.12,-2,2.74,.24,2.74);
  cilindro(cobre,0,.234,-2,2.73,.05,2.73);
  cilindro(pared,0,.271,-2,2.69,.035,2.69);
  for(const y of [.067,.234,.297]){
    const r=y<.2?2.741:2.725;
    aro(y===.234?azul:ambar,0,y,-2,r,.012);
  }
  for(const s of [-1,1]){
    halo(s*1.86,2.19,-3.53,2,3.1,s>0?0x4caeff:0xff9944,.39);
    halo(s*2.68,3.78,-3.54,1.47,1.33,0xffcc9a,.72);
    for(let j=0;j<13;j++){
      const h=.31+.116*Math.cos(j*.63);
      caja(j%3?cobre:ambar,s*(2.23+j*.056),2.21,-3.8,.012,h,.012);
    }
  }
  halo(0,.034,1.7,5,3.4,0x498fff,.46,true);
  // Mirador público ante la fachada de mando. La cabina operativa pertenece a B2Bytes.
  const vidrio=mate(0x102335,.38,.19);
  const curva=(mat,y,h,r)=>{
    const frente=objeto(new T.CylinderGeometry(r,r,h,72,1,true,-1.39,2.78),mat,0,y,-9.45);
    frente.scale.z=.56;
  };
  curva(vidrio,5.54,3.58,4.48);
  for(const y of [3.67,4.86,6.72,7.35]){
    curva(cobre,y,.15,4.54);
    curva(y===4.86?azul:ambar,y-.074,.031,4.57);
  }
  for(let i=-6;i<=6;i++){
    const a=i*.224;
    caja(i%3?cobre:ambar,Math.sin(a)*4.55,5.52,Math.cos(a)*2.558-9.45,.022,3.57,.045);
  }
  cilindro(negro,0,3.61,-9.4,4.93,.25,2.87);
  cilindro(cobre,0,3.5,-9.4,4.91,.065,2.85);
  caja(negro,0,5.793,-6.86,4.17,1.1,.14);
  rotulo(0,5.75,-6.78,3.72,'B2BYTES','01    /    MANDO    PRIVADO');
  caja(negro,0,4.16,-6.85,5.44,1.06,.16);
  rotulo(0,4.13,-6.75,4.76,'SILICON BAILE','O   R   I   G   I   N   A   L   S');
  // Tabla elíptica en nogal, borde de cobre, tornamesas y mezclador.
  for(const x of [-1.24,1.24]) {
    cilindro(negro,x,.835,-2,.21,1.12,.21);
    cilindro(cobre,x,.39,-2,.36,.18,.36);
  }
  cilindro(nogal,0,1.33,-2,2.39,.22,.89);
  cilindro(ambar,0,1.35,-2,2.397,.023,.894);
  cilindro(cobre,0,1.45,-2,2.394,.04,.89);
  cilindro(nogal,0,1.476,-2,2.37,.026,.88);
  caja(negro,0,1.5,-2,3.08,.076,1.24);
  for(const s of [-1,1]) {
    const x=s*.93;
    const tinta=s<0?ambar:azul;
    caja(negro,x,1.545,-2,1.024,.046,1.092);
    caja(platoCepillado,x,1.567,-2,1.015,.006,1.081);
    caja(negro,x,1.572,-2,1.003,.009,1.067);
    cilindro(platoCepillado,x,1.59,-2,.436,.115,.436);
    cilindro(negro,x,1.658,-2,.38,.04,.38);
    const marca=objeto(geometria,s<0?ambar:azul,x,1.692,-2);
    marca.scale.set(.021,.012,.105);
    const piloto=objeto(geometria,luz(s<0?0xffbe70:0x79e6ff),x,1.586,-2.48);
    piloto.scale.set(.36,.009,.028);
    platillos.push({marca,piloto,lado:s<0?'a':'b',x,angulo:0});
    for(let j=0;j<48;j++){
      const a=j*pi/24;
      caja(j%4===0?crema:pared,x+.394*Math.sin(a),1.678,-2+.394*Math.cos(a),
        .011,.008,j%4===0?.027:.014,0,a);
    }
    cilindro(platoCepillado,x,1.679,-2,.115,.006,.115);
    cilindro(negro,x,1.683,-2,.091,.005,.091);
    cilindro(crema,x,1.688,-2,.014,.017,.014);
    for(const [r,mat,ribete] of [[.084,tinta,.003],[.337,platoCepillado,.003],[.362,tinta,.004],[.425,cobre,.003]]){
      aro(mat,x,1.68,-2,r,ribete);
    }
    // Ranuras finas de vinilo y pads de dos filas. Todo el metal comparte lotes.
    for(let i=0;i<42;i++){
      const a=i*pi/21;
      caja(platoCepillado,x+.291*Math.sin(a),1.679,-2+.291*Math.cos(a),.005,.003,.046,0,a);
    }
    for(let i=0;i<8;i++){
      const px=x+(i%4-1.5)*.111,pz=-1.557+Math.floor(i/4)*.055;
      caja(pared,px,1.583,pz,.1,.012,.049);
      caja(i===0 || i===5?tinta:platoCepillado,px,1.591,pz,.09,.006,.037);
    }
    for(const dx of [-.449,.449]){
      caja(pared,x+dx,1.58,-2,.02,.01,.54);
      caja(crema,x+dx,1.596,-2+s*dx*.24,.052,.019,.024);
    }
  }
  caja(negro,0,1.55,-2,.838,.042,1.174);
  for(let i=0;i<6;i++) {
    const x=(i-2.5)*.126;
    const z=-1.829+Math.sin(i*4)*.116;
    caja(pared,x,1.576,-1.829,.024,.01,.402);
    for(let j=0;j<11;j++)caja(platoCepillado,x+.039,1.574,-1.64-j*.037,j%5?.012:.023,.004,.005);
    caja(platoCepillado,x,1.59,z,.079,.029,.059);
    caja(i<3?ambar:azul,x,1.606,z,.071,.004,.007);
    caja(i===1 || i===4?azul:pared,x,1.58,-1.536,.064,.015,.042);
    for(let j=0;j<3;j++){
      const nz=-2.144-j*.124;
      cilindro(platoCepillado,x,1.577,nz,.043,.008,.043);
      cilindro(negro,x,1.606,nz,.032,.055,.032);
      cilindro(j===1?cobre:pared,x,1.635,nz,.031,.006,.031);
      caja(crema,x,1.639,nz+.014,.005,.003,.023);
    }
  }
  // Plataforma bajo los pies del operador y arcos de luz que enmarcan la cabina.
  caja(negro,0,.352,-2.7,1.5,.128,.94);
  // Monitores de campo cercano. Los dos recintos miran hacia la mesa.
  const carbon=mate(0x131c28,.27,.26);
  const membrana=mate(0x253343,.2,.62);
  for(const s of [-1,1]){
    const px=1.08*s, pz=-3.61, angulo=-s*.31;
    caja(negro,px,1.026,pz,.066,1.29,.066);
    caja(negro,px,.32,pz,.44,.07,.42);
    caja(carbon,px,1.99,pz,.433,.709,.345,0,angulo);
    const caraZ=pz+.176*Math.cos(angulo), caraX=px+.176*Math.sin(angulo);
    caja(negro,caraX,1.99,caraZ,.406,.674,.018,0,angulo);
    for(const [y,radio] of [[1.895,.158],[2.192,.072]]){
      for(const [factor,dist,mat] of [[1,.016,platoCepillado],[.96,.02,negro],[.81,.026,membrana],[.38,.036,negro]]){
        const r=radio*factor;
        cilindro(mat,caraX+dist*Math.sin(angulo),y,caraZ+dist*Math.cos(angulo),r,.014,r,pi/2,0,-angulo);
      }
      aro(cobre,caraX+.035*Math.sin(angulo),y,caraZ+.035*Math.cos(angulo),radio*.85,.004,true).rotation.y=angulo;
    }
    caja(s<0?ambar:azul,caraX,1.695,caraZ+.018,.052,.007,.008,0,angulo);
    const x=1.52*s, tono=s<0?0xf9a85f:0x629aff;
    halo(x,2.21,-4.16,1.48,2.9,tono,.42);
    halo(s*.47,2.29,-3.96,1.4,1.8,tono,.25);
    halo(x,2.88,-4.18,.82,.82,tono,.65);
    caja(cobre,x,2.13,-4.24,.048,1.91,.052);
    caja(s<0?ambar:azul,x-s*.029,2.13,-4.19,.009,1.9,.01);
  }
  // Crossfader detrás de los siete canales, al alcance de la mano del DJ.
  caja(pared,0,alturaFader-.052,fondoFader,recorridoFader*2+.11,.052,.075);
  const faderDj=objeto(geometria,crema,0,alturaFader-.022,fondoFader);
  faderDj.scale.set(.07,.044,.087);
  // Estudio de la segunda planta.
  const centro=-6.69;
  const anfitriones=[anfitrion(mundo,centro-.876,true),anfitrion(mundo,centro+.876,false)];
  const dj=anfitrion(mundo,0,false,true);
  caja(negro,centro,3.91,-9.1,4.06,.63,.26);
  caja(ambar,centro,4.23,-9.09,4.12,.026,.31);
  for(const r of [1.2,1.42,1.52]){
    aro(cobre,centro,7.56,-5.1,r,.048);
    aro(blanco,centro,7.51,-5.1,r,.011);
  }
  for(const s of [-1,1]){
    const x=centro+s*1.96;
    caja(negro,x,6.02,-8.61,.11,4.42,.32);
    caja(ambar,x,6.02,-8.443,.028,4.42,.028);
    caja(cobre,x-s*.32,8.39,-8.61,.12,1.23,.32,0,0,s*.62);
    caja(cristal,x,5.66,-5.81,.02,4.12,5.56);
    for(let j=0;j<13;j++) caja(nogal,x,5.66,-7.95+j*.126,.093,4.12,.038);
    halo(x,6.3,-7.86,1.75,4,0xffb86c,.42);
  }
  cilindro(nogal,centro,4.42,-4.64,1.85,.17,.837);
  cilindro(cobre,centro,4.48,-4.64,1.858,.022,.843);
  cilindro(ambar,centro,4.394,-4.64,1.852,.019,.842);
  cilindro(negro,centro,4.326,-4.64,1.77,.05,.781);
  for(const x of [centro-.89,centro+.89]){
    halo(x,4.509,-4.51,1.33,.85,0xffbd78,.23,true);
  }
  for(const s of [-1,1]) {
    const x=centro+s*.876;
    caja(pared,x,4,-4.64,.17,.9,.8);
    caja(cuero,x,4.2,-5.68,.88,1.02,.2,.12);
    caja(negro,x,3.93,-5.45,.88,.19,.8);
    const mx=x+s*.51;
    cilindro(cobre,mx,4.55,-4.64,.108,.07,.108);
    caja(negro,mx,4.85,-4.64,.038,.64,.038);
    caja(cobre,mx-s*.255,5.13,-4.64,.6,.04,.04,0,0,s*.23);
    cilindro(negro,mx-s*.5,5,-4.64,.069,.27,.069,0,0,-s*.45);
    cilindro(negro,mx,5.13,-4.64,.057,.085,.057,pi/2);
    cilindro(cobre,mx,5.13,-4.59,.028,.026,.028,pi/2);
    caja(negro,mx-s*.26,5.08,-4.64,.57,.018,.028,0,0,s*.23);
    for(let j=0;j<7;j++) cilindro(j===6?cobre:pared,mx-s*(.47+j*.007),5.071-j*.015,-4.64,.073,.006,.073,0,0,-s*.45);
    caja(negro,x,4.39,-3.801,.834,.17,.022);
    rotulo(x,4.394,-3.784,.684,s<0?'LYA':'ALFI',s<0?'A N F I T R I O N A':'T E C N O L O G Í A');
    // Teclas y potenciómetros físicos en cada puesto.
    caja(negro,x,4.53,-4.48,.72,.05,.42);
    for(let i=0;i<5;i++) {
      caja(i===0?ambar:azul,x-.23+i*.11,4.565,-4.34,.076,.02,.043);
      cilindro(cobre,x-.23+i*.11,4.58,-4.56,.035,.076,.035);
    }
  }
  // Cada señal responde solo al turno identificado en la reproducción.
  const estudio=montarEstudio({mundo,centro,caja,cilindro,halo,negro,cobre,pared});
  const senales = [];
  function senal(x,y,z,r,color) {
    const esfera = objeto(new T.SphereGeometry(r,44,26),mate(color,.36,.22),x,y,z);
    const aura = halo(x,y,z+.04,r*6,r*6,color,.74);
    const lineas = [];
    for(let i=0;i<7;i++) {
      const anillo = aro(i===3?blanco:luz(color),x,y,z,r*(1.24+i*.062),r*.012);
      anillo.rotation.z = .45;
      lineas.push(anillo);
    }
    senales.push({esfera,aura,lineas});
  }
  senal(centro-.876,4.61,-4.42,.042,0xff9255);
  senal(centro+.876,4.61,-4.42,.042,0x55aaff);
  caja(negro,0,.816,-1.35,3.15,.48,.08);
  rotulo(0,.811,-1.295,2.21,'DJ ASTROTURISTA','C O N S O L A    A / B');
  const comunicador=halo(centro,4.58,-4.37,1.46,.56,0x77deff,0);
  // Los tres retratos comparten la misma descarga. SB001, si se abre, tiene prioridad.
  // Una ilustración nunca indica quién habla. Eso se reserva a las luces de la mesa.
  const figuras = [...anfitriones, dj];
  const bases=figuras.map(f=>f.cuerpo.position.y);
  const elevaciones=[0,0,0];
  const retratos = figuras.map((_,i)=>{
    const m = objeto(i===2?trajeDj():cara,new T.MeshBasicMaterial({alphaTest:.32,alphaToCoverage:true,toneMapped:false,side:T.DoubleSide}),
      i===2?0:centro+(i?1:-1)*.876, i===2?1.29:4.85, i===2?-2.88:-5.43);
    m.scale.set(i===2?1.27:1.61,i===2?2.54:2.06,1);
    m.visible=false;
    return m;
  });
  const moverDj=manosDj(mundo,retratos[2]);
  let djBlender=null;
  const cargaDj=new AbortController();
  function elegirRetrato(i) {
    if(i===2 && djBlender){
      djBlender.scene.visible=!pantallas[i].visible;
      figuras[i].cuerpo.visible=false;
      retratos[i].visible=false;
      return;
    }
    const visible = !pantallas[i].visible;
    retratos[i].visible = visible && !!retratos[i].material.map;
    figuras[i].cuerpo.visible = visible && !retratos[i].visible;
  }
  const pantallas = [[centro-.876,5.55,-6.2,1.685],[centro+.876,5.55,-6.2,1.685],[0,3.26,-3.76,3.86]]
    .map(([x,y,z,w])=>{
      const m=objeto(cara,new T.MeshBasicMaterial({transparent:true,alphaTest:.1}),x,y,z);
      m.scale.set(w,w*9/16,1);
      m.visible=false;
      return m;
    });
  canvas.dataset.djModelo='cargando';
  async function vestirDj(){
    try{
      const {cargarDj}=await import('../../../../engine/astra63/dj-astroturista.js');
      const actor=await cargarDj(new URL('./dj-astroturista.glb.gz',import.meta.url),cargaDj.signal);
      if(fuera){actor.eliminar();return;}
      djBlender=actor;
      mundo.add(actor.scene);
      elegirRetrato(2);
      canvas.dataset.djModelo='blender';
    }catch{
      if(fuera)return;
      canvas.dataset.djModelo='reserva';
    }
    invalidar();
  }
  vestirDj();
  const barras = new T.InstancedMesh(geometria,azul,55);
  mundo.add(barras);
  for(const {geo,mat,lista} of lotes.values()) {
    const lote=new T.InstancedMesh(geo,mat,lista.length);
    lista.forEach((m,i)=>lote.setMatrixAt(i,m));
    mundo.add(lote);
  }
  let paneo=0,altura=0, metaGiro=0, encuadrado=-1, arrastre;
  const mover = e => {
    if (!arrastre || arrastre.id!==e.pointerId) return;
    metaGiro=paneo=(arrastre.x+(e.clientX-arrastre.u)/ancho*pi*1.6)%(2*pi);
    altura=T.MathUtils.clamp(arrastre.y+(e.clientY-arrastre.v)/alto*1.5,-.55,.55);
    invalidar();
  };
  canvas.onpointerdown=e=>{
    metaGiro=paneo;
    canvas.setPointerCapture(e.pointerId);
    arrastre={id:e.pointerId,u:e.clientX,v:e.clientY,x:paneo,y:altura};
  };
  canvas.onpointermove=mover;
  canvas.onlostpointercapture=()=>{arrastre=null;};
  function ajustar() {
    ancho=Math.max(1,canvas.clientWidth);
    alto=Math.max(1,canvas.clientHeight);
    camara.aspect=ancho/alto;
    camara.fov=T.MathUtils.clamp(52/Math.pow(camara.aspect/1.7,.57),42,86);
    camara.updateProjectionMatrix();
    render.setPixelRatio(pixelBudget(ancho,alto,window.devicePixelRatio,director.quality.scale));
    render.setSize(ancho,alto,false);
    encuadrado=-1;
    invalidar();
  }
  function invalidar() {
    if (!fuera && !fotograma && !document.hidden) fotograma=requestAnimationFrame(pintar);
  }
  function pintar(ahora) {
    fotograma=null;
    if (fuera || document.hidden) return;
    const { lugar, encuadre=0, quieto, bailando, paseo:caminando }=opciones.current;
    if(!quieto && director.quality.sample(ahora-ultimo)){
      const dpr=pixelBudget(ancho,alto,window.devicePixelRatio,director.quality.scale);
      if(dpr!==render.getPixelRatio())render.setPixelRatio(dpr);
    }
    const margen=caminando ? (ancho<900 && alto>=490?.117:.084) : 0;
    const primerPlanoDJ=!bailando && !caminando && lugar==='mesa' && encuadre===0;
    const lens=primerPlanoDJ
      ? T.MathUtils.clamp(28/Math.pow(camara.aspect/1.7,.57),27,69)
      : T.MathUtils.clamp(52/Math.pow(camara.aspect/1.7,.57),caminando?68:42,86);
    if(camara.fov!==lens){camara.fov=lens;camara.updateProjectionMatrix();}
    if(margen!==encuadrado){
      if(margen)camara.setViewOffset(ancho,alto,0,-margen*alto,ancho,alto);
      else camara.clearViewOffset();
      encuadrado=margen;
    }
    const dt=Math.min(.067,(ahora-ultimo)/1000);
    ultimo=ahora;
    if (!quieto) segundos+=dt;
    const clave=caminando?'paseo-'+caminando:bailando?'baile':lugar+encuadre;
    const cambio=estacion!==clave;
    if (cambio) {
      if(!caminando)paseo.limpiar();
      const [,pos,fijar]=bailando?['Pista',[0,1.66,4.17],[0,1.92,-2.1]]:planos[lugar][encuadre];
      destino.fromArray(pos);
      objetivo.fromArray(fijar);
      // Cortar al contraplano. Una interpolación de 180° atravesaría el escenario.
      if(!estacion || estacion==='baile' || bailando || estacion.startsWith('mando') || lugar==='mando' || estacion==='esclusa2' || clave==='esclusa2' ||
        estacion==='mesa2' || clave==='mesa2' ||
        (estacion.startsWith('puente') !== (lugar==='puente'))) {
        punto.copy(destino); rumbo.copy(objetivo);
      }
      metaGiro=paneo=altura=0;
      estacion=clave;
    }
    const detalle=lugar==='puente' && encuadre!==0;
    const pulso=actividadVocal(opciones.current);
    const {sonando,tempo,cruce,voz}=opciones.current;
    const amp=Math.max(pulso.lya,pulso.alfi,pulso.grupo);
    const frame=quieto?audio.frame:audio.update(opciones.current,segundos,dt,amp);
    if(!quieto)gestos.update(frame,dt,cruce,voz,amp);
    else gestos.levels.fill(0);
    const niveles=gestos.levels;
    estudio.actualizar(niveles,dt,quieto);
    comunicador.material.opacity=niveles[2]*.94;
    const rotuloTempo=audio.measured && sonando && !quieto?'≈ '+Math.round(frame.bpm)+' BPM':'';
    if(tempo && tempo.textContent!==rotuloTempo)tempo.textContent=rotuloTempo;
    director.update(frame,segundos,quieto);
    paneo+=quieto?metaGiro-paneo:(metaGiro-paneo)*(1-Math.exp(-dt*9));
    if(Math.abs(metaGiro-paneo)<.006)paneo=metaGiro;
    baile=audio.beats*2*pi/6.2;
    const ritmo=(1-.72*gestos.listening)*(.48*frame.beatImpulse+(.5+.5*Math.cos(baile*6.2))*(sonando?.38+.57*frame.subBassEnergy:.12));
    gravedad=transicionGravedad(gravedad,paseo.flotando,dt,opciones.current.bloquearPaseo,quieto,paseo.flotando?.8:.35);
    const flotantes=String(posar(baile,gravedad,segundos,gestos.listening,frame));
    const progreso=gravedad.toFixed(2);
    if(canvas.dataset.gravedad!==progreso)canvas.dataset.gravedad=progreso;
    if(canvas.dataset.flotantes!==flotantes)canvas.dataset.flotantes=flotantes;
    figuras.forEach(({cuerpo},i)=>{
      elevaciones[i]=elevacionCabina(i,segundos,gravedad);
      cuerpo.position.y=bases[i]+elevaciones[i];
    });
    for(const plato of platillos){
      const gira=giraPlato(plato.lado,opciones.current);
      if(gira && !quieto)plato.angulo=(plato.angulo+dt*3.49)%(2*pi);
      plato.piloto.visible=gira;
      plato.marca.position.x=plato.x+.27*Math.sin(plato.angulo);
      plato.marca.position.z=-2+.27*Math.cos(plato.angulo);
      plato.marca.rotation.y=plato.angulo;
    }
    if (dj.cuerpo.visible) dj.posar(segundos,0);
    anfitriones.forEach((a,i)=>{if(a.cuerpo.visible)a.posar(segundos,niveles[i],detalle && i!==encuadre-1);});
    salon.reflejar(director.quality.scale>.84 && (lugar==='esclusa' || clave==='mando1') && ancho>=800 && alto>=430);
    const avance=quieto?1:1-Math.exp(-dt*4.6);
    punto.lerp(destino,avance);
    rumbo.lerp(objetivo,avance);
    camara.position.copy(punto);
    // Dejar sitio a las dos manos en vertical también al girar el teléfono.
    if(primerPlanoDJ && camara.aspect<1){
      const anchoVisual=camara.aspect*Math.tan(lens*pi/360);
      const retirada=T.MathUtils.clamp(1.06/anchoVisual-2.65,0,1.42);
      camara.position.z+=retirada;
      camara.position.y+=retirada*.21;
      camara.position.x*=Math.max(0,camara.aspect-.52);
    }
    if(caminando)paseo.pintar(camara,paneo,altura,dt,segundos,baile,ritmo);
    retratos.forEach((r,i)=>{
      if(!r.visible)return;
      if(i===2){
        r.position.x=.058*Math.sin(baile*2.2)+.034*Math.sin(baile*.8);
        r.position.y=1.29+.032*ritmo+elevaciones[i];
        r.rotation.z=.045*Math.sin(baile*2.2);
        r.rotation.x=.015+.034*ritmo+.091*gestos.nod;
      }else{
        estudio.posar(r,i,camara,segundos,elevaciones[i],quieto);
      }
    });
    const estado=opciones.current;
    const gesto=gestoDj(estado);
    const fader=estado.mesaManual?.current?.fader ?? estado.consola?.fader ?? .5;
    faderDj.position.x=(2*fader-1)*recorridoFader;
    if(canvas.dataset.djGesto!==gesto)canvas.dataset.djGesto=gesto;
    const posicionFader=fader.toFixed(2);
    if(canvas.dataset.djFader!==posicionFader)canvas.dataset.djFader=posicionFader;
    if(djBlender?.scene.visible)djBlender.posar(gesto,fader,segundos,ritmo,elevaciones[2],dt,quieto);
    moverDj(baile,ritmo,sonando,elevaciones[2],gestos);
    if(!quieto && caminando)camara.position.y+=.007*ritmo;
    if(!caminando){
      camara.position.x+=(detalle?.012:.04)*Math.sin(segundos*.43);
      if(bailando && sonando && !quieto){
        camara.position.x+=.016*Math.sin(baile*3.1);
        camara.position.y+=.008*ritmo;
      }
      foco.subVectors(rumbo,camara.position);
      const azimut=Math.atan2(foco.x,-foco.z)-paneo;
      const elevacion=T.MathUtils.clamp(Math.atan2(foco.y,Math.hypot(foco.x,foco.z))+altura,-1.4,1.4);
      camara.rotation.set(elevacion,-azimut,0,'YXZ');
    }
    const giro=String(((Math.round(paneo*180/pi)%360)+360)%360);
    if(canvas.dataset.giro!==giro)canvas.dataset.giro=giro;
    matriz.rotation.set(0,0,0);
    for(let i=0;i<55;i++){
      matriz.position.set((i-27)*.062,1.147,-1.24);
      matriz.scale.set(.026,.035+frame.spectrumBands[Math.floor(i*32/55)]*.34,.026);
      matriz.updateMatrix();
      barras.setMatrixAt(i,matriz.matrix);
    }
    barras.instanceMatrix.needsUpdate=true;
    senales.forEach(({aura,lineas,esfera},i)=>{
      const pulso=niveles[i]*.32;
      esfera.scale.setScalar(1+pulso);
      aura.material.opacity=.71+pulso;
      lineas.forEach((m,j)=>{
        m.rotation.x=1.08+.39*Math.sin(segundos*.56+j*.35)+pulso;
        m.rotation.y=.9*Math.cos(segundos*.43+j*.14);
      });
    });
    render.render(mundo,camara);
    if (!quieto) invalidar();
  }
  const observer = new ResizeObserver(ajustar);
  observer.observe(canvas);
  document.addEventListener('visibilitychange',invalidar);
  canvas.addEventListener('webglcontextlost',perder);
  ajustar();
  new T.TextureLoader().load(tripulacion, textura=>{
    if(fuera){textura.dispose();return;}
    textura.colorSpace=T.SRGBColorSpace;
    textura.anisotropy=Math.min(8,render.capabilities.getMaxAnisotropy());
    retratos.forEach((m,i)=>{
      const mapa=i===0?textura:textura.clone();
      const alto=i===2?1:.64;
      mapa.repeat.set(.5,alto);
      mapa.offset.set(i===0?0:.5,1-alto);
      m.material.map=mapa;
      m.material.needsUpdate=true;
      elegirRetrato(i);
    });
    canvas.dataset.tripulacion='b2bytes';
    invalidar();
  },undefined,()=>{if(!fuera)canvas.dataset.tripulacion='geometria';});
  return {
    invalidar,
    caminar:paseo.caminar, flotar:paseo.flotar, altura:paseo.altura, frenar:paseo.frenar,
    aPista(){arrastre=null;paneo=altura=0;paseo.aPista();},
    monitores(fotos,atlas=false) {
      pantallas.forEach((m,i)=>{
        m.material.map?.dispose();
        m.material.map=null;
        if (fotos?.[i]) {
          m.material.map=new T.CanvasTexture(fotos[i]);
          m.material.map.colorSpace=T.SRGBColorSpace;
        }
        m.material.needsUpdate=true;
        m.visible=Boolean(m.material.map);
        if(i<2) {
          m.scale.set(atlas?1.6:1.685,atlas?1.6:1.685*9/16,1);
          m.position.y=atlas?5.118:5.72;
          m.position.z=atlas?-5.45:-6.2;
        }
        elegirRetrato(i);
      });
      invalidar();
    },
    girar(){metaGiro+=pi;altura=0;invalidar();},
    centrar() {metaGiro=paneo=altura=0; invalidar();},
    eliminar() {
      fuera=true;
      observer.disconnect();
      document.removeEventListener('visibilitychange',invalidar);
      canvas.removeEventListener('webglcontextlost',perder);
      canvas.onpointerdown=canvas.onpointermove=canvas.onlostpointercapture=null;
      cancelAnimationFrame(fotograma);
      cargaDj.abort();
      djBlender?.eliminar();
      paseo.eliminar();
      salon.liberar();
      director.dispose();
      mundo.traverse(m=>{
        if (m.isInstancedMesh) vistos.add(m);
        if (m.geometry) vistos.add(m.geometry);
        if (m.material) {
          vistos.add(m.material);
          if(m.material.map) vistos.add(m.material.map);
        }
      });
      texturas.forEach(t=>vistos.add(t));
      vistos.forEach(r=>r.dispose());
      render.dispose();
    },
  };
}
