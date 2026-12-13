import * as T from 'three';
import tierra from './cabina.webp';

// Metros. La esclusa mira hacia -Z. El puente lateral queda a 3,6 m del salón.
const paradas = {
  esclusa: [[0, 2.55, 9.8], [0, 2.64, -3.5]],
  mesa: [[.82, 2.46, 2.62], [0, 2.03, -2.4]],
  puente: [[-6.64, 5.32, -1.51], [-6.68, 5.12, -4.9]],
};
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
  ctx.fillStyle = '#924527';
  ctx.fillRect(0, 0, w, h);
  for (let j = -30; j < h + 30; j++) {
    ctx.strokeStyle = j % 4 ? '#340b0485' : '#fdc07885';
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
  const render = new T.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'low-power' });
  const mundo = new T.Scene();
  const camara = new T.PerspectiveCamera(54, 1, .05, 95);
  const destino = new T.Vector3();
  const punto = new T.Vector3();
  const objetivo = new T.Vector3();
  const rumbo = new T.Vector3();
  const foco = new T.Vector3();
  const vistos = new Set();
  const geometria = new T.BoxGeometry();
  const disco = new T.CylinderGeometry(1, 1, 1, 64);
  const cara = new T.PlaneGeometry();
  const lotes = new Map();
  const matriz = new T.Object3D();
  const mate = (color, metalness = .15, roughness = .54, map = null) =>
    new T.MeshStandardMaterial({ color, metalness, roughness, map });
  const luz = color => new T.MeshBasicMaterial({ color });
  const nogal = mate(0xffffff, .12, .41, dibujo(512, 256, veta));
  const cobre = mate(0xd68b53, .46, .36);
  const pared = mate(0x3b3742, .32);
  const negro = mate(0x141725);
  const cuero = mate(0x874331);
  const crema = mate(0xe2bda4);
  const cristal = new T.MeshBasicMaterial({ color: 0x8acfff, transparent: true, opacity: .14, depthWrite: false });
  const ambar = luz(0xffcc8a), blanco = luz(0xffeed3), azul = luz(0x74ccff);
  const brillo = dibujo(128,128,radial);
  const texturas = [brillo];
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
  function rotulo(x,y,z,w,titulo,subtitulo) {
    const map = dibujo(1024,200,(c,a,b) => {
      c.textAlign = 'center';
      c.font = 'bold 93px Arial';
      c.fillStyle = '#fff1da';
      c.fillText(titulo,a/2,98,960);
      c.font = 'bold 37px Arial';
      c.fillStyle = '#ffb66e';
      c.fillText(subtitulo,a/2,b-26,940);
    });
    objeto(cara,new T.MeshBasicMaterial({ map, transparent:true, depthWrite:false }),x,y,z).scale.set(w,w/5,1);
  }
  mundo.background = new T.Color(0x060918);
  mundo.add(new T.HemisphereLight(0xffefe6,0xabbaff,1.65));
  const sol = new T.DirectionalLight(0xffe1c1,1.8);
  sol.position.set(-4,7,4);
  mundo.add(sol);
  function lampara(x,y,z,color,intensidad,radio) {
    const l = new T.PointLight(color,intensidad,radio,1.65);
    l.position.set(x,y,z);
    mundo.add(l);
  }
  lampara(0,4,-2,0xff9948,28,10);
  lampara(-6.4,6,-3.6,0xffab62,18,7);
  lampara(1.8,2,1,0x5c89ff,11,8);
  const cielo = new T.TextureLoader().load(tierra, () => { if (!fuera) invalidar(); });
  cielo.colorSpace = T.SRGBColorSpace;
  const vista = objeto(cara, new T.MeshBasicMaterial({ map:cielo }),-4.2,3.55,-13);
  vista.scale.set(36,17.3,1);
  caja(mate(0xffffff,.18,.4,dibujo(1024,1024,suelo)),0,-.12,0,19,.24,23);
  caja(negro,0,8.54,0,19,.2,23);
  caja(pared,0,.27,-9.9,19,.54,.4);
  caja(ambar,0,.55,-9.66,19,.035,.05);
  for (const x of [-8.6,-4.15,4.15,8.6]) {
    caja(negro,x,4.3,-10,.24,8.6,.42);
    caja(cobre,x+.1,4.3,-9.76,.05,8.6,.05);
  }
  for (const z of [-9.45,-6.7,-1.35,4.15,8.2]) {
    caja(pared,0,8.18,z,14,.36,.45);
    caja(ambar,0,7.97,z,13.2,.042,.12);
    for (const lado of [-1,1]) {
      caja(pared,lado*8.83,3,z,.46,6,.48);
      caja(cobre,lado*7.78,7,z,.41,3.3,.46,0,0,lado*.77);
      caja(blanco,lado*7.58,6.87,z,.05,3.14,.22,0,0,lado*.77);
      caja(ambar,lado*8.56,3,z,.045,5.55,.23);
      halo(lado*8.5,4,z+.2,2,7);
    }
  }
  for (const s of [-1,1]) {
    caja(nogal,s*9.28,4,0,.18,9,22);
    for (let i=0;i<62;i++) caja(pared,s*9.11,4,10-i*.338,.13,8.1,.068);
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
  halo(0,.034,1.7,5,3.4,0x498fff,.46,true);
  caja(negro,0,5.48,-6.25,6.3,1.31,.22);
  for(const h of [4.84,6.12]) caja(cobre,0,h,-6.12,6.32,.045,.06);
  rotulo(0,5.42,-6.105,5.66,'SILICON BAILE','O   R   I   G   I   N   A   L   S');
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
    cilindro(pared,x,1.59,-2,.436,.115,.436);
    cilindro(negro,x,1.658,-2,.38,.04,.38);
    for(const r of [.12,.35,.407]) aro(r===.35?azul:cobre,x,1.68,-2,r,.009);
    for (let i=0;i<6;i++) caja(i%3?azul:ambar,x-.35+i*.14,1.556,-1.49,.099,.03,.064);
  }
  for(let i=0;i<7;i++) {
    const x=(i-3)*.124;
    caja(pared,x,1.55,-1.81,.026,.02,.58);
    caja(i===3?ambar:crema,x,1.581,-1.83+Math.sin(i*4)*.18,.09,.045,.056);
    for(let j=0;j<3;j++) cilindro(j===1?cobre:negro,x,1.605,-2.16-j*.15,.042,.13,.042);
  }
  // Estudio de la segunda planta.
  const centro=-6.69;
  caja(nogal,centro,4.42,-4.64,3.39,.17,1.23);
  caja(ambar,centro,4.404,-4.015,3.39,.022,.024);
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
    caja(negro,x,5.58,-6.28,1.72,1.47,.09);
    for(const y of [4.86,6.3]) caja(s<0?ambar:azul,x,y,-6.225,1.72,.024,.026);
    rotulo(x,5.08,-6.217,1.38,s<0?'LYA':'ALFI',s<0?'A N F I T R I O N A':'T E C N O L O G Í A');
    // Teclas y potenciómetros físicos en cada puesto.
    caja(negro,x,4.53,-4.48,.72,.05,.42);
    for(let i=0;i<5;i++) {
      caja(i===0?ambar:azul,x-.23+i*.11,4.565,-4.34,.076,.02,.043);
      cilindro(cobre,x-.23+i*.11,4.58,-4.56,.035,.076,.035);
    }
  }
  // Lámparas de voz. Solo la de Lya responde a una llamada activa y audible.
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
  senal(centro-.876,5.78,-6,.218,0xff9255);
  senal(centro+.876,5.78,-6,.218,0x55aaff);
  senal(0,2.89,-3.23,.61,0x639cff);
  caja(negro,0,1.86,-3,3.26,.58,.08);
  rotulo(0,1.84,-2.95,2.82,'DJ ASTROTURISTA','C O N S O L A    A / B');
  // Las pantallas utilizan solo fotogramas locales elegidos por la persona.
  const pantallas = [[centro-.876,5.77,-6.2,1.685],[centro+.876,5.77,-6.2,1.685],[0,3.26,-3.76,3.86]]
    .map(([x,y,z,w])=>{
      const m=objeto(cara,new T.MeshBasicMaterial(),x,y,z);
      m.scale.set(w,w*9/16,1);
      m.visible=false;
      return m;
    });
  const barras = puntosDeAudio();
  function puntosDeAudio() {
    return Array.from({length:55},(_,i)=>{
      const m=objeto(geometria,i%4===0?blanco:azul,(i-27)*.062,1.124,-1.48);
      m.scale.set(.026,.08,.026);
      return m;
    });
  }
  for(const {geo,mat,lista} of lotes.values()) {
    const lote=new T.InstancedMesh(geo,mat,lista.length);
    lista.forEach((m,i)=>lote.setMatrixAt(i,m));
    mundo.add(lote);
  }
  let paneo=0,altura=0, arrastre;
  const mover = e => {
    if (!arrastre || arrastre.id!==e.pointerId) return;
    paneo=T.MathUtils.clamp(arrastre.x-(e.clientX-arrastre.u)/ancho*2.1,-1.05,1.05);
    altura=T.MathUtils.clamp(arrastre.y+(e.clientY-arrastre.v)/alto*1.5,-.55,.55);
    invalidar();
  };
  canvas.onpointerdown=e=>{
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
    render.setPixelRatio(Math.min(1.65,window.devicePixelRatio,Math.sqrt(1800000/(ancho*alto))));
    render.setSize(ancho,alto,false);
    invalidar();
  }
  function invalidar() {
    if (!fuera && !fotograma && !document.hidden) fotograma=requestAnimationFrame(pintar);
  }
  function pintar(ahora) {
    fotograma=null;
    if (fuera || document.hidden) return;
    const { lugar, quieto, habla }=opciones.current;
    if (!quieto && ahora-ultimo<32) { invalidar(); return; }
    const dt=Math.min(.067,(ahora-ultimo)/1000);
    ultimo=ahora;
    if (!quieto) segundos+=dt;
    if (estacion!==lugar) {
      const [pos,fijar]=paradas[lugar];
      destino.fromArray(pos);
      objetivo.fromArray(fijar);
      if(!estacion) { punto.copy(destino); rumbo.copy(objetivo); }
      paneo=altura=0;
      estacion=lugar;
    }
    const avance=quieto?1:1-Math.exp(-dt*4.6);
    punto.lerp(destino,avance);
    rumbo.lerp(objetivo,avance);
    camara.position.copy(punto);
    camara.position.x+=.048*Math.sin(segundos*.43);
    foco.copy(rumbo);
    foco.x+=paneo*camara.position.distanceTo(rumbo);
    foco.y+=altura*camara.position.distanceTo(rumbo);
    camara.lookAt(foco);
    barras.forEach((b,i)=>{ b.scale.y=.035+Math.abs(Math.cos(i*.43+segundos*1.8)*Math.sin(i*.103+segundos*.6))*.244; });
    senales.forEach(({aura,lineas,esfera},i)=>{
      const pulso=i===0 && habla ? .12*Math.sin(segundos*15)+.14 : 0;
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
  return {
    invalidar,
    monitores(fotos) {
      pantallas.forEach((m,i)=>{
        m.material.map?.dispose();
        m.material.map=null;
        if (fotos?.[i]) {
          m.material.map=new T.CanvasTexture(fotos[i]);
          m.material.map.colorSpace=T.SRGBColorSpace;
        }
        m.material.needsUpdate=true;
        m.visible=Boolean(m.material.map);
        const {esfera,aura,lineas}=senales[i];
        for (const n of [esfera,aura,...lineas]) n.visible=!m.visible;
      });
      invalidar();
    },
    centrar() {paneo=altura=0; invalidar();},
    eliminar() {
      fuera=true;
      observer.disconnect();
      document.removeEventListener('visibilitychange',invalidar);
      canvas.removeEventListener('webglcontextlost',perder);
      canvas.onpointerdown=canvas.onpointermove=canvas.onlostpointercapture=null;
      cancelAnimationFrame(fotograma);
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
