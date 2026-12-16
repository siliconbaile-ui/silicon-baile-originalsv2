import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// Traje de visitante. Eje Y vertical, visor hacia -Z y planta de los pies en Y=0.
// Un material por traje y una geometría por articulación, sin descargas de modelos.
export function crearTraje(capsula='recepcion') {
  const grupo = new T.Group();
  const marfil=0xffedda, grafito=0x151e32, cobre=0xe78a4a, metal=0x566472;
  const luz=capsula==='cowork'?0x43daff:0xff6a39;
  const piel=new T.MeshStandardMaterial({vertexColors:true,metalness:.33,roughness:.41});
  const cascos=new T.MeshStandardMaterial({color:0x152339,metalness:.68,roughness:.2});
  const led=new T.MeshBasicMaterial({color:luz});
  const esfera=new T.SphereGeometry(1,24,14);
  const cilindro=new T.CylinderGeometry(1,1,1,24);
  const cubo=new T.BoxGeometry();
  const anillo=new T.TorusGeometry(1,.085,6,38);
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
  pieza(esfera,grafito,0,.04,0,.192,.17,.135);
  pieza(cilindro,grafito,0,.214,0,.187,.24,.133);
  pieza(cilindro,cobre,0,.114,0,.202,.04,.139);
  pieza(esfera,marfil,0,.389,0,.258,.278,.16);
  pieza(esfera,grafito,0,.542,0,.269,.109,.159);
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
  const tronco=unir(grupo);
  detalle(tronco,cubo,led,0,.308,.268,.157,.015,.01);
  detalle(tronco,cubo,led,0,.38,-.184,.128,.033,.012);
  pieza(esfera,marfil,0,0,0,.204,.191,.198);
  pieza(cilindro,grafito,0,-.023,0,.207,.058,.201);
  pieza(cilindro,cobre,0,-.023,0,.21,.022,.204);
  for(const s of [-1,1]){
    pieza(cilindro,grafito,s*.204,-.02,0,.085,.046,.084,0,0,Math.PI/2);
    pieza(cilindro,cobre,s*.229,-.02,0,.068,.016,.068,0,0,Math.PI/2);
    pieza(cilindro,marfil,s*.241,-.02,0,.047,.016,.047,0,0,Math.PI/2);
  }
  const casco=unir(tronco,0,.827,-.014);
  detalle(casco,esfera,cascos,0,-.013,-.088,.195,.146,.164);
  for(const s of [-1,1]) detalle(casco,esfera,led,s*.249,-.02,0,.007,.017,.017);
  const largo=.413;
  const miembros=[-1,1].map(s=>{
    pieza(esfera,grafito,0,-.197,0,.108,.274,.11);
    pieza(esfera,marfil,s*.024,-.172,0,.101,.176,.108);
    pieza(cilindro,cobre,0,-.264,0,.109,.029,.112);
    const muslo=unir(grupo,s*.109,0,0);
    pieza(esfera,grafito,0,0,0,.092,.099,.102);
    pieza(esfera,metal,0,0,-.072,.08,.08,.069);
    pieza(esfera,marfil,0,-.219,.012,.091,.193,.099);
    pieza(cilindro,cobre,0,-.318,0,.088,.03,.093);
    pieza(cilindro,grafito,0,-.368,0,.08,.079,.087);
    const tibia=unir(muslo,0,-largo);
    pieza(esfera,grafito,0,0,-.04,.094,.08,.172);
    pieza(esfera,metal,0,-.056,-.046,.097,.037,.177);
    pieza(esfera,marfil,0,.018,-.093,.091,.071,.111);
    pieza(cubo,cobre,0,-.022,.116,.134,.023,.017);
    const bota=unir(tibia,0,-largo);
    pieza(esfera,grafito,0,-.154,0,.083,.211,.091);
    pieza(esfera,marfil,0,-.052,0,.104,.129,.112);
    pieza(cilindro,luz,0,-.123,0,.093,.046,.099);
    const brazo=unir(tronco,s*.252,.502,0);
    pieza(esfera,grafito,0,0,0,.074,.081,.082);
    pieza(esfera,marfil,0,-.143,0,.074,.139,.084);
    pieza(cilindro,cobre,0,-.233,0,.069,.034,.078);
    pieza(esfera,grafito,0,-.321,-.019,.062,.103,.073);
    pieza(esfera,metal,-s*.052,-.309,-.06,.031,.068,.04,.5);
    const antebrazo=unir(brazo,0,-.295);
    return {s,muslo,tibia,bota,brazo,antebrazo};
  });
  anillo.dispose();
  cilindro.dispose();
  // La bota en apoyo recorre la misma distancia que avanza la pelvis. Las dos
  // barras de igual longitud se cierran por el ángulo de la rodilla.
  function posar({tiempo=0,paso=0,marcha=0,flotando=0,ascenso=0,apoyo,danza=0,reloj=0,ritmo=0}={}) {
    const vuelo=Math.max(flotando,ascenso);
    const caminar=marcha*(1-vuelo);
    // En el tramo inclinado cada bota se apoya a una cota diferente. Ajustar
    // la pelvis antes de resolver las rodillas mantiene el apoyo más bajo.
    // Mismo reloj que el DJ. Rodillas a contratiempo y una bota en apoyo.
    const baile=danza*(1-vuelo)*(1-marcha);
    const lado=Math.sin(reloj*3.1), pulso=Math.cos(reloj*6.2);
    let h=.848-.019*Math.cos(2*paso)*caminar-baile*(.046+.034*pulso+.021*ritmo);
    for(const m of miembros) {
      const ciclo=(paso/(2*Math.PI)+(m.s>0?.5:0))%1;
      const punta=baile*Math.max(0,lado*m.s)**2;
      const z=(ciclo<.5?1.2*ciclo-.30:.30*Math.cos(2*Math.PI*(ciclo-.5)))*caminar+vuelo*(.22+m.s*.065)-.14*punta;
      const alza=(ciclo<.5?0:Math.sin(2*Math.PI*(ciclo-.5))*.137*caminar)+.084*punta;
      m.ciclo=ciclo;
      m.z=z;
      m.pie=.093+alza+vuelo*(.152+m.s*.067)+(apoyo?.(m.s*.109,z)??0)*(1-vuelo);
      h=Math.min(h,m.pie+Math.sqrt((2*largo)**2-z*z));
    }
    tronco.position.y=h+.004*Math.sin(2.1*tiempo);
    tronco.rotation.set(-.05*caminar-.24*ascenso-baile*(.09+.04*pulso),.093*Math.cos(paso)*caminar+.26*baile*Math.cos(reloj*3.1),-.028*Math.sin(paso)*caminar+.15*baile*lado);
    casco.rotation.x=-.107*baile*pulso;
    casco.rotation.y=.066*Math.sin(.94*tiempo)-tronco.rotation.y*.74;
    for (const {s,muslo,tibia,bota,brazo,antebrazo,ciclo,z,pie} of miembros) {
      const dy=h-pie;
      const mitad=Math.acos(Math.min(1,Math.hypot(z,dy)/(2*largo)));
      muslo.position.y=h;
      muslo.rotation.x=mitad-Math.atan2(z,dy);
      tibia.rotation.x=-2*mitad;
      bota.rotation.x=-muslo.rotation.x-tibia.rotation.x-vuelo*.49;
      brazo.rotation.z=s*(.104+.02*Math.sin(tiempo)+vuelo*(1.03+.094*Math.cos(tiempo*1.4)));
      brazo.rotation.x=-.112-.47*Math.cos(ciclo*2*Math.PI)*caminar+.25*flotando-.44*ascenso;
      const arriba=baile*(.5+.5*s*lado);
      brazo.rotation.z+=s*(.29*baile+.88*arriba);
      brazo.rotation.x+=.54*baile+.46*arriba;
      antebrazo.rotation.x=.235+.27*caminar+vuelo*.13+baile*(.86+.22*pulso)+.28*arriba;
    }
  }
  posar();
  return {grupo,posar};
}
