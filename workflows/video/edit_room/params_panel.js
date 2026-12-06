/* Params tab: one control per DATA.params entry (slider, toggle, select, color, text, ease, levels, curves). Values autosave to db doc params/main ({by, values, at}); apply_params.py turns them into gen/runs/<run>/params_overrides.json */
(()=>{const P=DATA.params||[];const TX=DATA.tex||{lib:[],defs:[],targets:{},scenes:[]};let USES=[];if(!P.length){const t=document.querySelector('[data-t="params"]');if(t)t.style.display='none';return}
const pane=document.getElementById('p-params'),V={},base={};P.forEach(p=>{V[p.id]=JSON.parse(JSON.stringify(p.value));base[p.id]=JSON.stringify(p.default)});
let timer=null;const myId=()=>{try{return me}catch(e){return 'params'}};
const save=()=>{clearTimeout(timer);timer=setTimeout(()=>{if(typeof db!=='undefined'&&db){const ch={};P.forEach(p=>{if(JSON.stringify(V[p.id])!==base[p.id])ch[p.id]=V[p.id]});db.doc('params/main').set({by:myId(),values:ch,uses:USES,at:new Date().toISOString()})}},600);cnt();(window.__previews||[]).forEach(f=>f())};
const cnt=()=>{const n=P.filter(p=>JSON.stringify(V[p.id])!==base[p.id]).length;const e=document.getElementById('pcount');if(e)e.textContent=n+' changed'};
const el=(t,a,c)=>{const e=document.createElement(t);if(a)Object.assign(e,a);(c||[]).forEach(x=>e.append(x));return e};
const ctl={
slider(p){const r=el('input',{type:'range',min:p.lo,max:p.hi,step:p.step,value:V[p.id]}),n=el('input',{type:'number',min:p.lo,max:p.hi,step:p.step,value:V[p.id]});const set=v=>{V[p.id]=+v;r.value=n.value=v;save()};r.oninput=()=>set(r.value);n.onchange=()=>set(n.value);return el('div',{className:'pr'},[r,n])},
toggle(p){const c=el('input',{type:'checkbox',checked:!!V[p.id]});c.onchange=()=>{V[p.id]=c.checked;save()};return c},
select(p){const s=el('select',{},p.choices.map(c=>el('option',{value:c,textContent:c.replace('_',' ').toLowerCase()})));s.value=V[p.id];s.onchange=()=>{V[p.id]=s.value;save()};return s},
color(p){const c=el('input',{type:'color',value:V[p.id]});c.oninput=()=>{V[p.id]=c.value;save()};return c},
text(p){const c=el('input',{type:'text',value:V[p.id]});c.oninput=()=>{V[p.id]=c.value;save()};return c},
ease(p){const row=el('div',{className:'pr'});V[p.id].forEach((v,i)=>{const n=el('input',{type:'number',min:0,max:1,step:.01,value:v});n.onchange=()=>{V[p.id][i]=+n.value;save()};row.append(n)});return row},
levels(p){ // AE Levels: histogram, input black / gamma / white handles, output black / white
 const W=260,H=70,cv=el('canvas',{width:W*2,height:(H+22)*2});cv.style.cssText='width:'+W+'px;height:'+(H+22)+'px;touch-action:none;background:#0d0d10;border-radius:6px';const g=cv.getContext('2d');g.scale(2,2);const h=p.hist||[];
 const x=v=>6+v/255*(W-12);const draw=()=>{const L=V[p.id];g.clearRect(0,0,W,H+22);g.fillStyle='#55555f';h.forEach((v,i)=>{const bw=(W-12)/h.length;g.fillRect(6+i*bw,H-v*(H-6),bw+.5,v*(H-6))});
  const gx=x(L.ib+(L.iw-L.ib)*Math.pow(.5,1/Math.max(.1,L.ga)));const tri=(px,c)=>{g.fillStyle=c;g.strokeStyle='#888';g.beginPath();g.moveTo(px,H+2);g.lineTo(px-6,H+16);g.lineTo(px+6,H+16);g.closePath();g.fill();g.stroke()};
  tri(x(L.ib),'#000');tri(gx,'#888');tri(x(L.iw),'#fff')};
 let drag=null;const val=e=>{const r=cv.getBoundingClientRect();return Math.max(0,Math.min(255,(e.clientX-r.left-6)/(r.width-12)*255))};
 cv.onpointerdown=e=>{const L=V[p.id],v=val(e),gx=L.ib+(L.iw-L.ib)*Math.pow(.5,1/Math.max(.1,L.ga));const d=[['ib',Math.abs(v-L.ib)],['ga',Math.abs(v-gx)],['iw',Math.abs(v-L.iw)]].sort((a,b)=>a[1]-b[1])[0][0];drag=d;cv.setPointerCapture(e.pointerId);mv(e)};
 const mv=e=>{if(!drag)return;const L=V[p.id],v=val(e);if(drag==='ib')L.ib=Math.round(Math.min(v,L.iw-2));else if(drag==='iw')L.iw=Math.round(Math.max(v,L.ib+2));else{const f=Math.max(.02,Math.min(.98,(v-L.ib)/(L.iw-L.ib)));L.ga=+Math.max(.1,Math.min(9.99,Math.log(.5)/Math.log(f))).toFixed(2)}draw();upd();save()};
 cv.onpointermove=mv;cv.onpointerup=()=>{drag=null};
 const f={};const num=(k,lo,hi,st)=>{const n=el('input',{type:'number',min:lo,max:hi,step:st,value:V[p.id][k]});n.onchange=()=>{V[p.id][k]=+n.value;draw();upd();save()};f[k]=n;return el('label',{className:'lv'},[k==='ib'?'in black':k==='iw'?'in white':k==='ga'?'gamma':k==='ob'?'out black':'out white',n])};
 const upd=()=>{for(const k in f)f[k].value=V[p.id][k]};
 const box=el('div',{className:'lvbox'},[cv,el('div',{className:'lvrow'},[num('ib',0,254,1),num('ga',.1,9.99,.01),num('iw',1,255,1),num('ob',0,254,1),num('ow',1,255,1)])]);draw();return box},
curves(p){ // AE Curves (RGB): click empty space to add a point, drag to move, double-click to remove; endpoints stay
 const S=200,cv=el('canvas',{width:S*2,height:S*2});cv.style.cssText='width:'+S+'px;height:'+S+'px;touch-action:none;background:#0d0d10;border-radius:6px';const g=cv.getContext('2d');g.scale(2,2);
 const pts=()=>V[p.id].pts;const px=v=>6+v/255*(S-12),py=v=>S-6-v/255*(S-12);
 const draw=()=>{g.clearRect(0,0,S,S);g.strokeStyle='#2d2d36';for(let i=0;i<=4;i++){g.beginPath();g.moveTo(px(i*63.75),6);g.lineTo(px(i*63.75),S-6);g.moveTo(6,py(i*63.75));g.lineTo(S-6,py(i*63.75));g.stroke()}
  const q=[...pts()].sort((a,b)=>a[0]-b[0]);g.strokeStyle='#ededf2';g.beginPath();q.forEach((a,i)=>i?g.lineTo(px(a[0]),py(a[1])):g.moveTo(px(a[0]),py(a[1])));g.stroke();g.fillStyle='#ededf2';q.forEach(a=>{g.beginPath();g.arc(px(a[0]),py(a[1]),4,0,7);g.fill()})};
 const pos=e=>{const r=cv.getBoundingClientRect();return[Math.max(0,Math.min(255,Math.round((e.clientX-r.left-6)/(r.width-12)*255))),Math.max(0,Math.min(255,Math.round(255-(e.clientY-r.top-6)/(r.height-12)*255)))]};
 let di=-1;cv.onpointerdown=e=>{const [x,y]=pos(e),a=pts();di=a.findIndex(q=>Math.hypot(q[0]-x,q[1]-y)<14);if(di<0){a.push([x,y]);di=a.length-1;save()}cv.setPointerCapture(e.pointerId);draw()};
 cv.onpointermove=e=>{if(di<0)return;const a=pts(),[x,y]=pos(e);if(di<2&&(a[di][0]===0||a[di][0]===255))a[di][1]=y;else a[di]=[x,y];draw();save()};cv.onpointerup=()=>{di=-1};
 cv.ondblclick=e=>{const [x,y]=pos(e),a=pts(),i=a.findIndex(q=>Math.hypot(q[0]-x,q[1]-y)<14);if(i>1){a.splice(i,1);draw();save()}};
 const rs=el('button',{type:'button',textContent:'reset curve',className:'lvreset'});rs.onclick=()=>{V[p.id]={pts:[[0,0],[255,255]]};draw();save()};draw();return el('div',{className:'lvbox'},[cv,rs])}};
const q=el('input',{type:'search',placeholder:'Search every parameter…',className:'psearch'}),head=el('div',{className:'phead'},[q,el('span',{id:'pcount',textContent:'0 changed'})]);
const groups={};P.forEach(p=>(groups[p.group]=groups[p.group]||[]).push(p));
const body=el('div');Object.keys(groups).forEach(gn=>{const d=el('details',{className:'pg'},[el('summary',{textContent:gn+' ('+groups[gn].length+')'})]);groups[gn].forEach(p=>{const row=el('div',{className:'prow'},[el('label',{textContent:p.label}),ctl[p.type](p)]);row.dataset.s=(gn+' '+p.label).toLowerCase();const rs=el('button',{type:'button',className:'prst',textContent:'↺',title:'reset to default'});rs.onclick=()=>{V[p.id]=JSON.parse(base[p.id]);row.replaceWith(mk(p));save()};row.append(rs);d.append(row)});body.append(d)});
const mk=p=>{const row=el('div',{className:'prow'},[el('label',{textContent:p.label}),ctl[p.type](p)]);row.dataset.s=(p.group+' '+p.label).toLowerCase();const rs=el('button',{type:'button',className:'prst',textContent:'↺'});rs.onclick=()=>{V[p.id]=JSON.parse(base[p.id]);row.replaceWith(mk(p));save()};row.append(rs);return row};
q.oninput=()=>{const s=q.value.toLowerCase();body.querySelectorAll('.prow').forEach(r=>r.style.display=r.dataset.s.includes(s)?'':'none');body.querySelectorAll('details').forEach(d=>{d.open=!!s&&[...d.querySelectorAll('.prow')].some(r=>r.style.display!=='none')})};
pane.append(head,body);cnt();
window.__paramsLoad=vals=>{let ch=false;for(const k in vals)if(k in V&&JSON.stringify(V[k])!==JSON.stringify(vals[k])){V[k]=vals[k];ch=true}if(ch){body.textContent='';Object.keys(groups).forEach(gn=>{const d=el('details',{className:'pg'},[el('summary',{textContent:gn+' ('+groups[gn].length+')'})]);groups[gn].forEach(p=>d.append(mk(p)));body.append(d)});cnt()}};

/* ---- Textures tab: library + add a texture to any background / text / asset, with every control of a texture use ---- */
const tp=document.getElementById('p-tex');if(tp){
const libBy={};const addLib=l=>{libBy[l.f]=l};TX.lib.forEach(addLib);
const lib=el('div',{className:'tlib'});const refreshLib=()=>{lib.textContent='';Object.values(libBy).forEach(l=>lib.append(el('div',{className:'tcard',title:l.f+' ('+l.c+')'},[el('img',{src:l.th,alt:l.n}),el('b',{textContent:l.n}),el('i',{textContent:l.c})])))};refreshLib();
const up=el('input',{type:'file',accept:'image/*'});up.onchange=()=>{const f=up.files[0];if(!f)return;const im=new Image();im.onload=()=>{const s=Math.min(1,1280/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=im.width*s;c.height=im.height*s;c.getContext('2d').drawImage(im,0,0,c.width,c.height);
  const id=f.name.replace(/\.[^.]+$/,'').toLowerCase().replace(/[^a-z0-9]+/g,'_').slice(0,32),file='tex_user_'+id+'.jpg';const th=document.createElement('canvas');th.width=140;th.height=Math.round(140*c.height/c.width);th.getContext('2d').drawImage(c,0,0,th.width,th.height);
  addLib({f:file,n:'mine '+id,c:'new',th:th.toDataURL('image/jpeg',.7),big:c.toDataURL('image/jpeg',.8)});refreshLib();fillPick();
  if(typeof db!=='undefined'&&db)db.doc('texlib/'+id).set({file,name:f.name,data:c.toDataURL('image/jpeg',.82),by:myId(),at:new Date().toISOString()});
  note.textContent=f.name+' added as '+file+' (run gen/tex_sync.py to pull it into the repo library before rendering)'};im.src=URL.createObjectURL(f)};
const note=el('p',{className:'tnote'});
const selS=el('select'),selT=el('select'),selX=el('select');TX.scenes.forEach(s=>selS.append(el('option',{value:s,textContent:s})));
const fillT=()=>{selT.textContent='';(TX.targets[selS.value]||[]).forEach(o=>selT.append(el('option',{value:o.t,textContent:o.l})))};selS.onchange=fillT;fillT();
const fillPick=()=>{const v=selX.value;selX.textContent='';Object.values(libBy).forEach(l=>selX.append(el('option',{value:l.f,textContent:l.n+' ('+l.c+')'})));if(v)selX.value=v};fillPick();
const list=el('div',{className:'tuses'});
const addUse=(u,fresh)=>{ // defaults come from DATA.tex.defs (the same list tex.py registers for Opus's uses)
 const lb=libBy[u.tex]||{c:'neutral'};TX.defs.forEach(d=>{const id=u.id+'.'+d.key;if(P.some(p=>p.id===id))return;
  const dv=d.key==='file'?u.tex:d.key==='blend'?({dark:'SCREEN',light:'MULTIPLY'}[lb.c]||'OVERLAY'):d.key==='curves'?{pts:[[0,0],[255,255]]}:d.key==='scale'?200:d.default;
  const q={id,label:d.label,group:'Added: '+u.id,type:d.type,default:dv,value:dv,lo:d.lo,hi:d.hi,step:d.step,choices:d.key==='file'?Object.keys(libBy):d.choices};P.push(q);V[id]=JSON.parse(JSON.stringify(dv));base[id]=JSON.stringify(dv)});
 const box=el('details',{className:'pg',open:!!fresh},[el('summary',{textContent:u.id+' - '+u.scene+' / '+(TX.targets[u.scene]||[]).find(o=>String(o.t)===String(u.target))?.l+' / '+u.tex})]);
 TX.defs.forEach(d=>box.append(mk(P.find(p=>p.id===u.id+'.'+d.key))));
 const del=el('button',{type:'button',textContent:'remove this texture',className:'lvreset'});del.onclick=()=>{USES=USES.filter(x=>x.id!==u.id);box.remove();P.splice(0,P.length,...P.filter(p=>!p.id.startsWith(u.id+'.')));for(const k in V)if(k.startsWith(u.id+'.')){delete V[k];delete base[k]}save()};box.append(del);list.append(box)};
const add=el('button',{type:'button',textContent:'+ Add texture',className:'lvreset'});add.onclick=()=>{let k=1;while(USES.some(x=>x.id===selS.value+'.u'+k))k++;const u={id:selS.value+'.u'+k,scene:selS.value,target:selT.value==='bg'?'bg':+selT.value,tex:selX.value};USES.push(u);addUse(u,true);save()};
tp.append(el('h4',{textContent:'Texture library'}),lib,el('label',{className:'tnote',textContent:'Upload your own: '},[up]),note,el('h4',{textContent:'Add a texture'}),el('div',{className:'tadd'},[selS,selT,selX,add]),el('h4',{textContent:'Textures you added (full controls)'}),list,el('p',{className:'tnote',textContent:'Textures Opus placed are in the Params tab (search "tex" or the scene name) and have the same controls, including swapping the file or switching them off.'}));
USES.forEach(u=>addUse(u));
const prevLoad=window.__paramsLoad;window.__textures=us=>{(us||[]).forEach(u=>{if(!USES.some(x=>x.id===u.id)){USES.push(u);addUse(u)}})};
if(typeof db!=='undefined'&&db&&db.collection)try{db.collection('texlib').onSnapshot(s=>{s.docs.forEach(d=>{const x=d.data();if(x&&x.file&&!libBy[x.file]){addLib({f:x.file,n:'mine '+d.id,c:'new',th:x.data,big:x.data});refreshLib();fillPick()}})},()=>{})}catch(e){}

/* ---- live preview v2: the scene clips S1-S5 are packed clips from gen/lab_plates.py (left = untextured frame, right = label map: 0 bg, 16 content, 32+16j layer j); the textures are composited per pixel over the PLAYING video, in sync, as you edit ---- */
const PL=TX.plates&&TX.plates.scenes?TX.plates:null;
const imgs={},loadImg=src=>imgs[src]||(imgs[src]=new Promise(r=>{const i=new Image();i.crossOrigin='anonymous';i.onload=()=>r(i);i.onerror=()=>r(null);i.src=src}));
const lut=pts=>{const q=[...pts].sort((a,b)=>a[0]-b[0]),L=new Uint8ClampedArray(256);for(let x=0;x<256;x++){let i=0;while(i<q.length-2&&x>q[i+1][0])i++;const a=q[i],b=q[i+1],f=b[0]===a[0]?0:(x-a[0])/(b[0]-a[0]);L[x]=Math.max(0,Math.min(255,a[1]+(b[1]-a[1])*Math.max(0,Math.min(1,f))))}return L};
const texCache={};const tex=(file,pts)=>{const k=file+JSON.stringify(pts);if(texCache[k])return texCache[k];const l=libBy[file];if(!l)return null;return texCache[k]=loadImg(l.big||l.th).then(im=>{if(!im)return null;const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);const d=g.getImageData(0,0,c.width,c.height),u=lut(pts),a=d.data;for(let i=0;i<a.length;i+=4){const y=u[Math.round(.299*a[i]+.587*a[i+1]+.114*a[i+2])];a[i]=a[i+1]=a[i+2]=y}g.putImageData(d,0,0);return c})};
const useList=()=>{const out=[],seen={};P.forEach(p=>{const m=/^(S\d+)\.(bg|fg\d+|u\d+)\.file$/.exec(p.id);if(!m||seen[p.id])return;seen[p.id]=1;const pre=p.id.slice(0,-5),g=k=>V[pre+'.'+k];let target=m[2]==='bg'?'bg':m[2][0]==='f'?+m[2].slice(2):(USES.find(u=>u.id===pre)||{}).target;if(target===undefined)return;
 out.push({scene:m[1],target,on:g('on')!==false,file:g('file'),blend:g('blend'),curves:(g('curves')||{pts:[[0,0],[255,255]]}).pts,sx:g('scale'),sy:g('scale_y')||g('scale'),px:g('pos_x')||0,py:g('pos_y')||0,rot:g('rot')||0,animate:!!g('animate'),step:g('step')||6,seed:g('seed')||1})});return out};
window.__useList=useList;window.__tex=tex;window.__libBy=libBy;
const vidEl=document.getElementById('vid'),stageEl=document.getElementById('stage'),PW=360,PH=640,PN=PW*PH;
const MODES=['MULTIPLY','SCREEN','OVERLAY','LIGHTEN','DARKEN','SOFT_LIGHT','HARD_LIGHT'];
const bf={MULTIPLY:(b,t)=>b*t/255,SCREEN:(b,t)=>255-(255-b)*(255-t)/255,LIGHTEN:(b,t)=>Math.max(b,t),DARKEN:(b,t)=>Math.min(b,t),
 OVERLAY:(b,t)=>b<128?2*b*t/255:255-2*(255-b)*(255-t)/255,HARD_LIGHT:(b,t)=>t<128?2*b*t/255:255-2*(255-b)*(255-t)/255,
 SOFT_LIGHT:(b,t)=>{b/=255;t/=255;const d=b<=.25?((16*b-12)*b+4)*b:Math.sqrt(b);return 255*(t<=.5?b-(1-2*t)*b*(1-b):b+(2*t-1)*(d-b))}};
const blLut={},bl=m=>blLut[m]||(blLut[m]=(()=>{const f=bf[m]||bf.MULTIPLY,L=new Uint8ClampedArray(65536);for(let b=0;b<256;b++)for(let t=0;t<256;t++)L[b<<8|t]=f(b,t);return L})());
const rng=seed=>{let s=seed*9301+49297;return()=>{s=(s*9301+49297)%233280;return s/233280-.5}};   // same generator as gen/tex.py::_rng, so the poses match the render
const poses=u=>{const a=[{x:u.px,y:u.py,r:u.rot}];if(u.animate){const r=rng(u.seed);for(let n=1;n<4;n++){const x=u.px+r()*70,y=u.py+r()*70,rr=u.rot+r()*8;a.push({x,y,r:rr})}}return a};
const rcache=new Map();const raster=async(u,p)=>{const t=await tex(u.file,u.curves);if(!t)return null;const k=[u.file,JSON.stringify(u.curves),u.sx,u.sy,p.x,p.y,p.r].join('|');if(rcache.has(k))return rcache.get(k);
 const c=document.createElement('canvas');c.width=PW;c.height=PH;const g=c.getContext('2d',{willReadFrequently:true}),s=PW/1080;g.translate(PW/2+p.x*s,PH/2+p.y*s);g.rotate(p.r*Math.PI/180);g.scale(1920/t.width*u.sx/100*s,1280/t.height*u.sy/100*s);g.drawImage(t,-t.width/2,-t.height/2);
 const d=g.getImageData(0,0,PW,PH).data,gr=new Uint8Array(PN);let cov=null;for(let i=0;i<PN;i++){gr[i]=d[i*4];if(d[i*4+3]<128){(cov=cov||new Uint8Array(PN).fill(1))[i]=0}}
 if(rcache.size>240)rcache.clear();const o={gr,cov};rcache.set(k,o);return o};
if(PL){const st=document.createElement('style');st.textContent='.txcv{position:absolute;inset:0;width:100%;height:100%;display:none;pointer-events:none;border-radius:inherit}.stage.tx .txcv{display:block}.stage.tx video{opacity:0!important}.txchip{position:absolute;top:8px;right:8px;z-index:3;font:600 11px/1 system-ui,sans-serif;color:#fff;background:#000a;border:1px solid #fff3;border-radius:99px;padding:7px 10px;display:none;cursor:pointer}.stage.tx .txchip{display:block}.txchip.off{opacity:.65}';document.head.append(st);
 const cv=el('canvas',{width:PW,height:PH,className:'txcv'}),chip=el('button',{type:'button',className:'txchip',textContent:'Textures on'});vidEl.after(cv);stageEl.append(chip);
 const gw=document.createElement('canvas');gw.width=2*PW;gw.height=PH;const gx=gw.getContext('2d',{willReadFrequently:true}),cx=cv.getContext('2d'),out=cx.createImageData(PW,PH);
 let show=true,dirty=true,busy=false,ver=0,lastKey='',cur={s:null,regions:{}};['click','pointerdown'].forEach(e=>chip.addEventListener(e,ev=>ev.stopPropagation()));
 chip.addEventListener('click',()=>{show=!show;chip.textContent=show?'Textures on':'Textures off';chip.classList.toggle('off',!show);lastKey=''});
 (window.__previews=window.__previews||[]).push(()=>{dirty=true});
 const sceneNow=()=>{const u=vidEl.getAttribute('src')||'';for(const s in PL.scenes)if(PL.scenes[s].url===u)return s;return null};
 const rebuild=async S=>{const sc=PL.scenes[S],reg={};for(const u of useList().filter(u=>u.scene===S&&u.on)){const code=u.target==='bg'||(sc.bgLayers||[]).includes(u.target)?0:sc.codes[String(u.target)];if(code===undefined)continue;
   const rs=[];for(const p of poses(u))rs.push(await raster(u,p));if(rs.some(x=>!x))continue;(reg[code]=reg[code]||[]).push({lut:bl(u.blend),rs,step:Math.max(1,u.step)})}cur.regions=reg;ver++};
 const frame=()=>{requestAnimationFrame(frame);const S=sceneNow();stageEl.classList.toggle('tx',!!S);if(!S)return;
  if(cur.s!==S){cur.s=S;cur.regions={};dirty=true;lastKey=''}
  if(dirty&&!busy){dirty=false;busy=true;rebuild(S).catch(e=>console.error('preview '+e)).finally(()=>{busy=false})}
  if(vidEl.readyState<2)return;const k=Math.round(vidEl.currentTime*PL.scenes[S].fps),key=S+'|'+k+'|'+ver+'|'+show;if(key===lastKey)return;lastKey=key;
  gx.drawImage(vidEl,0,0,2*PW,PH);const d=gx.getImageData(0,0,2*PW,PH).data,o=out.data,act={};
  if(show)for(const c in cur.regions)act[c]=cur.regions[c].map(t=>{const r=t.rs[Math.floor(k/t.step)%t.rs.length];return{lut:t.lut,gr:r.gr,cov:r.cov}});
  for(let y=0,p=0;y<PH;y++){const row=y*2*PW*4;for(let x=0;x<PW;x++,p++){const i=row+x*4,v=d[row+(PW+x)*4],c=(v+8)>>4;let r=d[i],g=d[i+1],b=d[i+2];
    const L=Math.abs(v-(c<<4))<=5?act[c<<4]:null;if(L)for(let j=0;j<L.length;j++){const t=L[j];if(t.cov&&!t.cov[p])continue;const tv=t.gr[p];r=t.lut[r<<8|tv];g=t.lut[g<<8|tv];b=t.lut[b<<8|tv]}
    const q=p*4;o[q]=r;o[q+1]=g;o[q+2]=b;o[q+3]=255}}
  cx.putImageData(out,0,0)};
 requestAnimationFrame(frame);window.__txState=()=>({scene:sceneNow(),regions:Object.keys(cur.regions),ver,show})}

}
})();
