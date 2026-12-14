import * as T from 'three';

// Intérpretes 3D originales en el estudio. La referencia privada sustituye la figura
// completa en el monitor. El indicador vocal solo sigue el audio de la sesión activa.
export function anfitrion(escena,x,lya,mesa=false) {
  const cuerpo=new T.Group(), cara=new T.Group();
  cuerpo.position.set(x,4.24,-5.55);
  if(mesa) cuerpo.position.set(x,1.235,-2.91);
  escena.add(cuerpo);
  const esfera=new T.SphereGeometry(1,22,15), cache=new Map();
  const cobre=0xd29358, tinta=0x121827, traje=lya?0xe1daca:0x23354e;
  const piel=lya?0xe3a17a:0xbf805d, pelo=0x42231d;
  function malla(padre,geo,color,a,b,c,emite=false) {
    if(!cache.has(color)) cache.set(color,emite?new T.MeshBasicMaterial({color}):
      new T.MeshStandardMaterial({color,metalness:color===cobre?.65:.12,roughness:.53}));
    const o=new T.Mesh(geo,cache.get(color));
    o.position.set(a,b,c);
    padre.add(o);
    return o;
  }
  function forma(padre,color,a,b,c,w,h,d,r=0) {
    const o=malla(padre,esfera,color,a,b,c);
    o.scale.set(w,h,d);
    o.rotation.z=r;
    return o;
  }
  const pecho=new T.Group();
  cuerpo.add(pecho);
  forma(pecho,traje,0,.44,0,.33,.474,.218);
  forma(pecho,traje,0,.675,0,.402,.19,.202);
  forma(pecho,piel,0,.863,0,.125,.153,.115);
  for(const [y,c] of [[.797,cobre],[.833,tinta],[.868,cobre]]){
    malla(pecho,new T.TorusGeometry(.175,.023,8,36),c,0,y,0).rotation.x=Math.PI/2;
  }
  cara.position.y=.9;
  pecho.add(cara);
  forma(cara,piel,0,.232,0,.222,.286,.209);
  forma(cara,piel,0,.143,.033,.192,.184,.174);
  forma(cara,piel,0,.168,.207,.036,.036,.028);
  const boca=forma(cara,lya?0x8c3e38:0x6b3426,0,.09,.198,.065,.01,.012);
  if(lya) {
    forma(cara,pelo,0,.289,-.087,.27,.308,.211);
    forma(cara,pelo,-.082,.457,.091,.207,.084,.163,.45);
    forma(cara,pelo,.132,.427,.071,.138,.096,.138,-.61);
  }
  const ojos=[], brazos=[];
  if(mesa) {
    const banda=malla(cara,new T.TorusGeometry(.265,.024,8,32,Math.PI),tinta,0,.24,0);
    banda.scale.y=1.15;
    forma(cara,cobre,0,.238,.21,.06,.009,.013);
    for(const s of [-1,1]){
      forma(cara,tinta,s*.101,.23,.204,.096,.063,.033);
      forma(cara,0x55829b,s*.108,.254,.234,.059,.006,.005,-.09);
      forma(cara,tinta,s*.245,.21,0,.062,.114,.098);
      forma(cara,cobre,s*.282,.21,0,.034,.08,.077);
      forma(cara,0x508de2,s*.305,.21,0,.023,.053,.053);
      forma(cuerpo,tinta,s*.18,-.445,0,.146,.55,.16,-s*.12);
      forma(cuerpo,tinta,s*.235,-.87,.051,.155,.09,.241);
    }
  }
  for(const s of [-1,1]){
    forma(cara,piel,s*.209,.204,0,.037,.066,.039);
    if(lya){
      forma(cara,pelo,s*.209,.242,-.008,.073,.219,.124,s*.09);
      forma(cara,pelo,s*.226,.081,-.044,.095,.102,.137,-s*.34);
      forma(cara,cobre,s*.217,.153,.094,.019,.019,.018);
    }
    const ojo=forma(cara,0x231820,s*.092,.237,.19,.022,.029,.013);
    ojos.push(ojo);
    forma(cara,pelo,s*.093,.291,.183,.058,.01,.015,s*.07);
    forma(cara,0x683125,s*.046,.097,.195,.026,.008,.01,s*.36);
    forma(cara,0xfff1d7,s*.092-.005,.246,.202,.005,.006,.005);
    forma(pecho,tinta,s*.332,.557,0,.121,.269,.139,s*.21);
    forma(pecho,traje,s*.323,.653,.002,.128,.164,.154,s*.24);
    forma(pecho,cobre,s*.339,.629,.007,.136,.027,.157,s*.24);
    const brazo=new T.Group();
    pecho.add(brazo);
    brazo.position.set(s*.367,.369,.012);
    brazos.push(brazo);
    forma(brazo,traje,0,0,.165,.099,.111,.269);
    forma(brazo,cobre,0,0,.353,.102,.106,.035);
    forma(brazo,tinta,0,-.014,.453,.105,.089,.123);
    for(let j=-1;j<3;j++) forma(brazo,tinta,j*.037-.018,-.036,.544,.019,.03,.072);
    forma(pecho,cobre,s*.224,.584,.145,.014,.216,.018,-s*.33);
  }
  if(!lya) for(let j=0;j<4;j++) {
    const puntos=Array.from({length:32},(_,i)=>{
      const p=(i-15.5)/15.5;
      return new T.Vector3(.235*p,.48+.036*j+.044*Math.sin(p*4+j*.13),.226-.056*p*p);
    });
    malla(pecho,new T.TubeGeometry(new T.CatmullRomCurve3(puntos),32,.007,5),j===3?0x73eaff:0x348aff,0,0,0,true);
  }
  return {
    cuerpo,
    posar(t,nivel,escucha=false) {
      const fase=t+(lya?0:2.6);
      pecho.position.y=.009*Math.sin(fase*1.57);
      cara.rotation.y=Math.sin(fase*.757)*.1+(lya?1:-1)*(escucha?.39:.09);
      cara.rotation.x=.037*Math.sin(fase*1.7)+nivel*.054;
      if(mesa){
        cara.rotation.x=.23+.1*Math.sin(3.2*t);
        cara.rotation.y=.3*Math.cos(1.02*t);
        pecho.rotation.z=.045*Math.sin(1.6*t);
        brazos[0].rotation.y=-.57+.28*Math.sin(t);
        brazos[1].rotation.y=.27+.43*Math.cos(.74*t);
        brazos[0].rotation.x=-.15-.08*Math.sin(3.2*t);
        brazos[1].rotation.x=-.17-.09*Math.sin(1.6*t);
      } else {
        const gesto=Math.max(0,Math.sin(fase*.86))**4;
        brazos[lya?1:0].rotation.x=-.58*gesto-.15*nivel;
        brazos[lya?1:0].rotation.y=(lya?-1:1)*.26*gesto;
      }
      boca.scale.y=.01+.043*nivel;
      for(const ojo of ojos) ojo.scale.y=Math.sin(fase*1.5)>.996?.003:.029;
    },
  };
}
