import {useState} from 'react';
import {ArrowUp, Disc3, FolderOpen, Plus, X, Play, Pause, SkipForward} from 'lucide-react';
import {useAudio} from '@/lib/audio-engine';
import {pistasLocales, protegeVoz, unirPistas} from '@/lib/dj-auto';
import './cola-dj.css';

export default function ColaDj({catalogo,banco,entregar,bailar,soloSeleccion=false}){
  const {seleccionDj:lista,elegirDj:set,dj,pararDj,step,toggle,irDj,repetirDj,aplicarColaDj,current,time,status,vozBloquea}=useAudio();
  const [busqueda,buscar]=useState('');
  const [confirmar,pedirDecision]=useState(false);
  const coincide=dj && dj.colaAplicada===lista;
  function aplicar(decision){
    if(vozBloquea)return;
    if(!aplicarColaDj(lista,decision)){
      pedirDecision(true);
      return;
    }
    pedirDecision(false);
    bailar?.();
  }
  const disponibles=unirPistas(banco.data||[],catalogo);
  const visibles=disponibles.filter(p=>p.titulo.toLowerCase().includes(busqueda.trim().toLowerCase()));
  const agregar=p=>set(prev=>unirPistas(prev,p));
  function arriba(i){
    const nueva=lista.slice();
    nueva.splice(i-1,0,...nueva.splice(i,1));
    set(nueva);
  }
  function tratamiento(id,modoDj){
    set(prev=>prev.map(p=>p.id===id?{...p,modoDj}:p));
  }
  const continuar=current?.kind==='archivo' && !current.revision && !dj &&
    (lista.find(p=>p.id===current.id) || catalogo.find(p=>p.id===current.id));
  const tocando=status==='playing'||status==='loading';
  const siguiente=dj && dj.lista[dj.indice+1] || (dj?.bucle && dj.colaAplicada.length?dj.lista[0]:null);
  const relevo=dj?.cruce?'Fundiendo':dj?.protegeVoz?'Al terminar':'Sigue';
  const estadoMezcla={
    demora:'La pista tarda en cargar. Puedes pasar a la siguiente.',
    reintento:'Reintentando la pista…',
    permiso:'Pulsa reproducir para continuar.',
    pista:'No se pudo abrir la pista. Puedes reintentar o pasar a otra.',
  };
  return <section className="sb-set" aria-label="Lista de DJ Astroturista">
    {!soloSeleccion && <header><Disc3/><div><strong>{dj?current.titulo:'Arma tu sesión'}</strong>
      <small role="status">{dj?(estadoMezcla[dj.error || dj.espera] || (siguiente?relevo+' · '+siguiente.titulo:'Fin de la lista')):'Combina música y pódcast. El DJ funde las canciones y respeta las pausas de la voz.'}</small></div>
      {dj && <><button aria-label={tocando?'Pausar mezcla':'Reanudar mezcla'} disabled={vozBloquea} onClick={toggle}>{tocando?<Pause/>:<Play/>}</button>
      <button aria-label="Saltar en la mezcla" disabled={vozBloquea} onClick={()=>step(1)}><SkipForward/></button></>}
    </header>}
    <div className="sb-set-grid">
      <div><strong>Biblioteca</strong>
        <input type="search" value={busqueda} onChange={e=>buscar(e.target.value)} aria-label="Buscar en la biblioteca" placeholder="Buscar música o pódcast"/>
        <div className="sb-set-list">
          {banco.isFetching && <small>Buscando música privada…</small>}
          {banco.isError && <button onClick={()=>banco.refetch()}>Reintentar banco privado</button>}
          {visibles.map(p=><button key={p.id} disabled={lista.some(x=>x.id===p.id)} onClick={()=>agregar([p])}>
            <Plus/><span>{p.titulo}<small>{p.privada?'Banco DJ · Solo ensayo':'Catálogo'}</small></span></button>)}
          {!visibles.length && <small>Sin coincidencias. También puedes usar archivos de tu equipo.</small>}
        </div>
        <label><FolderOpen/> Añadir archivos<input aria-label="Añadir archivos a la lista" type="file" multiple accept="audio/*,.opus,.flac,.m4a,.wav,.mp3" onChange={e=>{agregar(pistasLocales(e.target.files));e.target.value='';}}/></label>
      </div>
      <div><strong>Tu selección · {lista.length}</strong>
        {!!lista.length && <small>Elige Fundir para música o Voz para escuchar cada palabra sin superponer pistas.</small>}
        <div className="sb-set-list">
          {!lista.length && <small>Elige las pistas en el orden que quieras. Puedes moverlas antes de comenzar.</small>}
          {lista.map((p,i)=><div key={p.id} className="sb-set-track" data-current={!!dj && current?.id===p.id}>
            {soloSeleccion?<span>{p.titulo}</span>:<button aria-label={'Reproducir desde '+p.titulo} disabled={vozBloquea} onClick={()=>coincide?irDj(dj.lista.findIndex(t=>t.id===p.id)):entregar(lista,i)}><b>{String(i+1).padStart(2,'0')}</b><span>{p.titulo}</span></button>}
            <select aria-label={'Transición de '+p.titulo} value={protegeVoz(p)?'voz':'fundir'}
              onChange={e=>tratamiento(p.id,e.target.value)}>
              <option value="fundir">Fundir</option>
              <option value="voz">Voz</option>
            </select>
            <button disabled={!i} aria-label={'Subir '+p.titulo} onClick={()=>arriba(i)}><ArrowUp/></button>
            <button aria-label={'Quitar '+p.titulo} onClick={()=>set(lista.filter(t=>t!==p))}><X/></button>
          </div>)}
        </div>
        {!!banco.data?.length && <button onClick={()=>agregar(banco.data)}>Añadir todo el banco DJ</button>}
        {!soloSeleccion && continuar && <button disabled={vozBloquea} onClick={()=>entregar(unirPistas([continuar],lista),0,time)}>Continuar el audio actual y luego mezclar</button>}
      </div>
    </div>
    {!soloSeleccion && <footer aria-label={confirmar?'Decidir qué hacer con la pista en curso':undefined}>
      {confirmar && dj && !coincide ? <>
        <p className="basis-full text-center text-sm">Quitaste «{current.titulo}». ¿Qué hacemos con la pista en curso?</p>
        <button disabled={vozBloquea} onClick={()=>aplicar('terminar')}>Terminar esta pista</button>
        <button disabled={vozBloquea} onClick={()=>aplicar('saltar')}>Saltar ahora</button>
        <button onClick={()=>pedirDecision(false)}>Cancelar</button>
      </> : <>
        {dj && <><button disabled={vozBloquea} onClick={repetirDj} aria-pressed={dj.bucle}>{dj.bucle?'En bucle':'Una vuelta'}</button><button onClick={pararDj}>Detener sesión</button></>}
        {dj && !coincide && <button className="sbo-primary" disabled={vozBloquea} onClick={()=>aplicar()}>Aplicar selección{bailar?' e ir a pista':''}</button>}
        {!dj && <button className="sbo-primary" disabled={vozBloquea||!lista.length} onClick={()=>entregar(lista,0,0,!!bailar)}>Mezclar con DJ Astroturista{bailar?' e ir a pista':''}</button>}
        {dj && bailar && <button className="sbo-primary" onClick={bailar}>Volver a bailar</button>}
      </>}
    </footer>}
    <small>Sesión privada en esta pestaña. Sigue al salir de la consola y termina al recargar. Tus archivos se quedan en el equipo.</small>
  </section>;
}
