// Usage: node scripts/astra-blender.mjs <file.glb>. Offline export only.
// Converts the live suit to the glTF Y-up metric convention and a 52-joint rig.
// The motion curves retain the source credit in docs/sdd/astra-juego.md.
import process from 'node:process';
import console from 'node:console';
import {writeFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import * as T from 'three';
import {GLTFExporter} from 'three/examples/jsm/exporters/GLTFExporter.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {crearTraje} from '../src/components/silicon/radio/nave/traje-orbital.js';

const path=process.argv[2];
assert.ok(path?.endsWith('.glb'),'Falta la ruta .glb de destino');
globalThis.FileReader??=class {
  readAsArrayBuffer(blob){blob.arrayBuffer().then(b=>{this.result=b;this.onloadend();});}
};
const {grupo,posar}=crearTraje();
const [torso,left,right]=grupo.children;
const [,,helmet,lArm,rArm]=torso.children;
const rig=new T.Group();
rig.name='SiliconBaile';
const bones=[],sync=[],geometry=[];
const identity=new T.Quaternion();
const bone=(name,parent,x=0,y=0,z=0)=>{
  const b=new T.Bone();b.name=name;b.position.set(x,y,z);parent.add(b);bones.push(b);return b;
};
const copy=(name,node,parent)=>{
  const b=bone(name,parent);
  sync.push(()=>{b.position.copy(node.position);b.quaternion.copy(node.quaternion);});
  return b;
};
const hips=bone('Hips',rig);
const spine=bone('Spine',hips), ribs=bone('Spine1',spine,0,.19), chest=bone('Spine2',ribs,0,.19);
const neck=bone('Neck',chest,0,.274), head=bone('Head',neck,0,.173,-.014);
sync.push(()=>{
  rig.quaternion.copy(grupo.quaternion);
  hips.position.copy(torso.position);
  spine.quaternion.copy(identity).slerp(torso.quaternion,.35);
  ribs.quaternion.copy(identity).slerp(torso.quaternion,.35);
  chest.quaternion.copy(identity).slerp(torso.quaternion,.3);
  neck.quaternion.copy(identity).slerp(helmet.quaternion,.35);
  head.quaternion.copy(identity).slerp(helmet.quaternion,.65);
});
function bind(obj,primary,partition){
  const g=obj.geometry.clone().applyMatrix4(obj.matrixWorld);
  const pos=g.attributes.position,src=obj.geometry.attributes.position;
  const rgb=new Float32Array(pos.count*3),weights=new Float32Array(pos.count*4),index=new Uint16Array(pos.count*4);
  const tint=obj.material.color||new T.Color(0x543c29);
  for(let j=0;j<pos.count;j++){
    const [other=primary,w=0]=partition?.(src.getX(j),src.getY(j),src.getZ(j))||[];
    index[j*4]=bones.indexOf(primary); index[j*4+1]=bones.indexOf(other);
    weights[j*4]=1-w;weights[j*4+1]=w;
    if(!g.attributes.color)tint.toArray(rgb,j*3);
  }
  if(!g.attributes.color)g.setAttribute('color',new T.BufferAttribute(rgb,3));
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(index,4));
  g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  geometry.push(g);
}
grupo.updateMatrixWorld(true);
bind(torso,chest,(_,y)=>y<.1?[hips,1]:y<.3?[spine,1-(y-.1)*5]:[ribs,.08]);
for(const lamp of torso.children.slice(0,2))bind(lamp,chest);
bind(helmet,head);
for(const child of helmet.children)bind(child,head);
for(const [side,leg,arm,s] of [['Left',left,lArm,-1],['Right',right,rArm,1]]){
  const clavicle=bone(side+'Shoulder',chest,s*.142,.122);
  const upper=bone(side+'Arm',clavicle,s*.11);
  const lower=copy(side+'ForeArm',arm.children[0],upper);
  const hand=bone(side+'Hand',lower,0,-.247);
  const fingers=[];
  for(const [i,key] of ['Thumb','Index','Middle','Ring','Pinky'].entries()){
    let parent=hand;
    for(let f=1;f<=3;f++){
      parent=bone(side+'Hand'+key+f,parent,i===0&&f===1?-s*.05:0,f===1?-.063:-.029,f===1?i===0?-.055:.053-i*.031:0);
      fingers.push(parent);
    }
  }
  const femur=bone(side+'UpLeg',hips),shin=copy(side+'Leg',leg.children[0],femur);
  const foot=copy(side+'Foot',leg.children[0].children[0],shin);
  const toe=bone(side+'ToeBase',foot,0,-.052,-.122);
  sync.push(()=>{
    upper.quaternion.copy(arm.quaternion);
    femur.position.copy(leg.position).sub(hips.position);
    femur.quaternion.copy(leg.quaternion);
    hand.rotation.x=lower.rotation.x*.09;
    fingers.forEach((f,i)=>{f.rotation.x=.07+Math.min(.18,Math.abs(lower.rotation.x)*.1)*(1+i%3);});
  });
  bind(arm,upper,(_,y)=>[lower,T.MathUtils.clamp((-y-.23)*4,0,.32)]);
  bind(arm.children[0],lower,(x,y,z)=>{
    if(y>-.305)return [hand,T.MathUtils.clamp((-y-.215)*14,0,1)];
    const digit=x*s<-.047&&z<-.035?0:T.MathUtils.clamp(Math.round((.053-z)/.031),1,4);
    return [fingers[3*digit+T.MathUtils.clamp(Math.floor((-y-.31)/.029),0,2)],1];
  });
  bind(leg,femur,(_,y)=>[shin,T.MathUtils.clamp((-y-.34)*5,0,.33)]);
  bind(leg.children[0],shin,(_,y)=>[foot,T.MathUtils.clamp((-y-.32)*4,0,.25)]);
  bind(leg.children[0].children[0],foot,(_,y,z)=>[toe,T.MathUtils.smoothstep(-z,.113,.175)]);
}
assert.equal(bones.length,52);
const update=()=>{for(const f of sync)f();rig.updateMatrixWorld(true);};
update();
const all=mergeGeometries(geometry);
const skin=new T.SkinnedMesh(all,new T.MeshStandardMaterial({vertexColors:true,roughness:.52,metalness:.22}));
skin.name='Viajero';rig.add(skin);skin.bind(new T.Skeleton(bones));
rig.userData.source='Silicon Baile Originals. Adapted motion 60_01, mocap.cs.cmu.edu, NSF EIA-0196217';
function clip(name,seconds,motion){
  const frames=Math.round(seconds*30);
  const joints=[rig,...bones];
  const keys=joints.map(()=>({q:[],p:[]})),times=[];
  for(let j=0;j<=frames;j++){
    const t=j/30;
    times.push(t);
    posar(motion(t));update();
    joints.forEach((b,k)=>{keys[k].q.push(...b.quaternion.toArray());keys[k].p.push(...b.position.toArray());});
  }
  const tracks=joints.flatMap((b,k)=>[
    new T.QuaternionKeyframeTrack(b.name+'.quaternion',times,keys[k].q),
    new T.VectorKeyframeTrack(b.name+'.position',times,keys[k].p)]);
  return new T.AnimationClip(name,seconds,tracks).optimize();
}
const animations=[
  clip('bounce_mid_120',8,t=>({danza:1,tiempo:t,reloj:t*4*Math.PI/6.2,ritmo:Math.max(0,Math.cos(t*4*Math.PI))})),
  clip('zero_g_float',4,t=>({tiempo:t,flotando:1,deriva:.4*Math.sin(t*Math.PI*.5)})),
  clip('walk',2,t=>({tiempo:t,marcha:1,paso:t*2*Math.PI})),
];
posar();update();
const binary=await new GLTFExporter().parseAsync(rig,{animations,binary:true,trs:true});
const gltf=await new GLTFLoader().parseAsync(binary,'');
const actor=gltf.scene.getObjectByName('Viajero');
assert.equal(actor.skeleton.bones.length,52);
assert.equal(gltf.animations.length,3);
const {skinWeight}=actor.geometry.attributes;
for(let j=0;j<skinWeight.count;j++)assert.ok(Math.abs(skinWeight.getX(j)+skinWeight.getY(j)-1)<.0001);
const mixer=new T.AnimationMixer(gltf.scene),box=new T.Box3();
for(const anim of gltf.animations){
  mixer.clipAction(anim).play();
  for(let i=0;i<6;i++){
    mixer.update(.16);gltf.scene.updateMatrixWorld(true);
    box.setFromObject(actor,true);
    const height=box.max.y-box.min.y;
    assert.ok(Number.isFinite(height)&&height>1&&height<2.85);
  }
  mixer.stopAllAction();
}
await writeFile(path,new Uint8Array(binary));
console.log(JSON.stringify({joints:bones.length,triangles:all.index.count/3,bytes:binary.byteLength,clips:gltf.animations.map(a=>a.name)}));
