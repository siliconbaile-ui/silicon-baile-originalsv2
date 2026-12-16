import {test} from 'node:test';
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {chromium} from 'playwright-core';

const radio='http://127.0.0.1:8798/orbital-radio';
const fotos=process.env.VUELO_FOTOS;
test('ASC-01/02/03 · dos cápsulas, pausa, movimiento, altura y regreso', {timeout:240000},async t=>{
  const navegador=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']});
  t.after(()=>navegador.close());
  for(const [width,height,color,puerta] of [[390,844,'Azul','cowork'],[1440,900,'Roja','recepcion']]){
    const movil=width===390;
    const p=await navegador.newPage({viewport:{width,height},hasTouch:movil,reducedMotion:movil?'reduce':'no-preference'});
    const foto=n=>fotos&&p.screenshot({path:join(fotos,n+width+'.png')});
    const btn=name=>p.getByRole('button',{name,exact:true});
    const errores=[],salidas=[],red=[];
    p.on('pageerror',e=>{console.error(e.message);errores.push(e.message);});
    await p.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.origin!==new URL(radio).origin || /analytics|app-logs/.test(u.pathname))return r.abort();
      if(r.request().method()!=='GET')salidas.push(u.pathname);
      red.push(u.pathname);
      return r.continue();
    });
    await p.addInitScript(()=>{
      window.auto=[];
      navigator.mediaDevices.getUserMedia=async()=>{window.auto.push('micro');throw Error('rechazo');};
      HTMLMediaElement.prototype.play=async()=>{window.auto.push('audio');};
    });
    p.setDefaultTimeout(35000);
    await p.goto(radio);
    const embarcar=p.getByRole('link',{name:'Embarcar desde Valparaíso'});
    await embarcar.waitFor();
    await foto('radio');
    await embarcar.click();
    const eleccion=p.getByRole('button',{name:new RegExp(color)});
    await eleccion.waitFor();
    await p.locator('.sb-puerto').evaluate(img=>img.decode());
    await foto('terminal');
    assert.equal(await p.getByLabel('Entrar sin animación').isChecked(),movil);
    assert.ok(!red.some(x=>x.includes('/lift-')));
    if(movil){
      for(const [w,h] of [[320,568],[844,390],[390,844]]){
        await p.setViewportSize({width:w,height:h});
        await foto('compacto'+w);
        assert.deepEqual(await p.evaluate(()=>[document.documentElement.scrollHeight<=innerHeight+1,document.documentElement.scrollWidth<=innerWidth+1]),[true,true]);
      }
    }
    await eleccion.click();
    if(!movil) {
      await p.locator('.sb-ascenso[data-estado=listo]').waitFor();
      await p.locator('.sb-ascenso[data-tramo="2"]').waitFor();
      await btn('Pausar vuelo').click();
      const progreso=()=>p.locator('.sb-traza i').evaluate(el=>el.style.transform);
      const inicio=await progreso();
      await foto('puerto');
      await p.waitForTimeout(400);
      assert.equal(await progreso(),inicio);
      await btn('Reanudar vuelo').click();
      await p.locator('.sb-ascenso[data-tramo="4"]').waitFor();
      await foto('orbita');
    }
    const canvas=p.locator('canvas[data-paseo="'+puerta+'"]');
    await canvas.waitFor();
    await p.waitForFunction(()=>document.querySelector('canvas[data-paseo]')?.dataset.z);
    await foto('llegada');
    await btn('Flotar').click();
    await p.locator('canvas[data-flotando=true]').waitFor();
    await foto('vuelo');
    await btn('Aterrizar').click();
    const z=Number(await canvas.getAttribute('data-z'));
    if(movil){
      const b=await p.locator('.sb-palanca').boundingBox();
      const sesion=await p.context().newCDPSession(p);
      await sesion.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+4}]});
      await p.waitForFunction(z=>Number(document.querySelector('canvas[data-paseo]').dataset.z)<z-.3,z);
      await sesion.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
      await btn('Mapa 2D').click();
      await btn('Volver a 3D').click();
      const zAntes=Number(await canvas.getAttribute('data-z'));
      await btn('Ver salón').click();
      await p.locator('canvas[data-paseo]').waitFor({state:'detached'});
      await btn('Caminar').click();
      await canvas.waitFor();
      assert.equal(Number(await canvas.getAttribute('data-z')),zAntes);
    }else{
      await canvas.focus();
      await p.keyboard.down('w');
      await p.locator('canvas[data-cerca=esclusa]').waitFor();
      await p.keyboard.up('w');
      const pista=await canvas.getAttribute('data-z');
      await p.keyboard.press('e');
      await p.locator('canvas[data-baile=true]').waitFor();
      await p.getByRole('button',{name:/Parar/}).waitFor();
      await foto('baile');
      assert.equal(await canvas.getAttribute('data-z'),pista);
      await p.getByRole('button',{name:/Parar/}).click();
      await p.locator('canvas[data-baile=false]').waitFor();
      await p.getByRole('button',{name:/Bailar/}).click();
      await p.locator('canvas[data-baile=true]').waitFor();
      await btn('Pausar sala').click();
      const fijo=await canvas.getAttribute('data-z');
      await p.keyboard.down('w');
      await p.waitForTimeout(360);
      await p.keyboard.up('w');
      assert.equal(await canvas.getAttribute('data-z'),fijo);
      await btn('Continuar paseo').click();
      await canvas.focus();
      await p.keyboard.down('w');
      await p.locator('canvas[data-baile=false]').waitFor();
      await p.locator('canvas[data-cerca=mesa]').waitFor();
      await p.keyboard.up('w');
      await foto('consola');
      await p.keyboard.press('e');
      await p.getByRole('dialog',{name:'Mi mezcla privada'}).waitFor();
      await btn('Cerrar').click();
    }
    await p.getByRole('link',{name:'Volver al observatorio'}).click();
    await p.getByRole('link',{name:'Volver a Orbital Radio'}).click();
    await embarcar.waitFor();
    assert.deepEqual(await p.evaluate(()=>window.auto),[]);
    assert.deepEqual(errores,[]);
    assert.deepEqual(salidas,[]);
    await p.close();
  }
});

test('ASC-02 · sin WebGL se llega al mapa sin micrófono ni registro', {timeout:55000},async t=>{
  const navegador=await chromium.launch({channel:'msedge',args:['--disable-webgl']});
  t.after(()=>navegador.close());
  const p=await navegador.newPage({viewport:{width:390,height:844},reducedMotion:'no-preference'});
  await p.route('**/*',r=>new URL(r.request().url()).origin===new URL(radio).origin&&r.request().method()==='GET'?r.continue():r.abort());
  await p.goto(radio+'#ascenso');
  await p.getByRole('button',{name:/Roja/}).click();
  await p.getByRole('button',{name:'Ir a Recepción'}).click();
  await p.locator('.sbo[data-vista=plano]').waitFor();
  await p.getByRole('button',{name:/03 Crear/}).click();
  await p.getByRole('button',{name:'Mi toma'}).waitFor();
});
