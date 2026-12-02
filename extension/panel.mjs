import {plan} from './model.mjs';
const $=id=>document.getElementById(id);
const state={ctx:null,targets:[],target:'',pending:null,last:null,undo:0,busy:false};
const message=(s,bad=false)=>{$('status').textContent=s;$('status').classList.toggle('bad',bad);};
const actions=()=>{
  $('scan').disabled=state.busy;
  $('preview').disabled=state.busy||!state.ctx;
  $('apply').disabled=state.busy||!state.pending;
  $('undo').disabled=state.busy||!state.undo;
  $('export').disabled=state.busy||!state.last;
};
const resetPreview=()=>{state.pending=null;$('preview-data').textContent='No staged change.';actions();};
function err(e){return /Cannot access|not allowed|Missing host|Extension manifest/i.test(e.message)?'Activate PageForge from its toolbar icon on a regular web page, then scan again.':e.message;}
const current=async()=>{const [tab]=await chrome.tabs.query({active:true,currentWindow:true});if(!tab?.id)throw Error('No active tab.');return tab.id;};
function invoke(action,payload){
  try{
    if(typeof globalThis.__pageforgeBridge!=='function')throw Error('The page has changed. Scan again.');
    return {ok:true,data:globalThis.__pageforgeBridge(action,payload)};
  }catch(e){return {ok:false,error:String(e.message||e)};}
}
async function page(action,payload,ctx){
  if(await current()!==ctx.tabId)throw Error('The active tab has changed. Switch back or scan the new page.');
  const target={tabId:ctx.tabId};if(ctx.documentId)target.documentIds=[ctx.documentId];
  const [response]=await chrome.scripting.executeScript({target,world:'ISOLATED',func:invoke,args:[action,payload]});
  if(!response?.result?.ok)throw Error(response?.result?.error||'No response from the page. Scan again.');
  return {data:response.result.data,documentId:response.documentId};
}
function renderTargets(){
  const f=$('filter').value.toLowerCase().trim();
  const items=state.targets.filter(x=>(x.tag+' '+x.label).toLowerCase().includes(f));
  const empty=!state.ctx?'Scan a page first':state.targets.length?'Clear the filter to see elements':'No editable elements found';
  const list=$('target');list.replaceChildren(new Option(items.length?'Choose an element':empty,''));
  for(const e of items)list.add(new Option('<'+e.tag+'> '+e.label,e.id));
  if(items.some(x=>x.id===state.target))list.value=state.target;else if(state.target){state.target='';resetPreview();}
}
async function scan(){
  resetPreview();state.last=null;$('computed').textContent='Select an element.';
  $('filter').value='';
  const old=state.ctx;
  state.ctx=null; state.undo=0; state.targets=[];
  try{
    const tabId=await current();
    await chrome.scripting.executeScript({target:{tabId},world:'ISOLATED',files:['bridge.js']});
    const {data,documentId}=await page('scan',{}, {tabId});
    if(!documentId)throw Error('Chrome did not identify the page document.');
    state.ctx={tabId,documentId};state.undo=data.undo;state.targets=data.targets;
    if(old?.documentId!==documentId)state.target='';
    message(data.targets.length?'Pick an element to inspect or edit.':'No supported elements found on this page.');
  }finally{renderTargets();}
}
async function inspect(){
  if(!state.target||!state.ctx){$('computed').textContent='Select an element.';return null;}
  const {data}=await page('inspect',{id:state.target},state.ctx);
  $('computed').textContent=JSON.stringify(data,null,2);
  return data;
}
async function preview(){
  resetPreview();
  const target=state.targets.find(x=>x.id===state.target);
  const result=plan($('prompt').value,target,$('mode').value);
  if(result.error)throw Error(result.error);
  const observed=await inspect();if(!observed)throw Error('Pick an element first.');
  if(result.inspect){$('computed').parentElement.open=true;message('Computed styles refreshed.');return;}
  const guard={path:observed.path,label:observed.label,tag:observed.tag};
  const patch=result.patch; const old=patch.op==='style'?Object.fromEntries(Object.keys(patch.styles).filter(k=>k in observed.styles).map(k=>[k,observed.styles[k]])):patch.op==='hide'?{display:observed.styles.display}:patch.op==='text'?observed.label:null;
  state.pending={patch,guard,context:state.ctx};
  $('preview-data').textContent=JSON.stringify({target:observed.path,element:observed.label,before:old,proposed:patch,router:result.confidence===null?'CSS mode':{route:result.intent,score:result.confidence}},null,2);
  message('Preview ready. The page has not changed.');
}
async function apply(){
  if(!state.pending)return;
  const {patch,guard,context}=state.pending;
  const {data}=await page('apply',{...patch,guard},context);
  state.undo=data.undo;state.last={format:'pageforge-patch/v1',selector:data.selector,operation:patch.op,...Object.fromEntries(Object.entries(patch).filter(([k])=>!['id','op'].includes(k)))};
  state.pending=null;
  $('preview-data').textContent=JSON.stringify(state.last,null,2);
  message('Applied locally. Undo or export the patch below.');
  await inspect().catch(()=>{});
}
async function undo(){
  resetPreview();const {data}=await page('undo',{},state.ctx);state.undo=data.undo;state.last=null;
  await inspect().catch(()=>{});message('Last change undone.');
}
function exportPatch(){
  if(!state.last)return;
  const file=new Blob([JSON.stringify(state.last,null,2)+'\n'],{type:'application/json'});
  const url=URL.createObjectURL(file), link=document.createElement('a');
  link.href=url;link.download='pageforge-patch.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  message('Exported a local JSON file.');
}
function run(fn){return async()=>{if(state.busy)return;state.busy=true;actions();try{await fn();}catch(e){message(err(e),true);}finally{state.busy=false;actions();}};}
$('scan').onclick=run(scan);$('preview').onclick=run(preview);$('apply').onclick=run(apply);$('undo').onclick=run(undo);$('export').onclick=exportPatch;
$('target').onchange=run(async()=>{state.target=$('target').value;resetPreview();await inspect();});
$('filter').oninput=renderTargets;$('mode').onchange=resetPreview;$('prompt').oninput=resetPreview;
for(const button of document.querySelectorAll('[data-prompt]'))button.onclick=()=>{$('mode').value='prompt';$('prompt').value=button.dataset.prompt;resetPreview();$('prompt').focus();};
chrome.tabs.onActivated.addListener(()=>{resetPreview();if(state.ctx)message('Tab switched. Click the PageForge toolbar icon on this tab, then scan.');});
const initialScan=run(scan)();
