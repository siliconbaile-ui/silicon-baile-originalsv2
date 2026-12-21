import type {AudioTelemetryFrame} from './types';

export class HeroPerformers {
  readonly levels=new Float32Array(3);
  cross=0; drop=0; listening=0; nod=0;
  private hold=0;
  update(frame:AudioTelemetryFrame,dt:number,cross:boolean,voice:string,amplitude:number) {
    const active=voice==='lya'?0:voice==='alfi'?1:voice==='duo'?2:-1;
    for(let i=0;i<3;i++){
      const goal=i===active?amplitude:0;
      this.levels[i]=goal===0?0:this.levels[i]+(goal-this.levels[i])*(1-Math.exp(-dt*32));
    }
    this.listening+=(Number(frame.isVoiceMode)-this.listening)*(1-Math.exp(-dt*9));
    this.cross+=(Number(cross)-this.cross)*(1-Math.exp(-dt*11));
    if(frame.subBassEnergy>.78 && frame.beatImpulse>.5 && !frame.isVoiceMode && !cross)this.hold=.4;
    this.hold=Math.max(0,this.hold-dt);
    this.drop+=(Number(this.hold>0)-this.drop)*(1-Math.exp(-dt*9));
    this.nod+=(frame.beatImpulse-this.nod)*(1-Math.exp(-dt*20));
  }
}
