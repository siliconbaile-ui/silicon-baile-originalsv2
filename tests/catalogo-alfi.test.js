import test from 'node:test';
import assert from 'node:assert/strict';
import { recorrerOriginales, importarOriginal, tipoOriginal } from '../src/lib/catalogo-eleven.js';

test('recorre páginas y conserva variantes con el mismo título', async () => {
 const calls=[];
 const r=await recorrerOriginales(async c=>{calls.push(c); return c ? {assets:[{asset_id:'b',name:'Igual.mp3',mime_type:'audio/mpeg',content_url:'https://b'}]} : {assets:[{asset_id:'a',name:'Igual.mp3',mime_type:'audio/mpeg',content_url:'https://a'}],has_more:true,next_cursor:'dos'};});
 assert.deepEqual(calls,[undefined,'dos']); assert.equal(r.items.length,2);
});
test('un cursor repetido falla explícitamente en lugar de declarar todo importado', async()=>{
 await assert.rejects(recorrerOriginales(async()=>({assets:[],has_more:true,next_cursor:'uno'})),/incompleto/);
});
test('separa vídeo, muestras de voz e inversión del banco musical',()=>{
 assert.equal(tipoOriginal('SB001_LYA_referencia.wav','audio/wav'),'referencia');
 assert.equal(tipoOriginal('SiliconBaile_Especial_Inversion_B2Bytes.mp3','audio/mpeg'),'referencia');
 assert.equal(tipoOriginal('SiliconBaile_Seal_001.mp3','audio/mpeg'),'musica');
 assert.equal(tipoOriginal('Entre_Dos_MASTER.mp3','audio/mpeg'),'podcast');
 assert.equal(tipoOriginal('SB001.mp4','video/mp4'),'video');
});
const asset={id:'source-a',nombre:'SiliconBaile.wav',mime:'audio/wav',tipo:'musica',url:'https://original.test'};
const tablaMock=()=>({rows:[],async filter(q){return this.rows.filter(r=>q.sha256 ? r.sha256===q.sha256 : (r.eleven_asset_ids||[]).includes(q.eleven_asset_ids.$in[0]));},async create(r){const saved={id:'audio-1',...r};this.rows.push(saved);return saved;},async update(id,p){Object.assign(this.rows.find(r=>r.id===id),p);}});
test('el original mantiene MIME, permanece privado y no se duplica por otro nombre',async()=>{
 const tabla=tablaMock();let uploads=0;
 const deps={tabla,actor:'ensayo',descargar:async()=>new Response(new Uint8Array([82,73,70,70]),{headers:{'content-type':'audio/wav'}}),subir:async f=>{uploads++;assert.equal(f.type,'audio/wav');return{file_uri:'mp/prueba/original.wav'};}};
 const r=await importarOriginal({...deps,asset});assert.equal(r.duplicado,false);
 await importarOriginal({...deps,asset:{...asset,id:'source-b',nombre:'Otra.wav'}});
 assert.equal(uploads,1); assert.equal(tabla.rows.length,1);
 assert.equal(tabla.rows[0].en_catalogo,false);assert.equal(tabla.rows[0].derechos,'sin_verificar');
 assert.deepEqual(tabla.rows[0].eleven_asset_ids,['source-a','source-b']);
});
test('no sube una imagen de previsualización como vídeo ni registra una descarga fallida',async()=>{
 const tabla=tablaMock(); const subir=async()=>assert.fail('no debe subir');
 await assert.rejects(importarOriginal({asset,tabla,subir,descargar:async()=>new Response('',{status:403})}),/403/);
 await assert.rejects(importarOriginal({asset:{...asset,mime:'video/mp4'},tabla,subir,descargar:async()=>new Response('png',{headers:{'content-type':'image/png'}})}),/tipo/);
 assert.equal(tabla.rows.length,0);
});
test('sin URL original no usa previews como sustituto',async()=>{
 await assert.rejects(importarOriginal({asset:{...asset,url:undefined},tabla:tablaMock()}),/original/);
});
test('un duplicado privado recupera acceso desde la mezcla sin cambiar derechos ni publicar',async()=>{
 const tabla=tablaMock();
 const bytes=new Uint8Array([1,2,3]);
 const sha256=[...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');
 tabla.rows.push({id:'existente',sha256,coleccion:'Otra colección',en_catalogo:false,derechos:'sin_verificar'});
 await importarOriginal({asset,tabla,descargar:async()=>new Response(bytes),subir:async()=>assert.fail('no debe volver a subir')});
 assert.equal(tabla.rows[0].coleccion,'DJ Astroturista · Ensayo privado V6');
 assert.equal(tabla.rows[0].en_catalogo,false);assert.equal(tabla.rows[0].derechos,'sin_verificar');
});

