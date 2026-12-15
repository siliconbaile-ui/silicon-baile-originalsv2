import {test} from 'node:test';
import assert from 'node:assert/strict';
import {chromium} from 'playwright-core';
import {join} from 'node:path';
import {resolverRpc} from './fixtures/rpc-local.js';

const carpeta=process.env.BITACORA_EVIDENCIA;
const origen='http://127.0.0.1:8797';
const rutas=['/orbital-radio','/','/agent-connect','/the-club','/podcast-factory','/a-la-carta','/episodios/episodio01',
  '/agent-connect/cola','/agent-connect/permisos','/agent-connect/sesiones','/startup-connect/agente','/startup-connect/capitulo','/startup-connect/conexiones',
  '/mis-conexiones','/solicitudes','/mi-startup-passport','/control','/control/directorio','/control/podcasts',
  '/meeting-studio','/continuidad','/radio-ops','/radio-ops/senal','/radio-ops/archivos','/radio-ops/contingencias',
  '/radio-ops/programas','/radio-ops/elevenlabs','/radio-ops/integraciones','/login','/register','/forgot-password','/reset-password','/mfa'];
const cuadro=p=>p.evaluate(()=>new Promise(fin=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>fin())))));

test('NAV-05 · Solicitudes conserva la segunda vista al completarse la consulta', {timeout:35000}, async t=>{
  const rpc = await resolverRpc('getMiRed');
  const browser = await chromium.launch({channel:'msedge'});
  t.after(()=>browser.close());
  const p = await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
  p.setDefaultTimeout(8500);
  let liberar;
  const consulta = new Promise(resolve=>{ liberar = resolve; });
  await p.route('**/*', async r=>{
    const url = new URL(r.request().url());
    if(url.origin!==origen)return r.abort();
    if(url.pathname===rpc.getMiRed)await consulta;
    return r.continue();
  });
  try {
    await p.goto(origen+'/solicitudes',{waitUntil:'domcontentloaded'});
    await p.getByText('Cargando tus conexiones…',{exact:true}).waitFor();
    const vista = p.getByRole('navigation',{name:'Páginas de contenido'});
    const siguiente = vista.getByRole('button',{name:'Siguiente vista'});
    const anterior = vista.getByRole('button',{name:'Vista anterior'});
    await siguiente.click();
    assert.equal(await vista.locator('span').textContent(), '2 / 2');
    const posicion = p.locator('#contenido');
    const yPrevia = await posicion.evaluate(el=>el.scrollTop);
    liberar();
    await p.getByText('No tienes solicitudes pendientes.',{exact:true}).waitFor();
    await cuadro(p);
    assert.equal(await vista.locator('span').textContent(), '2 / 2');
    assert.ok(await posicion.evaluate(el=>el.scrollTop) > yPrevia);
    if(carpeta)await p.screenshot({path:join(carpeta,'solicitudes-segunda-vista.png')});
    await anterior.click();
    assert.equal(await posicion.evaluate(el=>el.scrollTop), 0);
    assert.equal(await vista.locator('span').textContent(), '1 / 2');
    if(carpeta)await p.screenshot({path:join(carpeta,'solicitudes-regreso.png')});
  } finally {liberar();}
});

test('NAV-05 · navegación por actividad y documentos en una ventana',{timeout:360000},async t=>{
  const browser=await chromium.launch({channel:'msedge'});
  t.after(()=>browser.close());
  const p=await browser.newPage({viewport:{width:1366,height:768},reducedMotion:'reduce'});
  const errores=[];
  p.on('pageerror',e=>errores.push(e.message.slice(0,100)));
  p.setDefaultTimeout(8500);
  const acceso='http://127.0.0.1:8796';
  const episodios='http://127.0.0.1:8798';
  await p.route('**/*',r=>[origen,acceso,episodios].includes(new URL(r.request().url()).origin)?r.continue():r.abort());
  await p.goto(origen+rutas[0]);
  await p.locator('.sb-embarcar img').waitFor();
  await p.getByRole('button',{name:'Más secciones'}).click();
  const dialogo=p.getByRole('dialog');
  await dialogo.waitFor();
  const nombres=new Set();
  for(const boton of await dialogo.locator('.sb-familias button').all()){
    await boton.click();
    for(const nombre of await dialogo.locator('.sb-nav-item').allTextContents())nombres.add(nombre);
  }
  assert.equal(nombres.size,14);
  await p.keyboard.press('Escape');
  await dialogo.waitFor({state:'hidden'});
  for(const ruta of rutas){
    const base=ruta.startsWith('/episodios')?episodios:/^\/(login|register|forgot-password|reset-password|mfa)$/.test(ruta)?acceso:origen;
    const resp=await p.goto(base+ruta,{timeout:45000,waitUntil:'domcontentloaded'});
    await p.locator('.sb-shell,.sb-auth-viewport').first().waitFor();
    if (ruta==='/') await p.getByText('15 fichas aprobadas').waitFor();
    if (ruta==='/agent-connect') await p.locator('.lya-retrato img').evaluate(img=>img.decode());
    if (ruta==='/podcast-factory') {
      await p.getByLabel('Título del capítulo').fill('Borrador local');
      await p.getByLabel('Qué quieres contar').fill('Una estación entre la Tierra y la Luna');
      await p.getByRole('button',{name:'Continuar',exact:true}).click();
      await p.getByRole('button',{name:'Editar idea'}).click();
      assert.equal(await p.getByLabel('Título del capítulo').inputValue(),'Borrador local');
    }
    const real=new URL(p.url()).pathname;
    if (resp.status()!==200 || real!==ruta) console.log(ruta,resp.status(),real);
    const estados=[];
    for(const [width,height] of [[1366,768],[390,844],[320,568],[844,390]]){
      await p.setViewportSize({width,height});
      await cuadro(p);
      // SSR ya puede pintar la lista antes de que se hidrate el control de vistas.
      await p.waitForFunction(()=>{
        const panel=document.querySelector('.sb-content-pane,.sb-auth-viewport');
        return !panel || panel.scrollHeight<=panel.clientHeight+3 || panel.nextElementSibling?.matches('.sb-pasos');
      },undefined,{timeout:6000}).catch(()=>{}); // La aserción debajo registra ruta y tamaño.
      const estado=await p.evaluate(()=>{
        const raiz=document.scrollingElement;
        const dentro=document.querySelector('.sb-content-pane,.sb-auth-viewport');
        const alto=r=>r.scrollHeight-r.clientHeight;
        return {doc:[raiz.scrollWidth-innerWidth,raiz.scrollHeight-innerHeight],dx:dentro?dentro.scrollWidth-dentro.clientWidth:0,
          paginas:document.querySelector('.sb-pasos span')?.textContent || '-',
          sinControl:dentro && alto(dentro)>3 && !dentro.nextElementSibling, vista:document.querySelector('h1')?.textContent?.slice(0,22)};
      });
      if(estado.doc.some(d=>d>1) || estado.sinControl || estado.dx>3) errores.push({ruta,width,estado});
      estados.push(estado.paginas);
      if(carpeta && [1366,390].includes(width) && ['/','/agent-connect','/podcast-factory','/register','/a-la-carta','/the-club'].includes(ruta))
        await p.screenshot({path:join(carpeta,(ruta.slice(1)||'directorio')+width+'.png')});
      if(width===390 && estado.paginas!=='-'){
        const b=p.locator('.sb-pasos').getByRole('button',{name:'Siguiente'});
        if(await b.isEnabled()){
          await b.click();
          await cuadro(p);
          const anterior=p.locator('.sb-pasos').getByRole('button',{name:'Vista anterior'});
          try {
            await p.locator('.sb-pasos button[aria-label="Vista anterior"]:enabled').waitFor({timeout:2500});
            await anterior.click();
          } catch { errores.push(ruta+' sin vuelta'); }
        }
      }
    }
    console.log(ruta,estados.join(' '));
  }
  console.log(JSON.stringify(errores));
  assert.deepEqual(errores,[]);
});
