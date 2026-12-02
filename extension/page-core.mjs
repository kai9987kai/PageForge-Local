import {validate} from './model.mjs';
export function createBridge(doc,win){
  const supported='h1,h2,h3,h4,h5,h6,p,span,div,main,section,article,header,footer,aside,figure,figcaption,ul,ol,li,blockquote,pre,code,strong,em,small';
  const ignored='form,input,select,textarea,button,[contenteditable],[role="textbox"],[role="combobox"],[role="dialog"],iframe,script,style,nav,a,[role="link"],[role="button"],[aria-hidden="true"]';
  const ids=new WeakMap(), nodes=new Map(), history=[];
  let index=0;
  const allowed=e=>e?.isConnected&&e.ownerDocument===doc&&e.namespaceURI==='http://www.w3.org/1999/xhtml'&&!e.localName.includes('-')&&e.matches(supported)&&!e.closest(ignored);
  function key(e){ if(!ids.has(e)){ids.set(e,'n'+(++index));nodes.set(ids.get(e),e);}return ids.get(e);}
  function lookup(id){const e=nodes.get(id);if(!allowed(e))throw Error('This element is stale or no longer editable. Scan again.');return e;}
  function short(s){return (s||'').replace(/\s+/g,' ').trim().slice(0,75);}
  function path(e){
    const out=[];
    while(e?.parentElement&&out.length<10){
      const tag=e.localName;
      const i=[...e.parentElement.children].filter(x=>x.localName===tag).indexOf(e)+1;
      out.unshift(tag+':nth-of-type('+i+')'); if(e.parentElement===doc.body){out.unshift('body');break;}
      e=e.parentElement;
    }
    return out.join(' > ');
  }
  function label(e){return short([...e.childNodes].filter(n=>n.nodeType===3).map(n=>n.nodeValue).join(' '))||short(e.getAttribute('aria-label'))||short(e.id)||'<'+e.localName+'>';}
  function token(e){return {path:path(e),label:label(e),tag:e.localName};}
  function scan(){
    for(const [id,e] of nodes)if(!e.isConnected)nodes.delete(id);
    const candidates=[...doc.querySelectorAll(supported)].filter(allowed).slice(0,180);
    return {targets:candidates.map(e=>({id:key(e),tag:e.localName,label:label(e)})),undo:history.length};
  }
  function inspect(id) {
    const e=lookup(id), s=win.getComputedStyle(e);
    const styles=Object.fromEntries(['color','background-color','font-size','font-weight','padding','margin','display','border-radius','text-align'].map(k=>[k,s.getPropertyValue(k)]));
    return {...token(e),styles};
  }
  function apply(p){
    validate(p);const e=lookup(p.id), mark=token(e), beforeParent=e.parentElement;
    if(!p.guard||p.guard.path!==mark.path||p.guard.label!==mark.label||p.guard.tag!==mark.tag)throw Error('Page changed after preview. Inspect and preview again.');
    let undo;
    if(p.op==='style'||p.op==='hide'){
      const styles=p.op==='hide'?{'display':'none'}:p.styles;
      if(p.op==='style'&&Object.entries(styles).some(([k,v])=>!win.CSS.supports(k,v)))throw Error('Chrome does not recognise one of those CSS values.');
      const before=Object.entries(styles).map(([k])=>[k,e.style.getPropertyValue(k),e.style.getPropertyPriority(k)]);
      for(const [k,v] of Object.entries(styles))e.style.setProperty(k,v,p.op==='hide'?'important':'');
      const after=before.map(([k])=>[k,e.style.getPropertyValue(k),e.style.getPropertyPriority(k)]);
      undo=()=>{
        if(!e.isConnected||after.some(([k,v,a])=>e.style.getPropertyValue(k)!==v||e.style.getPropertyPriority(k)!==a))throw Error('The page changed this style; undo was stopped.');
        for(const [k,v,a] of before)v?e.style.setProperty(k,v,a):e.style.removeProperty(k);
      };
    }else if(p.op==='text'){
      if(e.childNodes.length>1||e.firstChild&&e.firstChild.nodeType!==3)throw Error('Pick a text-only element so nested markup is preserved.');
      const hadNode=e.firstChild, old=hadNode?.nodeValue;
      if(hadNode)hadNode.nodeValue=p.value;else e.append(doc.createTextNode(p.value));
      const after=e.firstChild;
      undo=()=>{if(!e.isConnected||e.childNodes.length!==1||e.firstChild!==after||after.nodeValue!==p.value)throw Error('The page changed this text; undo was stopped.');
        if(hadNode)after.nodeValue=old;else after.remove();};
    }else if(p.op==='insert'){
      if(!beforeParent||!['body','main','section','article','div','header','footer','aside','li','blockquote','figure','ul','ol'].includes(beforeParent.localName))throw Error('Pick an element inside a normal content container.');
      const list=['ul','ol'].includes(beforeParent.localName);
      if(list!==(p.tag==='li'))throw Error('Do not insert non-list content in a list or list items outside a list.');
      const made=doc.createElement(p.tag);made.textContent=p.value;e.after(made);
      undo=()=>{if(made.parentElement!==beforeParent||made.textContent!==p.value||made.children.length)throw Error('The inserted element changed; undo was stopped.');made.remove();};
    }else if(p.op==='move'){
      const adjacent=p.direction==='up'?e.previousElementSibling:e.nextElementSibling;
      if(!allowed(adjacent)||adjacent.parentElement!==beforeParent)throw Error('There is no editable sibling in that direction.');
      const oldNext=e.nextSibling;
      if(p.direction==='up')adjacent.before(e);else adjacent.after(e);
      const newNext=e.nextSibling;
      undo=()=>{if(e.parentElement!==beforeParent||e.nextSibling!==newNext||oldNext&&oldNext.parentNode!==beforeParent)throw Error('The page reordered this element; undo was stopped.');beforeParent.insertBefore(e,oldNext);};
    }
    history.push(undo);if(history.length>40)history.shift();
    return {applied:true,undo:history.length,selector:mark.path};
  }
  return (action,payload={})=>{
    if(action==='scan')return scan();
    if(action==='inspect')return inspect(payload.id);
    if(action==='apply')return apply(payload);
    if(action==='undo'){
      if(!history.length)throw Error('Nothing to undo in this page.');
      history.at(-1)();history.pop();return {undone:true,undo:history.length};
    }
    throw Error('Unknown editor action.');
  };
}
