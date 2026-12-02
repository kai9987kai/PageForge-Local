import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {setTimeout as delay} from 'node:timers/promises';
import {createBridge} from '../extension/page-core.mjs';
const require=createRequire(import.meta.url);
const {JSDOM}=require(process.env.PAGEFORGE_JSDOM||'jsdom');
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const ui=new JSDOM(read('../extension/panel.html'),{url:'https://extension.test/'});
const page=new JSDOM(read('../demo/index.html'),{url:'https://page.test/'});
const w=page.window;
const bridge=createBridge(w.document,w);
let docId='fixture-v1', injected=false, tabId=4, onSwitch;
Object.assign(globalThis,{document:ui.window.document,Option:ui.window.Option,chrome:{
  tabs:{query:async()=>[{id:tabId}],onActivated:{addListener:fn=>{onSwitch=fn;}}},
  scripting:{executeScript:async({target,files,args})=>{
    assert.equal(target.tabId,tabId);
    if(target.documentIds?.[0]&&target.documentIds[0]!==docId)throw Error('No matching document. Scan again.');
    if(files){assert.deepEqual(files,['bridge.js']);injected=true;return [{documentId:docId}];}
    assert(injected);
    try{return [{documentId:docId,result:{ok:true,data:bridge(...args)}}];}
    catch(e){return [{documentId:docId,result:{ok:false,error:e.message}}];}
  }}
}});
await import('../extension/panel.mjs');
const $=id=>document.getElementById(id);
const tick=()=>delay(0);
await tick();
assert($('target').options.length>2,'Opening the panel scans the tab by default');
$('filter').value='not on this site';
$('filter').dispatchEvent(new ui.window.Event('input'));
assert.match($('target').options[0].text,/Clear the filter/);
$('scan').click();await tick();
assert.equal($('filter').value,'');
assert($('target').options.length>2);
$('target').value=[...$('target').options].find(x=>x.text.includes('A page you can reshape')).value;
$('target').dispatchEvent(new ui.window.Event('change'));await tick();
assert.match($('computed').textContent,/font-size/);
$('prompt').value='rename heading to "UI test"';
$('preview').click();await tick();
assert.match($('status').textContent,/Preview ready/);
assert.equal(w.document.querySelector('h1').textContent,'A page you can reshape');
$('apply').click();await tick();
assert.equal(w.document.querySelector('h1').textContent,'UI test');
assert.equal($('export').disabled,false);
$('undo').click();await tick();
assert.equal(w.document.querySelector('h1').textContent,'A page you can reshape');
$('preview').click();await tick();
docId='fixture-v2';$('apply').click();await tick();
assert.match($('status').textContent,/No matching document/);
assert.equal(w.document.querySelector('h1').textContent,'A page you can reshape');
tabId=5;onSwitch();assert($('apply').disabled);
ui.window.close();page.window.close();
console.log('Panel smoke passed with mocked Chrome API: scan, target, preview, apply, undo, and navigation handling.');
