import { curve } from '../../../../engine/astra63/salsa.ts';
import { KinematicRigController } from '../../../../engine/astra63/KinematicRigController.ts';
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Traje de visitante. Eje Y vertical, visor hacia -Z y planta de los pies en Y=0.
// Un material por traje y una geometría por articulación, sin descargas de modelos.
export function crearTraje(capsula='recepcion') {
  const grupo = new T.Group();
  const rig=new KinematicRigController();
  const marfil=0xe8e5de, grafito=0x21293a, cobre=0xb58053, metal=0x667283;
  const luz=capsula==='cowork'?0x43daff:0xff6a39;
  const piel=new T.MeshStandardMaterial({vertexColors:true,metalness:.19,roughness:.55});
  // Curved visor with champagne edge, strip lights and the orbital horizon.
  const cascos=new T.ShaderMaterial({
    vertexShader:`
      varying vec3 N,V;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        N=normalMatrix*normal; V=-eye.xyz;
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`
      varying vec3 N,V;
      void main(){
        vec3 n=normalize(N), v=normalize(V), ray=reflect(-v,n);
        float fres=pow(1.-max(dot(n,v),0.),2.);
        vec3 col=mix(vec3(.008,.007,.014),vec3(.17,.064,.017),pow(max(ray.y,0.),2.));
        float u=atan(ray.x,ray.z),h=ray.y+.18-.15*cos(u);
        col+=vec3(.37,.18,.065)*exp(-abs(h)*9.);
        col+=vec3(.56,.76,1.)*exp(-abs(h+.025)*135.);
        col+=vec3(1.,.78,.44)*smoothstep(.94,.998,cos(7.*u))*smoothstep(.42,.48,h)*(1.-smoothstep(.51,.95,h));
        col+=vec3(.95,.65,.36)*fres*.6;
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const led=new T.MeshBasicMaterial({color:luz});
  const esfera=new T.SphereGeometry(1,14,8);
  const pulida=new T.SphereGeometry(1,36,22);
  const cilindro=new T.CylinderGeometry(1,1,1,24);
  const cubo=new T.BoxGeometry();
  const anillo=new T.TorusGeometry(1,.065,6,28);
  const tono=new T.Color();
  const modelo=new T.Object3D();
  let partes=[];
  function pieza(geo,color,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    modelo.position.set(x,y,z);
    modelo.rotation.set(rx,ry,rz);
    modelo.scale.set(w,h,d);
    modelo.updateMatrix();
    const g=geo.clone().applyMatrix4(modelo.matrix);
    const rgb=new Float32Array(g.attributes.position.count*3);
    tono.set(color);
    for(let i=0;i<rgb.length;i+=3) tono.toArray(rgb,i);
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    partes.push(g);
  }
  function unir(padre,x=0,y=0,z=0){
    const m=new T.Mesh(mergeGeometries(partes),piel);
    for(const p of partes) p.dispose();
    partes=[];
    m.position.set(x,y,z);
    padre.add(m);
    return m;
  }
  function detalle(padre,geometria,material,x,y,z,w,h,d) {
    const m=new T.Mesh(geometria,material);
    m.position.set(x,y,z);
    m.scale.set(w,h,d);
    padre.add(m);
    return m;
  }
  pieza(esfera,marfil,0,.04,0,.204,.17,.149);
  for(let i=0;i<5;i++)pieza(cilindro,i===1?cobre:metal,0,.184+.018*i,0,.194,.012,.148);
  pieza(cilindro,grafito,0,.214,0,.187,.24,.133);
  pieza(cilindro,cobre,0,.114,0,.202,.04,.139);
  pieza(esfera,marfil,0,.389,0,.258,.278,.16);
  pieza(esfera,marfil,0,.542,0,.269,.109,.159);
  for(let i=0;i<3;i++)pieza(cilindro,i===1?cobre:grafito,0,.602+.021*i,0,.179,.018,.179);
  pieza(cilindro,metal,0,.64,0,.15,.102,.15);
  pieza(cilindro,cobre,0,.666,0,.157,.021,.157);
  pieza(cubo,grafito,0,.415,.168,.316,.426,.132);
  pieza(cubo,marfil,0,.428,.196,.288,.373,.116);
  pieza(cubo,grafito,0,.452,.256,.227,.208,.018);
  pieza(anillo,cobre,0,.452,.269,.069,.069,.082);
  pieza(anillo,marfil,0,.451,.276,.096,.025,.046,0,0,.54);
  pieza(cubo,metal,0,.308,.26,.202,.04,.014);
  pieza(cubo,grafito,0,.392,-.157,.22,.168,.045);
  pieza(cubo,cobre,0,.438,-.182,.165,.024,.014);
  for (const s of [-1,1]) {
    pieza(cilindro,metal,s*.167,.414,.172,.036,.298,.048);
    pieza(cilindro,cobre,s*.167,.507,.172,.038,.031,.05);
    pieza(esfera,grafito,s*.167,.258,.172,.036,.056,.049);
    pieza(cubo,cobre,s*.153,.384,-.112,.025,.33,.036,0,0,-s*.17);
    pieza(cubo,metal,s*.181,.12,-.006,.058,.094,.139);
  }
  for(const s of [-1,1]){
    // Safety hoses between belt and chest manifold.
    const spline=new T.CatmullRomCurve3([
      new T.Vector3(s*.177,.174,-.079),new T.Vector3(s*.234,.095,-.149),
      new T.Vector3(s*.182,.076,-.222),new T.Vector3(s*.115,.246,-.145)]);
    pieza(new T.TubeGeometry(spline,21,.022,10,false),metal,0,0,0,1,1,1);
    for(let j=0;j<2;j++){
      const altura=.249+j*.078;
      pieza(cilindro,cobre,s*.116,altura,-.141,.039,.043,.039,1.57);
      pieza(cilindro,j?luz:grafito,s*.116,altura,-.17,.027,.028,.027,1.57);
    }
    for(let j=0;j<4;j++)pieza(cubo,metal,s*.135,.32+j*.069,.253,.017,.031,.007);
    pieza(cubo,metal,s*.093,.389,-.182,.013,.112,.012);
  }
  const tronco=unir(grupo);
  detalle(tronco,cubo,led,0,.308,.268,.157,.015,.01);
  detalle(tronco,cubo,led,0,.38,-.184,.128,.033,.012);
  pieza(pulida,marfil,0,0,0,.204,.191,.198);
  pieza(cilindro,grafito,0,-.023,0,.207,.058,.201);
  pieza(cilindro,cobre,0,-.023,0,.21,.022,.204);
  for(const s of [-1,1]){
    pieza(cilindro,grafito,s*.204,-.02,0,.085,.046,.084,0,0,Math.PI/2);
    pieza(cilindro,cobre,s*.229,-.02,0,.068,.016,.068,0,0,Math.PI/2);
    pieza(cilindro,marfil,s*.241,-.02,0,.047,.016,.047,0,0,Math.PI/2);
  }
  pieza(esfera,grafito,0,-.006,-.082,.208,.17,.175);
  pieza(esfera,cobre,0,-.008,-.089,.203,.164,.177);
  const casco=unir(tronco,0,.827,-.014);
  detalle(casco,pulida,cascos,0,-.013,-.1,.199,.155,.176);
  for(const s of [-1,1]) detalle(casco,esfera,led,s*.249,-.02,0,.007,.017,.017);
  const largo=.413;
  const miembros=[-1,1].map(s=>{
    pieza(esfera,grafito,0,-.197,0,.108,.274,.11);
    pieza(esfera,marfil,s*.024,-.172,0,.101,.176,.108);
    pieza(cilindro,cobre,0,-.264,0,.109,.029,.112);
    for(let j=0;j<5;j++)pieza(cilindro,j===3?metal:marfil,0,-.303-j*.021,0,.101-j*.002,.018,.1);
    pieza(cubo,marfil,s*.093,-.192,-.02,.09,.129,.144);
    pieza(cubo,cobre,s*.14,-.146,-.02,.01,.019,.144);
    const muslo=unir(grupo,s*.109,0,0);
    pieza(esfera,grafito,0,0,0,.092,.099,.102);
    pieza(esfera,metal,0,0,-.072,.08,.08,.069);
    pieza(esfera,marfil,0,-.219,.012,.091,.193,.099);
    pieza(cilindro,cobre,0,-.318,0,.088,.03,.093);
    pieza(cilindro,grafito,0,-.368,0,.08,.079,.087);
    pieza(esfera,marfil,0,.003,-.114,.081,.091,.04);
    for(let j=0;j<4;j++)pieza(cilindro,j===2?cobre:marfil,0,-.098-j*.023,0,.093,.019,.096);
    const tibia=unir(muslo,0,-largo);
    pieza(esfera,grafito,0,0,-.04,.094,.08,.172);
    pieza(esfera,metal,0,-.056,-.046,.097,.037,.177);
    pieza(esfera,marfil,0,.018,-.093,.091,.071,.111);
    pieza(cubo,cobre,0,-.022,.116,.134,.023,.017);
    const bota=unir(tibia,0,-largo);
    pieza(esfera,grafito,0,-.154,0,.083,.211,.091);
    pieza(esfera,marfil,0,-.052,0,.104,.129,.112);
    pieza(cilindro,cobre,0,-.123,0,.101,.035,.102);
    pieza(cilindro,marfil,0,-.19,0,.089,.085,.092);
    for(let j=0;j<4;j++)pieza(cubo,j===0?luz:metal,s*.102,-.05+j*.014,0,.012,.009,.078);
    for(let j=0;j<3;j++)pieza(cilindro,metal,0,-.238-j*.018,0,.084,.013,.087);
    const brazo=unir(tronco,s*.252,.502,0);
    pieza(esfera,grafito,0,0,0,.074,.081,.082);
    pieza(esfera,marfil,0,-.143,0,.074,.139,.084);
    pieza(cilindro,cobre,0,-.233,0,.069,.034,.078);
    for(let j=0;j<4;j++)pieza(cilindro,marfil,0,-.141-j*.021,0,.076,.017,.081);
    pieza(esfera,grafito,0,-.305,-.019,.059,.068,.071);
    for(let j=0;j<4;j++)pieza(esfera,marfil,0,-.365+.007*Math.abs(j-2),.022-j*.031,.04,.052,.017);
    pieza(esfera,metal,-s*.052,-.309,-.06,.031,.068,.04,.5);
    const antebrazo=unir(brazo,0,-.295);
    return {s,muslo,tibia,bota,brazo,antebrazo};
  });
  anillo.dispose();
  cilindro.dispose();
  // La bota en apoyo recorre la misma distancia que avanza la pelvis. Las dos
  // barras de igual longitud se cierran por el ángulo de la rodilla.
  function posar({tiempo=0,paso=0,marcha=0,flotando=0,ascenso=0,apoyo,danza=0,reloj=0,ritmo=0,dt=-1,voz=false,compresion=0,deriva=0,rumbo=0}={}) {
    const vuelo=Math.max(flotando,ascenso);
    const caminar=marcha*(1-vuelo);
    // En el tramo inclinado cada bota se apoya a una cota diferente. Ajustar
    // la pelvis antes de resolver las rodillas mantiene el apoyo más bajo.
    // Mismo reloj que el DJ. Rodillas a contratiempo y una bota en apoyo.
    const baile=rig.pose(reloj,dt,danza>.5,vuelo,voz)*(1-marcha);
    const lateral=rig.side*(1-marcha), fondo=rig.depth*(1-marcha);
    const beat=reloj*6.2/(2*Math.PI);
    const vueltas=rig.spin+Math.PI*rig.weight;
    grupo.rotation.y=rumbo+vueltas;
    grupo.rotation.z=vuelo*deriva*.28;
    const lado=Math.sin(reloj*3.1), pulso=Math.cos(reloj*6.2);
    let h=.848-compresion-baile*.028*(curve(beat,7)+curve(beat,8))-.019*Math.cos(2*paso)*caminar-baile*(.053+.043*pulso+.031*ritmo);
    for(const m of miembros) {
      const ciclo=(paso/(2*Math.PI)+(m.s>0?.5:0))%1;
      const punta=baile*Math.max(0,lado*m.s)**2;
      const z=(ciclo<.5?1.2*ciclo-.30:.30*Math.cos(2*Math.PI*(ciclo-.5)))*caminar+vuelo*(.22+m.s*.065)-.14*punta;
      const alza=(ciclo<.5?0:Math.sin(2*Math.PI*(ciclo-.5))*.137*caminar)+.084*punta;
      m.ciclo=ciclo;
      m.dx=-lateral+m.s*(baile*.075+vuelo*.087);
      m.z=z-fondo;
      m.pie=.093+alza+vuelo*(.152+m.s*.067)+(apoyo?.(m.s*.109,z)??0)*(1-vuelo);
      h=Math.min(h,m.pie+Math.sqrt((2*largo)**2-m.z*m.z-m.dx*m.dx));
    }
    tronco.position.set(lateral,h+.004*Math.sin(1.382*tiempo),fondo);
    rig.rotate(tronco,-.05*caminar-.24*ascenso-baile*(.09+.04*pulso+.13*curve(beat,2)),.093*Math.cos(paso)*caminar+baile*(.21*Math.cos(reloj*3.1)+.27*curve(beat,0)),-.028*Math.sin(paso)*caminar-.17*baile*lado+Math.sin(vueltas)*.17+curve(beat,1)*.13*baile,dt);
    casco.rotation.x=rig.follow(0,-.121*baile*pulso+.046*ritmo,dt);
    casco.rotation.z=.123*baile*curve(beat,9);
    casco.rotation.y=rig.follow(1,.082*Math.sin(.94*tiempo)-tronco.rotation.y*.74,dt);
    for (const {s,muslo,tibia,bota,brazo,antebrazo,ciclo,z,pie,dx} of miembros) {
      const dy=h-pie;
      const reach=Math.hypot(dy,dx);
      const mitad=Math.acos(Math.min(1,Math.hypot(z,reach)/(2*largo)));
      const rodilla=2*mitad*(1-vuelo)+vuelo*(.38+.047*s*Math.cos(tiempo*.94));
      muslo.position.set(s*.109+lateral,h,fondo);
      muslo.rotation.set(rodilla/2-Math.atan2(z,reach)-vuelo*.39,0,Math.atan2(dx,dy),'ZXY');
      tibia.rotation.x=-rodilla;
      const giroPunta=.2*baile*Math.max(0,lado*s)**2;
      bota.rotation.set(-muslo.rotation.x+rodilla-vuelo*.35+giroPunta,0,-muslo.rotation.z,'XYZ');
      brazo.rotation.z=s*(.104+.02*Math.sin(tiempo)+vuelo*(1.03+.094*Math.cos(tiempo*1.4)));
      brazo.rotation.x=-.112-.47*Math.cos(ciclo*2*Math.PI)*caminar+.25*flotando-.44*ascenso;
      const izq=s<0;
      const arriba=baile*(.54+.33*s*lado+.25*curve(beat,izq?10:11));
      brazo.rotation.z=rig.follow(s+3,brazo.rotation.z+s*(.33*baile+1.19*arriba+.13*vuelo*Math.sin(tiempo+s)),dt);
      brazo.rotation.x=rig.follow(s+4,brazo.rotation.x+(.4+.59*curve(beat,izq?3:4))*baile+.48*arriba+.28*vuelo*Math.sin(tiempo*.85+s),dt);
      antebrazo.rotation.x=rig.follow(s+7,.235+.27*caminar+vuelo*.13+baile*(.74+.14*pulso+.53*curve(beat,izq?5:6))+.28*arriba,dt);
      antebrazo.rotation.y=rig.follow(s+8,s*.43*arriba,dt);
    }
  }
  posar();
  return {grupo,posar,control:{tronco,casco,miembros,rig}};
}
