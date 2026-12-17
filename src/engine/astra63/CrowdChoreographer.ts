import {curve} from './salsa.ts';
import type {CharacterKinematicProfile} from './types';
const rand=(i:number)=>{const r=Math.sin(i*18.741+4.3)*91871;return r-Math.floor(r);};
export class CrowdChoreographer {
  readonly people;
  constructor(count:number) {
    this.people=Array.from({length:count},(_,i)=>{
      const profile:CharacterKinematicProfile={id:'orbital-'+i,role:'crowd_agent',
        phaseOffset:rand(i)*Math.PI*2,energyScale:.75+rand(i+64)*.5,grooveBias:rand(i+128),ikFootLock:true};
      return {...profile,size:.94+.12*rand(i+77),bars:8+Math.floor(9*rand(i+19)),balance:0,altura:0,giro:0,brazos:0,wave:0};
    });
  }
  pose(i:number,t:number,mode:string|undefined,listening:number,bass:number,mid:number){
    const p=this.people[i], dance=!mode;
    const bar=t*6.2/(8*Math.PI),cycle=bar/p.bars+p.grooveBias;
    const variation=Math.floor(cycle),mix=Math.min(1,(cycle-variation)*6);
    const wave=(v:number)=>Math.sin((v+i)*3.72);
    const a=wave(variation-1);
    p.wave=(a+(wave(variation)-a)*mix)*(1-listening);
    const beat=bar*4+p.phaseOffset;
    const phase=t*(dance?3.1:1.48)+p.phaseOffset+.14*Math.sin(t*.69+i);
    const strength=p.energyScale*(1-.72*listening);
    p.balance=(Math.sin(phase)+curve(beat,1)*.45)*(dance?.076:.017)*strength;
    p.altura=mode==='descanso'?.49:dance?.875+(.034+.023*bass)*Math.cos(phase*2)*strength:.91;
    p.giro=Math.cos(phase*.87)*(dance?.34:.12)*strength;
    p.brazos=(Math.sin(phase+.32*p.wave)+.69*curve(beat,3+i%2))*(dance?.36+.09*mid:.08)*strength;
    p.ikFootLock=true;
    return p;
  }
}
