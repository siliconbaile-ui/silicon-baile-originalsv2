import type {ZeroGravityConfig} from './types';
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const fade=(x:number)=>x*x*x*(10+x*(6*x-15));
const mix=(a:number,b:number,x:number)=>a+(b-a)*x;
function gradient(x:number,y:number,z:number,a:number,b:number,c:number) {
  let h=Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791);
  h=(h^(h>>>9))&15;
  const u=h<8?a:b, v=h<4?b:h===12||h===14?a:c;
  return ((h&1)?-u:u)+((h&2)?-v:v);
}
function plane(x:number,y:number,z:number,a:number,b:number,c:number) {
  const u=fade(a);
  return mix(mix(gradient(x,y,z,a,b,c),gradient(x+1,y,z,a-1,b,c),u),
    mix(gradient(x,y+1,z,a,b-1,c),gradient(x+1,y+1,z,a-1,b-1,c),u),fade(b));
}
export function drift(x:number,y:number,z:number) {
  const i=Math.floor(x), j=Math.floor(y), k=Math.floor(z),a=x-i,b=y-j,c=z-k;
  return mix(plane(i,j,k,a,b,c),plane(i,j,k+1,a,b,c-1),fade(c));
}

export class ZeroGravityPhysics {
  readonly config:ZeroGravityConfig={gravityG:1,buoyancyAmplitude:.09,angularDamping:.94,targetAltitude:.55,transitionDurationMs:800};
  progress=0; altitude=0; velocity=0; squash=0; lean=0;
  private level=.55;
  private landing=0;
  reset(){
    this.progress=this.altitude=this.velocity=this.squash=this.lean=this.landing=0;
    this.level=this.config.targetAltitude=.55;this.config.gravityG=1;
  }
  update(active:boolean,h:number,ceiling:number,t:number,dt:number,reduced:boolean) {
    if(dt<=0)return this;
    const p=this.config;
    if(!this.progress&&active)this.level=p.targetAltitude=Math.min(.55,ceiling);
    this.velocity+=(h*1.45-this.velocity)*(reduced?1:1-Math.exp(-dt*17));
    if(active)p.targetAltitude=Math.min(ceiling,Math.max(.23,p.targetAltitude+dt*this.velocity));
    this.level+=(p.targetAltitude-this.level)*(reduced?1:1-Math.exp(-dt*16));
    const previous=this.progress;
    this.progress=reduced?Number(active):clamp(previous+dt*(active?1000/p.transitionDurationMs:-1/.35));
    const q=1-fade(1-this.progress);
    p.gravityG=1-q;
    const displacement=reduced?0:drift(t*.25,.74,3.42);
    this.lean+=(displacement-this.lean)*(1-p.angularDamping**(dt*60));
    this.altitude=Math.min(ceiling,q*(this.level+p.buoyancyAmplitude*displacement+.085*(1-q)));
    if(!active&&previous>0&&!this.progress)this.landing=.35;
    this.landing=Math.max(0,this.landing-dt);
    this.squash=reduced||active?0:Math.sin(this.landing*Math.PI/.35)*this.landing*.21;
    return this;
  }
}
