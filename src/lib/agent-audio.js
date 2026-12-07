// Browser audio for ElevenAgents over WebSocket: microphone as PCM16 at 16 kHz, agent audio played in order.
const WORKLET = `class SbMic extends AudioWorkletProcessor{constructor(){super();this.buf=[];this.ratio=sampleRate/16000;this.pos=0}
process(inputs){const ch=inputs[0]&&inputs[0][0];if(ch){for(;this.pos<ch.length;this.pos+=this.ratio)this.buf.push(ch[Math.floor(this.pos)]);this.pos-=ch.length;
if(this.buf.length>=1600){const out=new Int16Array(this.buf.length);for(let i=0;i<out.length;i++){const s=Math.max(-1,Math.min(1,this.buf[i]));out[i]=s<0?s*32768:s*32767}
this.port.postMessage(out.buffer,[out.buffer]);this.buf=[]}}return true}}registerProcessor('sb-mic',SbMic)`;

export const aBase64 = buffer => { let s = ''; const b = new Uint8Array(buffer); for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); };

export async function abrirMicrofono(onChunk) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
  const ctx = new AudioContext();
  await ctx.resume();
  const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
  await ctx.audioWorklet.addModule(url);
  URL.revokeObjectURL(url);
  const node = new AudioWorkletNode(ctx, 'sb-mic');
  node.port.onmessage = e => onChunk(e.data);
  ctx.createMediaStreamSource(stream).connect(node);
  return { ctx, stream, cerrar: () => { node.disconnect(); stream.getTracks().forEach(t => t.stop()); } };
}

export function crearAltavoz(ctx) {
  let siguiente = 0;
  const fuentes = new Set();
  return {
    reproducir(b64) {
      const bin = atob(b64);
      const pcm = new Int16Array(bin.length >> 1);
      for (let i = 0; i < pcm.length; i++) pcm[i] = (bin.charCodeAt(i * 2 + 1) << 8) | bin.charCodeAt(i * 2);
      const buf = ctx.createBuffer(1, pcm.length, 16000);
      const canal = buf.getChannelData(0);
      for (let i = 0; i < pcm.length; i++) canal[i] = pcm[i] / 32768;
      const src = ctx.createBufferSource();
      src.buffer = buf; src.connect(ctx.destination);
      siguiente = Math.max(siguiente, ctx.currentTime + 0.05);
      src.start(siguiente); siguiente += buf.duration;
      fuentes.add(src); src.onended = () => fuentes.delete(src);
    },
    callar() { fuentes.forEach(s => { try { s.stop(); } catch { /* already ended */ } }); fuentes.clear(); siguiente = 0; },
    hablando: () => ctx.currentTime < siguiente,
  };
}