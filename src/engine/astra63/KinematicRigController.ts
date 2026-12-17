import { Euler, Quaternion } from 'three';
import type { Object3D } from 'three';
import type {DanceStyle} from './types';

const ease=(x:number)=>x<.5?4*x*x*x:1-4*(1-x)**3;
class Spring {
  x=0; v=0;
  sample(goal:number,dt:number,rate:number){
    if(dt<0){this.v=0;return this.x=goal;}
    const d=this.x-goal, k=this.v+rate*d, decay=Math.exp(-rate*dt);
    this.v=(this.v-rate*k*dt)*decay;
    return this.x=goal+(d+k*dt)*decay;
  }
}
export class KinematicRigController {
  private readonly springs=Array.from({length:10},()=>new Spring());
  private readonly aim=new Quaternion();
  private readonly euler=new Euler();
  private from=0;
  private target=0;
  private elapsed=0;
  private turn=0;
  private lastBar=0;
  private listening=0;
  style:DanceStyle='idle_groove';
  weight=0;spin=0;side=0;depth=0;
  follow(index:number,goal:number,dt:number){
    return this.springs[index].sample(goal,dt,index<2?44:index<6?33:26);
  }
  rotate(bone:Object3D,x:number,y:number,z:number,dt:number){
    this.aim.setFromEuler(this.euler.set(x,y,z,'YXZ'));
    bone.quaternion.slerp(this.aim,dt<0?1:1-Math.exp(-dt*26));
  }
  pose(time:number,dt:number,dance:boolean,flight:number,voice:boolean) {
    const bar=Math.floor(time*6.2/(Math.PI*2*16));
    this.listening+=(Number(voice)-this.listening)*(dt<0?1:1-Math.exp(-dt*9));
    if(Number(dance)!==this.target){this.from=this.weight;this.target=Number(dance);this.elapsed=0;}
    this.elapsed=dt<0?1:Math.min(1,this.elapsed+dt/.44);
    this.weight=this.from+(this.target-this.from)*ease(this.elapsed);
    if(bar>this.lastBar && dance && !voice && dt>0 && this.weight>.85)this.turn=1;
    this.lastBar=bar;
    this.turn=dt<0?0:Math.max(0,this.turn-dt/.98);
    this.spin=-2*Math.PI*ease(this.turn);
    this.style=flight>.4?'zero_g_drift':voice?'talk_listen':this.turn?'spin_flourish':dance?'club_bounce':'idle_groove';
    const strength=(1-.72*this.listening)*this.weight*(1-flight);
    this.side=.107*strength*Math.sin(time*3.1);
    this.depth=.037*strength*Math.sin(time*6.2);
    return strength;
  }
}
