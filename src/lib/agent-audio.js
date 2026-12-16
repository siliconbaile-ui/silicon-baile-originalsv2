// Browser audio for ElevenAgents over WebSocket: microphone as PCM16 at 16 kHz, agent audio played in order.
const WORKLET = `class SbMic extends AudioWorkletProcessor{constructor(){super();this.buf=[];this.ratio=sampleRate/16000;this.pos=0}
process(inputs){const ch=inputs[0]&&inputs[0][0];if(ch){for(;this.pos<ch.length;this.pos+=this.ratio)this.buf.push(ch[Math.floor(this.pos)]);this.pos-=ch.length;
if(this.buf.length>=1600){const out=new Int16Array(this.buf.length);for(let i=0;i<out.length;i++){const s=Math.max(-1,Math.min(1,this.buf[i]));out[i]=s<0?s*32768:s*32767}
this.port.postMessage(out.buffer,[out.buffer]);this.buf=[]}}return true}}registerProcessor('sb-mic',SbMic)`;

export const aBase64 = buffer => { let s = ''; const b = new Uint8Array(buffer); for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); };

const conectada = s => s?.listo && !s.abort.signal.aborted && s.ws.readyState === 1;

export function avisarActividadVoz(s, ahora = Date.now()) {
  if (!conectada(s) || (s.actividad != null && ahora - s.actividad < 5000)) return;
  s.actividad = ahora;
  s.ws.send(JSON.stringify({ type: 'user_activity' }));
}

// La sesión de ElevenLabs sigue abierta. Un segundo play no cambia el silencio
// anterior, y un control de otra sesión nunca puede volver a abrir el micrófono.
export function aislarAudio(s) {
  if (!conectada(s)) return null;
  if (s.escucha) return s.escucha.id;
  const pistas = s.mic.stream.getAudioTracks();
  s.escucha = { id: Symbol(), activas: pistas.filter(p => p.enabled) };
  for (const pista of pistas) pista.enabled = false;
  s.altavoz.callar();
  avisarActividadVoz(s);
  return s.escucha.id;
}

export function volverAlMicrofono(s, id) {
  if (!conectada(s) || !id || s.escucha?.id !== id) return false;
  for (const pista of s.mic.stream.getAudioTracks()) {
    pista.enabled = pista.readyState !== 'ended' && s.escucha.activas.includes(pista);
  }
  s.escucha = null;
  return true;
}

export function enviarMuestraVoz(s, chunk) {
  if (!conectada(s)) return;
  // El worklet puede entregar una muestra previa después de deshabilitar la pista.
  const micro = s.mic.stream.getAudioTracks()[0];
  const silencio = s.escucha || !micro?.enabled || micro.readyState === 'ended';
  const pcm = silencio ? new ArrayBuffer(chunk.byteLength) : chunk;
  s.ws.send(JSON.stringify({ user_audio_chunk: aBase64(pcm) }));
}

export function reproducirVoz(s, audio, evento) {
  if (conectada(s) && !s.escucha) s.altavoz.reproducir(audio,evento);
}

export async function abrirMicrofono(onChunk) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
  let ctx, url;
  try {
    ctx = new AudioContext();
    await ctx.resume();
    url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
    await ctx.audioWorklet.addModule(url);
    const node = new AudioWorkletNode(ctx, 'sb-mic');
    node.port.onmessage = e => onChunk(e.data);
    ctx.createMediaStreamSource(stream).connect(node);
    return { ctx, stream, cerrar: () => { node.disconnect(); stream.getTracks().forEach(t => t.stop()); } };
  } catch(error) {
    stream.getTracks().forEach(t=>t.stop());
    if(ctx)void ctx.close();
    throw error;
  } finally { if(url)URL.revokeObjectURL(url); }
}

export function crearAltavoz(ctx) {
  let siguiente = 0;
  const fuentes = new Map();
  const salida=ctx.createAnalyser?.();
  const muestras=new Float32Array(512);
  if(salida){salida.fftSize=muestras.length;salida.connect(ctx.destination);}
  return {
    nivel(){
      if(!salida || !fuentes.size)return 0;
      salida.getFloatTimeDomainData(muestras);
      let suma=0;
      for(const a of muestras)suma+=a*a;
      return Math.sqrt(suma/muestras.length);
    },
    evento() {
      for(const tramo of fuentes.values()) {
        if(tramo.inicio <= ctx.currentTime && ctx.currentTime < tramo.fin) return tramo.evento;
      }
      return null;
    },
    reproducir(b64,evento) {
      const bin = atob(b64);
      const pcm = new Int16Array(bin.length >> 1);
      for (let i = 0; i < pcm.length; i++) pcm[i] = (bin.charCodeAt(i * 2 + 1) << 8) | bin.charCodeAt(i * 2);
      const buf = ctx.createBuffer(1, pcm.length, 16000);
      const canal = buf.getChannelData(0);
      for (let i = 0; i < pcm.length; i++) canal[i] = pcm[i] / 32768;
      const src = ctx.createBufferSource();
      src.buffer = buf; src.connect(salida||ctx.destination);
      siguiente = Math.max(siguiente, ctx.currentTime + 0.05);
      const inicio=siguiente;
      src.start(inicio); siguiente += buf.duration;
      fuentes.set(src,{inicio,fin:siguiente,evento}); src.onended = () => fuentes.delete(src);
    },
    callar() { for(const s of fuentes.keys()) { try { s.stop(); } catch { /* already ended */ } } fuentes.clear(); siguiente = 0; },
    hablando: () => ctx.currentTime < siguiente,
  };
}
