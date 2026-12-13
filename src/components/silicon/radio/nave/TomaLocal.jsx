import { useEffect, useRef, useState } from 'react';
import { Download, Mic, Square, Trash2 } from 'lucide-react';
import { ensayoBrie, huella } from '@/lib/brie-toma';
import { useAuth } from '@/lib/AuthContext';
import DestinoEditorial from './DestinoEditorial';

function descargar(registro) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(registro,null,2)],{type:'application/json'}));
  const a = document.createElement('a');
  a.href = url;
  a.download = 'revision-' + registro.input_version.slice(0,10) + '.json';
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}

export default function TomaLocal({ ocupado, abierto, cuidar, objetivo, escribir }) {
  const { user } = useAuth();
  const [estado, poner] = useState('libre');
  const [toma, preparar] = useState(null);
  const [registro, revisar] = useState(null);
  const [aviso, avisar] = useState('');
  const sesion = useRef(null);
  const audio = useRef(null);
  const revision = useRef(0);
  const espera = estado==='permiso' || estado==='procesando';
  const grabando = estado==='grabando';
  function soltar() {
    const s=sesion.current;
    sesion.current=null;
    s?.cerrar();
  }
  useEffect(()=>()=>{ soltar(); revision.current++; },[]);
  useEffect(()=>{ cuidar(Boolean(toma) || estado!=='libre'); },[toma,estado,cuidar]);
  useEffect(()=>{
    function ocultar() {
      if (!document.hidden) return;
      audio.current?.pause();
      if(estado==='permiso') { soltar(); poner('libre'); }
      else if(grabando) sesion.current?.cerrar();
    }
    document.addEventListener('visibilitychange',ocultar);
    return ()=>document.removeEventListener('visibilitychange',ocultar);
  },[estado,grabando]);
  useEffect(()=>{
    if (!abierto || ocupado) {
      audio.current?.pause();
      if (sesion.current && estado==='grabando') {
        sesion.current.cerrar();
      } else if (sesion.current && estado==='permiso') {
        soltar();
        poner('libre');
        avisar('Captura cancelada. Micrófono cerrado.');
      }
    }
  },[abierto,ocupado,estado]);
  useEffect(()=>()=>{ if (toma) URL.revokeObjectURL(toma.url); },[toma]);

  async function grabar() {
    if (sesion.current || ocupado || !abierto || toma) return;
    let stream, grabadora, limite;
    const partes=[];
    function liberar() {
      clearTimeout(limite);
      stream?.getTracks().forEach(track=>track.stop());
    }
    function fallo() {
      liberar();
      if (sesion.current!==s) return;
      sesion.current=null;
      poner('libre');
      avisar('No se pudo obtener audio. Revisa el permiso de micrófono y vuelve a intentar.');
    }
    const s={ cerrar() {
      if (grabadora?.state==='recording') grabadora.stop();
      liberar();
    }};
    sesion.current=s;
    poner('permiso');
    avisar('');
    try {
      if (!window.MediaRecorder) throw Error();
      stream=await navigator.mediaDevices.getUserMedia({audio:true, video:false});
      if(sesion.current!==s) return liberar();
      grabadora=new MediaRecorder(stream);
      const inicio=performance.now();
      grabadora.onerror=fallo;
      grabadora.ondataavailable=e=>{ if (e.data.size) partes.push(e.data); };
      grabadora.onstop=async()=>{
        liberar();
        if (sesion.current!==s) return;
        poner('procesando');
        try {
          const ms=Math.max(1,Math.round(performance.now()-inicio));
          const tipo=partes[0]?.type || grabadora.mimeType;
          const blob=new Blob(partes,{type:tipo});
          if (!blob.size || !tipo.startsWith('audio/')) return fallo();
          const hash=await huella(await blob.arrayBuffer());
          if(sesion.current!==s) return;
          preparar({ url:URL.createObjectURL(blob), bytes:blob.size, hash, tipo, ms });
          sesion.current=null;
          poner('libre');
        } catch { fallo(); }
      };
      grabadora.start();
      limite=setTimeout(()=>s.cerrar(),60000);
      poner('grabando');
    } catch { fallo(); }
  }

  async function validar() {
    const id=++revision.current;
    const r=await ensayoBrie(toma,objetivo,registro);
    if (id!==revision.current) return;
    avisar(r.bloqueo || '');
    if (r.registro) revisar(r.registro);
  }
  const ext=toma?.tipo.includes('mp4')?'m4a':toma?.tipo.includes('ogg')?'ogg':'webm';
  return <div className="sb-toma" hidden={!abierto}>
    <p>{toma ? 'Solo en este salón. Descarga antes de salir.' : 'Al grabar autorizas el micrófono hasta 60 s. La toma queda en este dispositivo.'}</p>
    {ocupado && <p role="status">Pausa la radio o termina la llamada para usar la grabadora.</p>}
    {!toma && objetivo && user?.role !== 'admin' && <p>Objetivo confirmado · {objetivo}</p>}
    {!toma && user?.role === 'admin' && <label>Objetivo del episodio
      <input maxLength={320} placeholder="Escribe una nota para el estudio" value={objetivo} onChange={e=>escribir(e.target.value)}/>
    </label>}
    {!toma ? <button disabled={espera || ocupado} className="sbo-primary" onClick={grabando ? ()=>sesion.current?.cerrar() : grabar}>
      {grabando?<><Square/>Detener toma</>:<><Mic/>{espera?'Preparando…':'Grabar mi voz'}</>}
    </button> : <>
      {!ocupado && <audio controls ref={audio} src={toma.url} aria-label="Escuchar mi toma" />}
      <div className="sbo-row">
        <a href={toma.url} download={'toma-'+toma.hash.slice(0,10)+'.'+ext}><Download/>Audio</a>
        <button onClick={()=>{revision.current++; preparar(null); revisar(null); escribir(''); avisar('');}}><Trash2/>Descartar</button>
      </div>
      <label>¿Qué quieres que entienda quien te escucha?
        <input value={objetivo} onChange={e=>{revision.current++; escribir(e.target.value); avisar('');}} maxLength={320} />
      </label>
      <button className="sbo-primary" disabled={!objetivo.trim()} onClick={validar}>Revisar con BRIE</button>
      {registro && <><p>Audio identificado · SHA-256 {toma.hash.slice(0,12)}… · Versión {registro.steps.length/6} de 3. Faltan revisión independiente y derechos.</p>
        <button onClick={()=>descargar(registro)}><Download/>Informe de la versión {registro.steps.length/6}</button></>}
    </>}
    {aviso && <p role="status">{aviso}</p>}
    {abierto && user?.role === 'admin' && user.id && !grabando && !espera &&
      <DestinoEditorial key={JSON.stringify([user.id,objetivo])} objetivo={objetivo}/>}
  </div>;
}
