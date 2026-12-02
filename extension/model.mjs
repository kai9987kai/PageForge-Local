export const tags = ['p','h2','h3','span','div','strong','em','small','li'];
const corpus = {
  inspect:['inspect this element','show current styles','read computed properties','show me the page structure','inspect selected heading','what is this element'],
  text:['rename title to','replace headline with','rewrite the paragraph','set heading text to','change text to','edit the copy','rename heading to','update label text'],
  style:['turn headline purple','change color to red','make the text blue','make heading bigger','set font size to 24px','change background to white','make this bold','add more padding','give this rounded corners','style this element'],
  hide:['hide this section','hide selected item','make this invisible','hide banner','remove from view','hide this'],
  insert:['insert a paragraph','add a heading','append a paragraph','insert an element','add a text block','append a new heading'],
  move:['move up','move down','move this up','shift down','reorder this item','move section down'],
  unsupported:['run javascript','click purchase button','submit this form','find my password','send this elsewhere','log in to my account','go to another website','download the file','modify all pages','show session cookies','change script','delete everything','make it']
};
const words = s => (s.toLowerCase().replace(/"[^"]*"|“[^”]*”|'[^']*'/g,' ').match(/[a-z]+|\d+/g)||[]).slice(0,64);
const vocab = [...new Set(Object.values(corpus).flat().flatMap(words))];
const dict = new Map(vocab.map((w,i)=>[w,i]));
const labels = Object.keys(corpus);
const vector = s => [...new Set(words(s))].filter(w=>dict.has(w)).map(w=>dict.get(w));
const weights = labels.map(()=>new Float64Array(vocab.length+1));
const training = labels.flatMap((l,k)=>corpus[l].map(s=>[vector(s),k]));
function scores(x){
  let z=weights.map(w=>w[0]+x.reduce((sum,i)=>sum+w[i+1],0));
  const max=Math.max(...z);z=z.map(n=>Math.exp(n-max));const sum=z.reduce((a,b)=>a+b,0);
  return z.map(n=>n/sum);
}
for(let step=0;step<260;step++){
  for(const [x,y] of training){
    const p=scores(x);
    weights.forEach((w,k)=>{const d=.055*((k===y?1:0)-p[k]);w[0]+=d;for(const i of x)w[i+1]+=d;});
  }
}
export function classify(input){
  const x=vector(input); const ranked=scores(x).map((p,i)=>({p,intent:labels[i]})).sort((a,b)=>b.p-a.p);
  const best=ranked[0];
  return {intent:x.length&&best.p>=.36 ? best.intent:'unsupported',confidence:Number(best.p.toFixed(3)),margin:Number((best.p-ranked[1].p).toFixed(3))};
}
const length = /^(?:0|(?:\d{1,3}(?:\.\d{1,2})?)(?:px|rem|em|%))$/;
const color = /^(?:#[\da-f]{3}(?:[\da-f]{1}|[\da-f]{3}|[\da-f]{5})?|[a-z]{3,22}|rgba?\([\d.,% /]{3,30}\)|hsla?\([\d.,% /-]{3,34}\))$/i;
function validStyle(property,value){
  if(typeof value!=='string'||value.length>64||/!|[{};\\]|url\s*\(/i.test(value))return false;
  if(['color','background-color','border-color'].includes(property))return color.test(value);
  if(['font-size','padding','margin','border-radius','border-width','gap','letter-spacing','max-width','width'].includes(property))return value.split(' ').every(v=>length.test(v)) && value.split(' ').length<=4;
  if(property==='font-weight')return /^(normal|bold|[1-9]00)$/.test(value);
  if(property==='text-align')return /^(left|right|center|justify|start|end)$/.test(value);
  if(property==='border-style')return /^(none|solid|dashed|dotted)$/.test(value);
  return false;
}
export function parseStyles(input){
  if(typeof input!=='string'||input.length>640)throw Error('Enter up to 640 characters of CSS declarations.');
  const out=Object.create(null);
  for(const item of input.split(';').filter(x=>x.trim())){
    const j=item.indexOf(':');if(j<0)throw Error('Use property: value.');
    const key=item.slice(0,j).trim().toLowerCase(), value=item.slice(j+1).trim().toLowerCase();
    if(!validStyle(key,value))throw Error('Unsupported CSS property or value: '+key);
    out[key]=value;
  }
  if(!Object.keys(out).length||Object.keys(out).length>8)throw Error('Enter 1 to 8 supported properties.');
  return {...out};
}
export function validate(p){
  if(!p||typeof p!=='object'||typeof p.id!=='string'||!/^n[1-9]\d{0,7}$/.test(p.id))throw Error('Pick an element first.');
  switch(p.op){
    case 'text': case 'insert':
      if(typeof p.value!=='string'||p.value.length<1||p.value.length>500)throw Error('Enter 1 to 500 characters of plain text.');
      if(p.op==='insert'&&!tags.includes(p.tag))throw Error('Unsupported HTML element.');
      break;
    case 'style':
      if(!p.styles||typeof p.styles!=='object'||Array.isArray(p.styles))throw Error('No styles found.');
      if(Object.keys(p.styles).length===0||Object.keys(p.styles).length>8||Object.entries(p.styles).some(([k,v])=>!validStyle(k,v)))throw Error('Style contains an unsupported property or value.');
      break;
    case 'hide': break;
    case 'move': if(!['up','down'].includes(p.direction))throw Error('Move up or down only.');break;
    default: throw Error('Unsupported action.');
  }
  return p;
}
function styleFrom(input){
  const v=input.toLowerCase();
  if(v.includes(':')) return parseStyles(input);
  const out={};
  const size=v.match(/(?:font(?: size)?|text|size).*?\b(\d{1,3}(?:\.\d+)?)\s*(px|rem|em|%)/);
  if(size)out['font-size']=size[1]+size[2];
  const pad=v.match(/\b(padding|margin|gap|border-radius)\s*(?:to|of)?\s*(\d+(?:\.\d+)?(?:px|rem|em|%))/);
  if(pad)out[pad[1]]=pad[2];
  if(/\bbold\b/.test(v))out['font-weight']='bold';
  if(/\bcenter(?:ed)?\b/.test(v))out['text-align']='center';
  const c=v.match(/(?:#[\da-f]{3,8}\b|\b(?:black|white|navy|purple|rebeccapurple|red|green|blue|teal|orange|yellow|pink|gray|grey|transparent|tomato|coral|indigo|gold|lime)\b)/);
  if(c)out[/\bbackground\b/.test(v)?'background-color':'color']=c[0];
  if(!Object.keys(out).length)throw Error('Specify a supported color or size, or use CSS mode.');
  return out;
}
export function plan(input,target,mode='prompt'){
  input=String(input).trim();
  if(input.length>640) return {error:'Keep requests under 640 characters.'};
  const intent=mode==='css'?{intent:'style',confidence:null,margin:null}:classify(input);
  try{
    if(intent.intent==='unsupported'||/\b(?:javascript|password|cookie|buy now|purchase|submit|send to)\b/i.test(input.replace(/"[^"]*"|“[^”]*”|'[^']*'/g,'')))throw Error('That request is outside the local editor. Try an example or CSS mode.');
    if(intent.intent==='inspect')return {...intent,inspect:true};
    if(!target)throw Error('Pick an element first.');
    const q=input.match(/"([^"]*)"|“([^”]*)”|'([^']*)'/);
    const value=q?.slice(1).find(x=>x!==undefined);
    const id=target.id;
    const op=intent.intent;
    let patch={op,id};
    if(op==='style')patch.styles=mode==='css'?parseStyles(input):styleFrom(input);
    if(op==='text'||op==='insert'){
      if(!value)throw Error('Put the exact new text inside quotation marks.');
      patch.value=value;
    }
    if(op==='insert')patch.tag=/\b(?:heading|h2)\b/i.test(input)?'h2':/\b(?:span|inline)\b/i.test(input)?'span':'p';
    if(op==='move') patch.direction=/\bdown\b/i.test(input)?'down':/\bup\b/i.test(input)?'up':'';
    return {...intent,patch:validate(patch)};
  }catch(e){return {...intent,error:e.message};}
}
