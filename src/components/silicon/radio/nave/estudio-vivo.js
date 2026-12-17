import * as T from 'three';

// Tres medidores independientes. En el centro se representa el canal compartido
// cuando el audio del proveedor llega sin identificación de hablante.
export function montarEstudio({mundo, centro, caja, cilindro, halo, negro, cobre, pared}) {
  const matriz = new T.Object3D();
  const barras = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshBasicMaterial({toneMapped:false}),
    48,
  );
  barras.position.set(centro,4.612,-4.13);
  mundo.add(barras);
  const iluminado = [new T.Color(0xffbc79),new T.Color(0x83ccff),new T.Color(0xeae1ff)];
  const apagado = new T.Color(0x364858);
  const anterior = [-1,-1,-1];
  const giro = -.29;
  caja(negro,centro,4.55,-4.185,.93,.086,.234);
  caja(cobre,centro,4.61,-4.19,.91,.166,.061,giro);
  caja(pared,centro,4.61,-4.164,.895,.152,.058,giro);
  for(let i=0;i<3;i++){
    const x=[-.29,.29,0][i];
    for(let j=0;j<16;j++){
      matriz.position.set(x+(j-7.5)*.0158,0,0);
      matriz.rotation.x=giro;
      matriz.scale.set(.011,.058+.002*j,.006);
      matriz.updateMatrix();
      barras.setMatrixAt(i*16+j,matriz.matrix);
    }
  }
  const puestos = [-1,1].map((lado,i)=>{
    const x=centro+lado*.876;
    const luz=new T.MeshBasicMaterial({color:apagado,toneMapped:false});
    // Banda luminosa paralela a la rejilla del micrófono.
    cilindro(luz,x-lado*.042,4.892,-4.64,.072,.016,.072,0,0,-lado*.45);
    const reflejo=halo(x,4.514,-4.87,.92,.77,iluminado[i],0,true);
    const contraluz=halo(x,5.23,-5.72,1.75,2.05,iluminado[i],.15);
    return {luz,reflejo,contraluz};
  });
  const intensidad = [0,0];
  function actualizar(niveles,dt,quieto){
    for(let i=0;i<3;i++){
      const cuantos=Math.round(niveles[i]*16);
      if(cuantos!==anterior[i]){
        for(let j=0;j<16;j++)barras.setColorAt(i*16+j,j<cuantos?iluminado[i]:apagado);
        barras.instanceColor.needsUpdate=true;
        anterior[i]=cuantos;
      }
      if(i===2)continue;
      const puesto=puestos[i];
      const nivel=niveles[i];
      intensidad[i]=quieto?0:T.MathUtils.damp(intensidad[i],nivel,12,dt);
      puesto.luz.color.copy(apagado).lerp(iluminado[i],Math.sqrt(nivel));
      puesto.reflejo.material.opacity=nivel*.68;
      puesto.contraluz.material.opacity=.13+nivel*.26;
    }
  }
  function posar(retrato,i,camara,segundos,altura,quieto){
    const propio=intensidad[i];
    const escucha=intensidad[1-i];
    const lado=i===0?1:-1;
    const fase=segundos*1.382+i*2.6;
    const respirar=quieto?0:Math.sin(fase);
    const frente=Math.atan2(camara.position.x-retrato.position.x,camara.position.z-retrato.position.z);
    retrato.position.y=4.85+.009*respirar+altura+.013*propio;
    retrato.position.z=-5.43+.038*propio;
    retrato.rotation.order='YXZ';
    retrato.rotation.y=frente+lado*(.055+.14*escucha-.05*propio);
    retrato.rotation.x=.012*respirar+.043*propio+.043*escucha*Math.sin(fase*2.3);
    retrato.rotation.z=lado*(.008*respirar+.028*escucha-.016*propio);
  }
  return {actualizar,posar};
}
