import {test} from 'node:test';
import assert from 'node:assert/strict';
import {colaDeRelevo, crearDj, elegirRelevoManual, gananciasManuales, pistasLocales, protegeVoz} from '../src/lib/dj-auto.js';

const musica={id:'m',titulo:'Mar'};
const voz={id:'v',titulo:'Bitácora',modoDj:'voz'};
const banco={id:'b',titulo:'Mar abierto',privada:true};

function cabina(t,lista,firmar,desde=0){
  let estado;
  const platos=[];
  const motor=crearDj(s=>estado=s,0.8,()=>{
    const audio={
      currentTime:0,duration:20,readyState:4,paused:true,intentos:0,
      getAttribute(k){return this[k];},removeAttribute(k){delete this[k];},
      load(){this.currentTime=0;},
      pause(){this.paused=true;},
      async play(){
        this.intentos++;
        this.paused=false;
        if(!this.esperar)this.onplaying();
      },
      avanzar(s){this.currentTime=s;this.ontimeupdate();},
    };
    platos.push(audio);
    return audio;
  },firmar);
  t.after(()=>motor.destruir());
  motor.iniciar(lista,0,desde);
  return {motor,a:platos[0],b:platos[1],leer:()=>estado};
}

test('DJ-07.1 · tratamiento explícito, catálogo, banco y archivos del equipo',()=>{
  const local=pistasLocales([new File(['x'],'MI_PÓDCAST_01.wav')])[0];
  assert.equal(protegeVoz(local),true);
  assert.equal(protegeVoz({...local,modoDj:'fundir'}),false);
  assert.equal(protegeVoz({...musica,coleccion:'Podcast Factory'}),true);
  assert.equal(protegeVoz({...banco,titulo:'Episodio 04'}),true);
  assert.equal(protegeVoz({...banco,id:'podcast',duracion_seg:5400}),false);
  assert.equal(protegeVoz({...musica,titulo:'Podcasting'}),false);
});

test('DJ-07.2 · música, voz, voz, música. Solo la música cambia de nivel',t=>{
  const local=pistasLocales([new File(['x'],'Episodio 2.mp3')])[0];
  const {a,b,leer}=cabina(t,[musica,voz,local,{id:'c'}]);
  a.avanzar(19.25);
  assert.ok(a.volume>0 && a.volume<0.8);
  assert.equal(b.intentos,0);
  assert.equal(leer().protegeVoz,true);
  a.onended();
  assert.equal(b.volume,0.8);
  assert.equal(b.currentTime,0);
  b.avanzar(19.99);
  assert.equal(b.volume,0.8);
  assert.equal(a.intentos,1);
  b.onended();
  assert.ok(a.src.startsWith('blob:'));
  assert.equal(a.volume,0.8);
  a.avanzar(19.99);
  assert.equal(a.volume,0.8);
  assert.equal(leer().cruce,false);
  assert.equal(b.intentos,1);
  a.onended();
  assert.equal(b.volume,0);
  b.avanzar(.75);
  assert.ok(b.volume>0 && b.volume<0.8);
  b.avanzar(1.5);
  assert.equal(b.volume,0.8);
});

test('DJ-09 · entrada tardía, potencia constante, espera y recuperación del segundo plato',t=>{
  const {a,b,leer,motor}=cabina(t,[musica,{id:'c'}]);
  b.esperar=true;
  a.avanzar(15);
  a.avanzar(17);
  assert.equal(b.intentos,1);
  assert.equal(leer().cruce,false);
  assert.equal(a.volume,0.8);
  b.onplaying();
  assert.equal(leer().cruce,true);
  assert.equal(b.volume,0);
  for(const s of [17.5,18,18.5,19]){
    a.avanzar(s);
    assert.ok(Math.abs(a.volume**2+b.volume**2-0.64)<1e-9);
    if(s===18.5)assert.ok(Math.abs(a.volume-b.volume)<1e-9);
  }
  b.onwaiting();
  assert.equal(leer().cruce,false);
  assert.equal(a.volume,0.8);
  b.onplaying();
  assert.equal(leer().cruce,true);
  motor.pausa();
  assert.equal(leer().cruce,false);
  motor.toggle();
  assert.equal(leer().cruce,false);
  b.onplaying();
  assert.equal(leer().cruce,true);
});

test('DJ-09 · un rechazo durante la precarga no interrumpe el primer plato',async t=>{
  const {a,b,leer}=cabina(t,[musica,{id:'c'}]);
  b.play=async()=>{throw new DOMException('','NotAllowedError');};
  a.avanzar(16);
  await Promise.resolve();
  assert.equal(leer().estado,'playing');
  assert.equal(leer().cruce,false);
  assert.equal(a.volume,0.8);
  assert.equal(a.paused,false);
});

test('DJ-09 · carga privada pendiente al cambiar de plato, sin doble firma ni doble inicio',async t=>{
  let resolver,firmas=0;
  const {a,b,leer}=cabina(t,[musica,banco],()=>{firmas++;return new Promise(ok=>resolver=ok);});
  a.avanzar(19);
  assert.equal(a.volume,0.8);
  assert.equal(leer().cruce,false);
  a.onended();
  assert.equal(leer().estado,'loading');
  assert.equal(b.intentos,0);
  resolver('https://example.invalid/b');
  await Promise.resolve();
  assert.equal(firmas,1);
  assert.equal(b.intentos,1);
  assert.equal(leer().indice,1);
  assert.equal(leer().estado,'playing');
});

test('DJ-09 · buscar descarta el intento anterior y sus eventos tardíos',async t=>{
  const {a,b,leer,motor}=cabina(t,[musica,{id:'c'}]);
  let rechazar;
  b.play=()=>new Promise((_,error)=>rechazar=error);
  a.avanzar(16);
  const {onplaying,onerror,onended}=b;
  motor.buscar(4);
  onplaying();onerror();onended();rechazar(new Error('Intento anterior'));
  await Promise.resolve();
  assert.equal(b.src,'/api/audio/c');
  assert.equal(leer().estado,'playing');
  assert.equal(leer().cruce,false);
  assert.equal(leer().tiempo,4);
});

test('DJ-07.2 · voz sin datos y entrada musical privada sin duración precargada',async t=>{
  let resolver;
  const {a,b,leer}=cabina(t,[musica,voz,banco],()=>new Promise(ok=>resolver=ok));
  b.readyState=1;
  a.avanzar(19.9);
  assert.equal(a.volume,0.8);
  a.onended();
  a.duration=Number.NaN;
  b.onended();
  assert.equal(leer().estado,'loading');
  assert.equal(a.volume,0);
  resolver('https://example.invalid/c');
  await Promise.resolve();
  assert.equal(leer().estado,'playing');
  assert.equal(a.volume,0);
  a.duration=20;
  a.avanzar(1.5);
  assert.equal(a.volume,0.8);
});

test('DJ-07.2 · el segundo plato no se reinicia si la pista termina durante play()',t=>{
  const {a,b,leer}=cabina(t,[musica,{id:'c'}]);
  b.esperar=true;
  a.avanzar(16);
  a.onended();
  assert.equal(leer().estado,'loading');
  assert.equal(leer().cruce,false);
  assert.equal(b.intentos,1);
  b.onplaying();
  assert.equal(leer().estado,'playing');
  assert.equal(b.intentos,1);
});

function relojDeEnsayo(t){
  t.mock.timers.enable({apis:['Date','setInterval']});
  t.after(()=>t.mock.timers.reset());
  return ms=>{
    // Advance the date independently of the timer callback scheduler.
    t.mock.timers.setTime(Date.now()+ms);
    t.mock.timers.tick(45);
  };
}

test('EST-01 · una firma que no responde reintenta una vez e ignora la respuesta vencida',async t=>{
  const avanzarReloj=relojDeEnsayo(t);
  const firmas=[];
  const {a,leer}=cabina(t,[banco,musica],()=>new Promise(ok=>firmas.push(ok)));
  avanzarReloj(5000);
  assert.equal(leer().espera,'demora');
  avanzarReloj(7000);
  assert.equal(firmas.length,2);
  assert.equal(leer().espera,'reintento');
  firmas[0]('https://example.invalid/vencida');
  await Promise.resolve();
  assert.equal(a.intentos,0);
  avanzarReloj(12000);
  assert.equal(leer().estado,'error');
  firmas[1]('https://example.invalid/tardia');
  await Promise.resolve();
  assert.equal(a.intentos,0);
});

test('EST-01 · pausar suspende la espera y saltar invalida el intento anterior',t=>{
  const avanzarReloj=relojDeEnsayo(t);
  const {a,leer,motor}=cabina(t,[musica,{id:'c'}]);
  a.avanzar(3);
  a.onwaiting();
  avanzarReloj(5000);
  assert.equal(leer().espera,'demora');
  motor.pausa();
  avanzarReloj(30000);
  assert.equal(leer().estado,'paused');
  assert.equal(a.intentos,1);
  motor.toggle();
  assert.equal(leer().tiempo,3);
  a.onwaiting();
  avanzarReloj(12000);
  a.onloadedmetadata();
  assert.equal(a.currentTime,3);
  const errorAnterior=a.onerror;
  motor.mover(1);
  errorAnterior();
  assert.equal(leer().estado,'playing');
  assert.equal(leer().indice,1);
});

test('EST-02 · cortes a 350 ms agotan la vuelta y se puede salir manualmente',t=>{
  const {a,leer,motor}=cabina(t,[musica,{id:'c'}]);
  a.avanzar(.35);
  a.onerror();
  assert.equal(leer().indice,1);
  a.avanzar(.35);
  a.onerror();
  assert.equal(leer().estado,'error');
  assert.equal(a.intentos,2);
  motor.mover(1);
  assert.equal(leer().estado,'playing');
  assert.equal(leer().indice,0);
});

test('EST-02 · diez segundos reproducidos recuperan el margen de fallos',t=>{
  const {a,leer}=cabina(t,[musica,{id:'c'}]);
  a.avanzar(.35);
  a.onerror();
  a.avanzar(10.1);
  a.onerror();
  assert.equal(leer().estado,'playing');
  assert.equal(leer().indice,0);
  a.avanzar(.35);
  a.onerror();
  assert.equal(leer().estado,'error');
});

test('EST-01 · una búsqueda que no termina también activa la recuperación',t=>{
  const avanzarReloj=relojDeEnsayo(t);
  const {a,leer,motor}=cabina(t,[musica,{id:'c'}]);
  motor.buscar(3);
  a.seeking=true;
  avanzarReloj(12000);
  assert.equal(leer().espera,'reintento');
  avanzarReloj(12000);
  assert.equal(leer().estado,'error');
});

test('EST-03 · relevo B conserva toda la selección privada y el tratamiento de voz',()=>{
  const file=new File(['x'],'B.wav');
  const pistaB=pistasLocales([file])[0];
  const final={id:'final',titulo:'Última'};
  const a={id:'a',titulo:'A'};
  assert.deepEqual(colaDeRelevo({local:true,file},[a,voz,final,pistaB],a),[pistaB,a,voz,final]);
});

test('EST-03 · editar mientras suena B conserva posición, volumen y entrevista íntegra',t=>{
  const b={id:'b2',titulo:'B'};
  const final={id:'final',titulo:'Última'};
  const {motor,a,b:reserva,leer}=cabina(t,[musica,b,final,voz]);
  motor.saltar(1);
  a.avanzar(8);
  const intentos=a.intentos;
  const nueva=[musica,b,voz,final];
  assert.equal(motor.actualizarCola(nueva),true);
  assert.equal(leer().colaAplicada,nueva);
  assert.equal(a.intentos,intentos);
  assert.equal(a.currentTime,8);
  assert.equal(a.volume,0.8);
  a.avanzar(19.99);
  assert.equal(reserva.intentos,0);
  a.onended();
  assert.equal(leer().lista[leer().indice],voz);
  assert.equal(reserva.currentTime,0);
  reserva.avanzar(19.99);
  assert.equal(reserva.volume,0.8);
  assert.equal(a.intentos,intentos);
  reserva.onended();
  assert.equal(leer().lista[leer().indice],final);
});

test('EST-03 · quitar la pista activa espera una decisión y conserva el destino',t=>{
  const final={id:'final',titulo:'Última'};
  const {motor,a,b,leer}=cabina(t,[musica,voz,final]);
  a.avanzar(7);
  assert.equal(motor.actualizarCola([voz,final]),false);
  assert.equal(a.currentTime,7);
  assert.equal(motor.actualizarCola([voz,final],'terminar'),true);
  assert.equal(a.currentTime,7);
  a.onended();
  assert.deepEqual(leer().lista,[voz,final]);
  assert.equal(leer().lista[leer().indice],voz);
  assert.equal(motor.actualizarCola([final],'saltar'),true);
  assert.equal(leer().lista[leer().indice],final);
  assert.equal(b.currentTime,0);
});

test('EST-03 · retirar la última pista y acabarla desactiva su repetición',t=>{
  const {motor,a,b,leer}=cabina(t,[musica]);
  assert.equal(motor.actualizarCola([],'terminar'),true);
  a.avanzar(19.5);
  assert.equal(b.intentos,0);
  a.onended();
  assert.equal(leer().estado,'ended');
  motor.toggle();
  assert.equal(a.intentos,1);
});

test('EST-04 · relevo desde 9.25 s conserva el destino si la primera firma vence',async t=>{
  const reloj=relojDeEnsayo(t);
  const firmas=[];
  const {a,leer}=cabina(t,[banco,musica],()=>new Promise(ok=>firmas.push(ok)),9.25);
  reloj(12000);
  assert.equal(firmas.length,2);
  firmas[0]('https://example.invalid/obsoleta');
  await Promise.resolve();
  assert.equal(a.intentos,0);
  firmas[1]('https://example.invalid/recuperada');
  await Promise.resolve();
  a.onloadedmetadata();
  assert.equal(a.currentTime,9.25);
  assert.equal(leer().tiempo,9.25);
  a.avanzar(11);
  a.onloadedmetadata();
  assert.equal(a.currentTime,11);
});

test('EST-04 · reintento manual tras agotar la demora conserva el punto del relevo',async t=>{
  const reloj=relojDeEnsayo(t);
  const firmas=[];
  const {motor,a,leer}=cabina(t,[banco,musica],()=>new Promise(ok=>firmas.push(ok)),6);
  reloj(12000);
  reloj(12000);
  assert.equal(leer().estado,'error');
  motor.toggle();
  assert.equal(firmas.length,3);
  firmas[1]('https://example.invalid/obsoleta');
  await Promise.resolve();
  assert.equal(a.intentos,0);
  firmas[2]('https://example.invalid/manual');
  await Promise.resolve();
  a.onloadedmetadata();
  assert.equal(a.currentTime,6);
  assert.equal(leer().estado,'playing');
});

test('EST-04 · reintento manual de una carga interrumpida conserva el avance confirmado',t=>{
  const reloj=relojDeEnsayo(t);
  const {motor,a,leer}=cabina(t,[musica,{id:'c'}]);
  a.avanzar(8);
  a.onwaiting();
  reloj(12000);
  a.onloadedmetadata();
  assert.equal(a.currentTime,8);
  a.onwaiting();
  reloj(12000);
  assert.equal(leer().estado,'error');
  motor.toggle();
  a.onloadedmetadata();
  assert.equal(a.currentTime,8);
});

test('EST-04 · saltar a otra pista descarta la posición pendiente y la firma anterior',async t=>{
  const firmas=[];
  const {motor,a,leer}=cabina(t,[banco,musica],()=>new Promise(ok=>firmas.push(ok)),9);
  motor.saltar(1);
  a.onloadedmetadata();
  firmas[0]('https://example.invalid/obsoleta');
  await Promise.resolve();
  assert.equal(a.currentTime,0);
  assert.equal(a.src,'/api/audio/m');
  assert.equal(leer().indice,1);
});

// Platos que ya están sonando en la cabina. La prueba conserva su identidad,
// fuente y contador, en vez de simular una segunda carga de la misma pista.
function platosDeRelevo(t, nivelA, nivelB, pistas=[musica,{id:'c'}], soloA=false){
  let estado;
  const reloj=relojDeEnsayo(t);
  const crear=(id,nivel,posicion,paused=false)=>({
    src:'/api/audio/'+id, currentTime:posicion, duration:20, readyState:4,
    paused, volume:nivel*0.8, cargas:0, pausas:0, arranques:0,
    getAttribute(k){return this[k];},removeAttribute(k){delete this[k];},
    load(){this.cargas++;this.currentTime=0;},
    pause(){this.pausas++;this.paused=true;},
    async play(){this.arranques++;this.paused=false;this.onplaying?.();},
    avanzar(s){this.currentTime=s;this.ontimeupdate?.();}
  });
  const a=crear(pistas[0].id,nivelA,8);
  const b=crear(pistas[1].id,nivelB,4,soloA);
  const dominante=nivelB>nivelA&&!soloA?b:a;
  const otro=dominante===a?b:a;
  const lista=dominante===a?pistas:[pistas[1],pistas[0]];
  const relevo={
    actual:{audio:dominante,graph:null,url:null},
    otro:{audio:otro,graph:null,url:null},
    nivelActual:dominante===a?nivelA:nivelB,
    nivelOtro:otro.paused?0:dominante===a?nivelB:nivelA,
    vozOtro:protegeVoz(lista[1])
  };
  let creados=0;
  const motor=crearDj(s=>estado=s,0.8,()=>{creados++;return crear('nuevo',0,0,true);},undefined,relevo);
  t.after(()=>motor.destruir());
  motor.iniciar(lista,0,dominante.currentTime);
  return {motor,dominante,otro,reloj,leer:()=>estado,creados:()=>creados};
}

for(const [nombre,ga,gb,posicion] of [['A',1,0,8],['B',0,1,4]]){
  test('EST-05 · relevo en '+nombre+' sin pausar, buscar ni recargar el plato activo',t=>{
    const {dominante,otro,leer,creados,motor}=platosDeRelevo(t,ga,gb);
    assert.equal(creados(),0);
    assert.equal(leer().estado,'playing');
    assert.equal(leer().tiempo,posicion);
    assert.equal(dominante.cargas,0);
    assert.equal(dominante.pausas,0);
    assert.equal(dominante.arranques,0);
    assert.equal(dominante.volume,.8);
    assert.equal(otro.paused,true);
    dominante.avanzar(posicion+.5);
    assert.equal(leer().tiempo,posicion+.5);
    motor.pausa();
    assert.equal(dominante.paused,true);
    motor.toggle();
    assert.equal(dominante.currentTime,posicion+.5);
  });
}

test('EST-05 · centro conserva potencia y transfiere ambos platos sin una tercera salida',t=>{
  const centro=Math.SQRT1_2;
  const {dominante,otro,leer,reloj,creados}=platosDeRelevo(t,centro,centro);
  assert.equal(creados(),0);
  assert.equal(dominante.volume,centro*.8);
  assert.equal(otro.volume,centro*.8);
  assert.equal(leer().cruce,false);
  const comprobar=()=>assert.ok(Math.abs(dominante.volume**2+otro.volume**2-.64)<1e-9);
  comprobar();
  reloj(60);comprobar();
  assert.ok(dominante.volume>centro*.8 && otro.volume<centro*.8);
  assert.equal(otro.paused,false);
  reloj(220);comprobar();
  assert.equal(dominante.volume,.8);
  assert.equal(otro.volume,0);
  assert.equal(otro.paused,true);
  assert.equal(dominante.cargas,0);
  assert.equal(dominante.pausas,0);
  assert.equal(dominante.arranques,0);
  assert.equal(otro.src,'/api/audio/c');
  dominante.avanzar(16);
  assert.equal(leer().cruce,true);
});

test('EST-05 · si solo suena A en el centro, sube gradualmente al volumen general',t=>{
  const centro=Math.SQRT1_2;
  const {dominante,otro,reloj}=platosDeRelevo(t,centro,centro,[musica,{id:'c'}],true);
  assert.equal(dominante.volume,centro*.8);
  assert.equal(otro.paused,true);
  reloj(60);
  assert.ok(dominante.volume>centro*.8 && dominante.volume<.8);
  reloj(220);
  assert.equal(dominante.volume,.8);
});

test('EST-05 · la palabra no mantiene otro plato audible tras el relevo',t=>{
  const centro=Math.SQRT1_2;
  const {dominante,otro,leer}=platosDeRelevo(t,centro,centro,[voz,musica]);
  assert.equal(leer().vozActual,true);
  assert.equal(dominante.volume,.8);
  assert.equal(otro.paused,true);
  assert.equal(otro.volume,0);
  assert.equal(dominante.cargas,0);
});

test('EST-05 · pausar durante la entrega interrumpe ambos platos y no resucita el saliente',t=>{
  const centro=Math.SQRT1_2;
  const {motor,dominante,otro,leer,reloj}=platosDeRelevo(t,centro,centro);
  motor.pausa();
  reloj(300);
  assert.equal(leer().estado,'paused');
  assert.equal(dominante.paused,true);
  assert.equal(otro.paused,true);
  motor.toggle();
  assert.equal(dominante.paused,false);
  assert.equal(otro.paused,true);
  assert.equal(dominante.currentTime,8);
});

test('EST-05 · selección de A, B y centro, fuente vigente y recuperación normal',()=>{
  const plato=id=>({pista:{id},vigente:true,graph:null,audio:{paused:false,ended:false,readyState:4,duration:20,currentTime:8}});
  const a=plato('a'),b=plato('b');
  for(const [mezcla,lado] of [[-1,'a'],[0,'a'],[1,'b']]){
    const r=elegirRelevoManual(a,b,mezcla);
    assert.equal(r.lado,lado);
    assert.equal(r.heredable,true);
  }
  assert.deepEqual(gananciasManuales(-1),{a:1,b:0});
  assert.deepEqual(gananciasManuales(1),{a:0,b:1});
  b.audio.paused=true;
  assert.equal(elegirRelevoManual(a,b,1).lado,'a');
  a.audio.seeking=true;
  assert.equal(elegirRelevoManual(a,b,0).heredable,false);
  a.audio.seeking=false;
  a.vigente=false;
  assert.equal(elegirRelevoManual(a,b,0).heredable,false);
  a.vigente=true;
  a.audio.currentTime=19.9;
  assert.equal(elegirRelevoManual(a,b,0).heredable,false);
});

test('EST-05 · la salida marcada Voz no se solapa con el modo automático',t=>{
  const centro=Math.SQRT1_2;
  const {dominante,otro,leer}=platosDeRelevo(t,centro,centro,[musica,voz]);
  assert.equal(leer().cruce,false);
  assert.equal(otro.paused,true);
  assert.equal(dominante.cargas,0);
  assert.equal(dominante.volume,.8);
});

test('EST-05 · detener o saltar durante la entrega no conserva audio saliente',t=>{
  const centro=Math.SQRT1_2;
  const {motor,dominante,otro,leer,reloj}=platosDeRelevo(t,centro,centro);
  motor.saltar(1);
  reloj(300);
  assert.equal(leer().indice,1);
  assert.equal(otro.paused,true);
  assert.equal(dominante.src,'/api/audio/c');
  motor.destruir();
  assert.equal(dominante.paused,true);
  assert.equal(otro.paused,true);
});
