import * as T from 'three';

// Recorte geométrico del traje frontal. Los brazos tienen volumen y se articulan
// entre el hombro y los mandos, en las coordenadas de la mesa del salón.
export function trajeDj(){
  const borde=[[0,0],[627,0],[627,221],[450,221],[437,340],[415,455],[455,635],
    [627,785],[627,1254],[0,1254],[0,780],[188,630],[223,451],[198,333],[188,228],[0,228]];
  const forma=new T.Shape(borde.map(([x,y])=>new T.Vector2(x/627-.5,.5-y/1254)));
  const geometria=new T.ShapeGeometry(forma);
  const {position,uv}=geometria.attributes;
  for(let i=0;i<uv.count;i++)uv.setXY(i,position.getX(i)+.5,position.getY(i)+.5);
  return geometria;
}

export function manosDj(mundo,torso){
  const grupo=new T.Group();
  mundo.add(grupo);
  const tela=new T.MeshStandardMaterial({color:0x212638,roughness:.63});
  const cobre=new T.MeshStandardMaterial({color:0xa66537,metalness:.55});
  const led=new T.MeshBasicMaterial({color:0x88dfff});
  const guante=new T.MeshStandardMaterial({color:0x111625});
  const cilindro=new T.CylinderGeometry(.86,1,1,16);
  const esfera=new T.SphereGeometry(1,16,12);
  const vertical=new T.Vector3(0,1,0);
  function pieza(geo,mat){
    const m=new T.Mesh(geo,mat);
    grupo.add(m);
    return m;
  }
  function tramo(m,a,b,r){
    m.position.lerpVectors(a,b,.5);
    m.scale.set(r,a.distanceTo(b),r);
    m.quaternion.setFromUnitVectors(vertical,direccion.subVectors(b,a).normalize());
  }
  const direccion=new T.Vector3();
  const brazos=[-1,1].map(s=>{
    const hombro=new T.Vector3(),codo=new T.Vector3(),mano=new T.Vector3(),anillo=new T.Vector3();
    const manga=pieza(cilindro,tela),punio=pieza(cilindro,guante),banda=pieza(cilindro,cobre);
    const juntas=[tela,tela,guante].map(m=>pieza(esfera,m));
    const dedos=Array.from({length:4},()=>pieza(esfera,guante));
    const auricular=pieza(esfera,guante),aro=pieza(esfera,led);
    return (t,ritmo,activo,elevacion,gestos)=>{
      const x=torso.position.x,y=torso.position.y-1.29;
      const plato=(1+s*Math.sin(t*.84))*.5;
      hombro.set(x+s*.292,2.035+y,-2.86);
      mano.set(s*(.16+.56*plato),1.695+.075*plato+.018*ritmo+elevacion,-2.23+.16*Math.sin(t*1.42+s));
      const levantar=activo&&s===-1?Math.max(0,Math.sin(t*.68))**10*(1-(gestos?.cross??0)):0;
      mano.lerp(anillo.set(x-.17,2.33+y,-2.77),levantar);
      if(gestos && s===1)mano.lerp(anillo.set(.21*Math.cos(t*1.2),1.65+elevacion,-1.98),gestos.cross);
      if(gestos && s===-1)mano.lerp(anillo.set(x-.58,2.79+y,-2.72),gestos.drop);
      codo.lerpVectors(hombro,mano,.5);
      const flexion=Math.sqrt(Math.max(.001,.44**2-hombro.distanceToSquared(mano)/4));
      direccion.subVectors(mano,hombro).normalize();
      anillo.set(s*.47,-1,-.13);
      anillo.addScaledVector(direccion,-anillo.dot(direccion)).normalize();
      codo.addScaledVector(anillo,flexion);
      tramo(manga,hombro,codo,.108);
      tramo(punio,codo,mano,.091);
      tramo(banda,anillo.lerpVectors(codo,mano,.74),direccionTemporal.lerpVectors(codo,mano,.835),.094);
      juntas[0].position.copy(hombro);juntas[0].scale.set(.119,.124,.134);
      juntas[1].position.copy(codo);juntas[1].scale.setScalar(.102);
      juntas[2].position.copy(mano);juntas[2].scale.set(.08,.054,.093);
      dedos.forEach((m,j)=>{
        m.position.copy(mano);m.position.x+=(j-1.5)*.032;
        m.position.z+=.085-.055*levantar;m.position.y+=-.025+.08*levantar;
        m.scale.set(.019,.022,.065);m.rotation.x=.4-levantar*1.9;
      });
      auricular.position.set(x+s*.137,2.37+y,-2.837);auricular.scale.set(.046,.084,.068);
      aro.position.copy(auricular.position);aro.position.z+=.061;aro.scale.set(.021,.05,.009);
    };
  });
  const direccionTemporal=new T.Vector3();
  return (t,ritmo,activo,elevacion=0,gestos)=>{
    grupo.visible=torso.visible;
    if(grupo.visible)brazos.forEach(mover=>mover(t,ritmo,activo,elevacion,gestos));
  };
}
