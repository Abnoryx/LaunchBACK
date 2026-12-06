/* Params tab: one control per DATA.params entry (slider, toggle, select, color, text, ease, levels, curves). Values autosave to db doc params/main ({by, values, at}); apply_params.py turns them into gen/runs/<run>/params_overrides.json */
(()=>{const P=DATA.params||[];const TX=DATA.tex||{lib:[],defs:[],targets:{},scenes:[]};let USES=[];if(!P.length){const t=document.querySelector('[data-t="params"]');if(t)t.style.display='none';return}
const pane=document.getElementById('p-params'),V={},base={};P.forEach(p=>{V[p.id]=JSON.parse(JSON.stringify(p.value));base[p.id]=JSON.stringify(p.default)});
let timer=null;const myId=()=>{try{return me}catch(e){return 'params'}};
const save=()=>{clearTimeout(timer);timer=setTimeout(()=>{if(typeof db!=='undefined'&&db){const ch={};P.forEach(p=>{if(JSON.stringify(V[p.id])!==base[p.id])ch[p.id]=V[p.id]});db.doc('params/main').set({by:myId(),values:ch,uses:USES,at:new Date().toISOString()})}},600);cnt()};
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
  addLib({f:file,n:'mine '+id,c:'new',th:th.toDataURL('image/jpeg',.7)});refreshLib();fillPick();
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
if(typeof db!=='undefined'&&db&&db.collection)try{db.collection('texlib').onSnapshot(s=>{s.docs.forEach(d=>{const x=d.data();if(x&&x.file&&!libBy[x.file]){addLib({f:x.file,n:'mine '+d.id,c:'new',th:x.data});refreshLib();fillPick()}})},()=>{})}catch(e){}
}
})();
