import type { AudioTelemetryFrame } from './types';

type Deck = { analyser: AnalyserNode; gain: GainNode } | null;
type Input = {
  musica?: AnalyserNode | null; canales?: Deck[]; sonando?: boolean;
  esVoz?: boolean; bpm?: number; cruce?: boolean;
};
const limit = (x:number) => Math.min(1, Math.max(0, x));

// The graph already owns the analysers. Read after applying each fader in
// power space. Never reconnect media, resume a context or request a mic.
export class AudioAnalyzerBridge {
  readonly frame:AudioTelemetryFrame = {
    timestamp:0, isPlaying:false, isVoiceMode:false, bpm:128, beatPhase:0,
    beatImpulse:0, subBassEnergy:0, midEnergy:0, highEnergy:0,
    vocalAmplitude:0, spectrumBands:new Float32Array(32),
  };
  private readonly bins = new Uint8Array(512);
  private readonly power = new Float32Array(512);
  private readonly last = new Float32Array(512);
  private peak = -Infinity;
  private estimate = 0;
  private stable = 0;
  private floor = 0;
  private hz = 48000/1024;
  private source?: AnalyserNode | null;
  measured = false;
  signal = false;
  beats = 0;
  private add(node:AnalyserNode | null | undefined, weight:number) {
    if (!node || !(weight>0)) return;
    this.bins.fill(0);
    try { node.getByteFrequencyData(this.bins); } catch { return; }
    this.hz = (node.context?.sampleRate || 48000)/(node.fftSize || 1024);
    for(let i=0;i<512;i++) this.power[i]+=(this.bins[i]*weight/255)**2;
  }
  private energy(low:number,high:number) {
    const a=Math.max(1,Math.round(low/this.hz)), b=Math.min(512,Math.max(a+1,Math.ceil(high/this.hz)));
    let energy=0;
    for(let i=a;i<b;i++)energy+=this.power[i];
    return limit(Math.sqrt(energy/Math.max(1,b-a)));
  }
  private reset() {
    this.measured=false; this.peak=-Infinity; this.stable=this.estimate=this.floor=0;
    this.last.fill(0);
  }
  update(input:Input, seconds:number, dt:number, vocal=0) {
    const f=this.frame;
    const voice=Boolean(input.esVoz), play=Boolean(input.sonando);
    if (voice!==f.isVoiceMode || play!==f.isPlaying || this.source!==input.musica || seconds-this.peak>2 && this.peak>0) this.reset();
    this.source=input.musica;
    f.timestamp=seconds; f.isVoiceMode=voice; f.isPlaying=play;
    this.power.fill(0);
    if(play) {
      if(input.canales?.length){
        for(const deck of input.canales) if(deck)this.add(deck.analyser,deck.gain.gain.value);
      } else this.add(input.musica,1);
    }
    let flux=0,total=0;
    for(let i=1;i<512;i++){
      const value=Math.sqrt(this.power[i]);
      if(i*this.hz<185)flux+=Math.max(0,value-this.last[i]);
      this.last[i]=value;
      total+=value;
    }
    this.signal=total>.005;
    const bands=f.spectrumBands;
    for(let i=0;i<32;i++)bands[i]=this.energy(32*512**(i/32),32*512**((i+1)/32));
    f.subBassEnergy=this.energy(20,90);
    f.midEnergy=this.energy(250,2000);
    f.highEnergy=this.energy(4000,14000);
    f.vocalAmplitude=limit(vocal || (voice?f.midEnergy:0));
    const kick=play && !voice && flux>Math.max(.075,this.floor*2.8) && seconds-this.peak>.34;
    this.floor+=(flux-this.floor)*(1-Math.exp(-dt*3.6));
    if(kick) {
      const candidate=60/(seconds-this.peak);
      if(candidate>=75 && candidate<=165){
        if(Math.abs(this.estimate-candidate)>9) {this.estimate=candidate;this.stable=1;}
        else {this.estimate+=(candidate-this.estimate)*.24;this.stable++;}
      }else this.stable=0;
      this.peak=seconds;
    }
    this.measured=this.signal && !voice && !input.cruce && this.stable>=3 && seconds-this.peak<1.35;
    const bpm = input.bpm && input.bpm>=60 && input.bpm<=200 ? input.bpm : 128;
    f.bpm=this.measured?this.estimate:bpm;
    const correction=this.measured && kick ? Math.round(this.beats)-this.beats : 0;
    const advance=dt*(play?f.bpm:60)/60;
    this.beats+=advance+Math.max(-advance*.6,Math.min(advance*.6,correction*.28));
    f.beatPhase=this.beats%1;
    f.beatImpulse=voice||!play?0:kick?Math.max(.52,f.subBassEnergy):f.beatImpulse*Math.exp(-dt*10);
    return f;
  }
}
