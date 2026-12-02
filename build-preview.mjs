import {readFileSync,writeFileSync} from 'node:fs';
const take=p=>readFileSync(new URL(p,import.meta.url),'utf8');
const plain=s=>s.replace(/^import .*?;\n/gm,'').replace(/^export /gm,'');
const escape=s=>s.replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const panel=take('extension/panel.html').split('<body>')[1].split('<script')[0];
const mount=`
const frame=document.querySelector('iframe');
function start(){
  const fixtureBridge=createBridge(frame.contentDocument,frame.contentWindow);
  globalThis.chrome={tabs:{query:async()=>[{id:1}],onActivated:{addListener:()=>{}}},scripting:{executeScript:async({files,args})=>{
    if(files)return [{documentId:'sandbox'}];
    try{return [{documentId:'sandbox',result:{ok:true,data:fixtureBridge(...args)}}];}
    catch(e){return [{documentId:'sandbox',result:{ok:false,error:e.message}}];}
  }}};
  ${plain(take('extension/panel.mjs'))}
  $('status').textContent='Preview only: edits affect the practice page, not your browser tabs.';
  $('scan').click();
}
if(frame.contentDocument?.getElementById('headline'))start();
else frame.addEventListener('load',start,{once:true});
`;
const css=take('extension/panel.css')+'\n'+
  '.demo-layout{display:grid;grid-template-columns:minmax(300px,400px) minmax(0,1fr);min-height:100vh}.demo-layout iframe{display:block;width:100%;height:100%;min-height:650px;border:0;background:white}.preview-label{display:block;margin:12px 16px;color:#9bf0d1;font-weight:650}@media(max-width:650px){.demo-layout{display:flex;flex-direction:column}.demo-layout iframe{height:450px;min-height:450px;order:-1}}';
writeFileSync(new URL('demo/interactive-preview.html',import.meta.url),
  '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>PageForge Local interactive preview</title><style>'+css+'</style><body><div class="demo-layout"><div><strong class="preview-label">Interactive preview · practice page only</strong>'+panel+'</div><iframe title="Practice page" sandbox="allow-same-origin" srcdoc="'+escape(take('demo/index.html'))+'"></iframe></div><script>'+plain(take('extension/model.mjs'))+plain(take('extension/page-core.mjs'))+mount+'</script></body></html>');
