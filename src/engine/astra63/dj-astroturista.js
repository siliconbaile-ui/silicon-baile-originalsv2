import { Group, Matrix4, Quaternion, Vector3, MathUtils } from 'three';
import { alturaFader, fondoFader, recorridoFader } from './mesa-dj.js';
import { cargarModelo, liberarModelo } from './modelo-blender.js';

const up=new Vector3(0,1,0);
const dedos=['Thumb','Index','Middle','Ring','Pinky'];
const clamp=MathUtils.clamp;

// Alinea un hueso en espacio mundo conservando la orientación de reposo
// exportada por Blender. Los ejes locales dependen del roll de cada hueso.
function orientar(hueso,mundo,auxiliar) {
  hueso.parent.getWorldQuaternion(auxiliar);
  hueso.quaternion.copy(auxiliar.invert()).multiply(mundo);
}

function marcoPalma(lateral,largo) {
  const dedos=largo.clone().normalize();
  const ancho=lateral.clone().addScaledVector(dedos,-lateral.dot(dedos)).normalize();
  return new Matrix4().makeBasis(ancho,dedos,new Vector3().crossVectors(ancho,dedos));
}

function brazoArticulado(scene,lado,signo) {
  const buscar=nombre=>{
    const h=scene.getObjectByName(lado+nombre);
    if(!h?.isBone)throw new Error('Falta el hueso '+lado+nombre);
    return h;
  };
  const superior=buscar('Arm'),inferior=buscar('ForeArm'),mano=buscar('Hand');
  const reposoSup=superior.quaternion.clone(),reposoInf=inferior.quaternion.clone();
  const punto=new Vector3(),direccion=new Vector3(),destino=new Vector3();
  const hombro=new Vector3(),muneca=new Vector3(),codo=new Vector3(),polo=new Vector3();
  const objetivo=new Vector3(),contacto=new Vector3();
  const padre=new Quaternion(),giro=new Quaternion(),rotacion=new Quaternion();
  const longitudSup=superior.getWorldPosition(hombro).distanceTo(inferior.getWorldPosition(codo));
  const longitudInf=codo.distanceTo(mano.getWorldPosition(muneca));
  const indice=buscar('Index1'),distal=buscar('Index2'),medio=buscar('Middle1'),menique=buscar('Pinky1');
  const enMano=h=>mano.worldToLocal(h.getWorldPosition(new Vector3()));
  const largo=enMano(medio);
  const lateral=enMano(menique).sub(enMano(indice));
  const marcoBase=marcoPalma(lateral,largo);
  const dedosHacia=new Vector3(0,-.27,1).normalize();
  const palma=new Quaternion().setFromRotationMatrix(marcoPalma(new Vector3(signo,0,0),dedosHacia)
    .multiply(marcoBase.invert()));
  const punta=distal.worldToLocal(distal.getWorldPosition(punto).sub(indice.getWorldPosition(direccion))
    .multiplyScalar(.85).add(distal.getWorldPosition(destino))).clone();
  // La flexión se expresa alrededor del ancho de la palma para ambas manos.
  const eje=lateral.normalize().multiplyScalar(signo);
  const falanges=dedos.flatMap((nombre,k)=>[1,2].map(n=>{
    const h=buscar(nombre+n);
    const ejeLocal=eje.clone().applyQuaternion(mano.getWorldQuaternion(giro))
      .applyQuaternion(h.getWorldQuaternion(padre).invert()).normalize();
    return {h,base:h.quaternion.clone(),eje:ejeLocal,factor:k===0?-.3:k===1?.25:(.65+k*.12)*n*.6};
  }));
  function apuntar(hijo,extremo,meta,base){
    hijo.quaternion.copy(base);
    hijo.getWorldPosition(punto);
    direccion.subVectors(extremo.getWorldPosition(destino),punto).normalize();
    destino.subVectors(meta,punto).normalize();
    giro.setFromUnitVectors(direccion,destino);
    hijo.getWorldQuaternion(rotacion).premultiply(giro);
    orientar(hijo,rotacion,padre);
  }
  let situado=false;
  function alcanzar(meta,cierre,dt,reducido){
    if(!situado || reducido)objetivo.copy(meta);
    else objetivo.lerp(meta,1-Math.exp(-dt*17));
    situado=true;
    for(const f of falanges)f.h.quaternion.copy(f.base).multiply(giro.setFromAxisAngle(f.eje,cierre*f.factor));
    orientar(mano,palma,padre);
    mano.getWorldPosition(muneca);
    contacto.copy(punta);
    distal.localToWorld(contacto).sub(muneca);
    muneca.copy(objetivo).sub(contacto);
    superior.getWorldPosition(hombro);
    direccion.subVectors(muneca,hombro);
    const distancia=clamp(direccion.length(),Math.abs(longitudSup-longitudInf)+.001,longitudSup+longitudInf-.001);
    direccion.normalize();
    muneca.copy(hombro).addScaledVector(direccion,distancia);
    polo.set(signo*.68,-1,-.38).addScaledVector(direccion,-polo.dot(direccion)).normalize();
    const proyeccion=(longitudSup**2-longitudInf**2+distancia**2)/(2*distancia);
    codo.copy(hombro).addScaledVector(direccion,proyeccion)
      .addScaledVector(polo,Math.sqrt(Math.max(0,longitudSup**2-proyeccion**2)));
    apuntar(superior,inferior,codo,reposoSup);
    apuntar(inferior,mano,muneca,reposoInf);
    orientar(mano,palma,padre);
  }
  return alcanzar;
}

export function prepararDj({scene}) {
  const soporte=new Group();
  soporte.name='EscenarioDJ';
  soporte.add(scene);
  soporte.position.set(0,.29,-2.58);
  soporte.updateMatrixWorld(true);
  try {
    const cabeza=scene.getObjectByName('Head'),pecho=scene.getObjectByName('Chest');
    if(!cabeza?.isBone || !pecho?.isBone)throw new Error('Personaje incompleto');
    const manos=[brazoArticulado(scene,'Right',-1),brazoArticulado(scene,'Left',1)];
    const cabezaBase=cabeza.quaternion.clone(),pechoBase=pecho.quaternion.clone();
    const punto=new Vector3(),rot=new Quaternion();
    const inclinacion=new Vector3(1,0,0), auricular=new Vector3(.145,.19,-.005);
    function posar(gesto,fader,tiempo,pulso,elevacion,dt,quieto) {
      const reposo=gesto==='espera', escucha=gesto==='escucha';
      const fase=quieto?0:tiempo;
      const empuje=quieto || escucha || reposo?0:pulso;
      soporte.position.y=.29+elevacion+.022*empuje;
      soporte.rotation.z=Math.sin(fase*.88)*(.013+elevacion*.23);
      soporte.position.x=.035*Math.sin(fase*1.17)*empuje;
      cabeza.quaternion.copy(cabezaBase).multiply(rot.setFromAxisAngle(up,
        (gesto==='plato-b'?.16:gesto==='plato-a'?-.16:0)+.13*Math.sin(fase*.68)));
      pecho.quaternion.copy(pechoBase).multiply(rot.setFromAxisAngle(inclinacion,.055+.065*empuje));
      const usaFader=gesto==='manual'||gesto==='fundido';
      for(let i=0;i<2;i++){
        const signo=i===0?-1:1;
        const tomaFader=usaFader && i===0;
        const activo=gesto===(i===0?'plato-a':'plato-b');
        const trazo=activo && !quieto?.09:0;
        if(tomaFader)punto.set((2*fader-1)*recorridoFader,alturaFader,fondoFader);
        else if(escucha && i===1){
          cabeza.getWorldPosition(punto);
          punto.add(auricular);
        }else{
          punto.set(signo*(.78+trazo*Math.sin(fase*2.2)),1.69+(reposo?.065:0),
            -2.18+trazo*Math.cos(fase*2.2));
        }
        manos[i](punto,tomaFader?.48:escucha?.32:.12,dt,quieto);
      }
    }
    return {scene:soporte,posar,eliminar:()=>liberarModelo(soporte)};
  } catch(e) {
    liberarModelo(soporte);
    throw e;
  }
}
export async function cargarDj(url,signal){
  const gltf=await cargarModelo(url,signal);
  return prepararDj(gltf);
}
