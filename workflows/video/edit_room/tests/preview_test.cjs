// Live preview test: node preview_test.cjs <page.html> -> canvas renders, changes when a texture control changes
const {chromium}=require('playwright');const path=require('path');
const page_=path.resolve(process.argv[2]);let fails=0;const log=[];
const ok=(c,m)=>{log.push((c?'PASS ':'FAIL ')+m);if(!c)fails++};
const STUB=cfg=>`window.__cfg=${JSON.stringify(cfg)};(()=>{const cfg=window.__cfg,docs={},cbs={};window.__docs=docs;
 const mk=(c,id)=>({id,exists:true,data:()=>JSON.parse(JSON.stringify(docs[c+'/'+id]))});
 for(const k in (cfg.init||{}))docs[k]=cfg.init[k];
 window.claude={use:async(n)=>{if(n==='comments')return{canSendToClaude:async()=>cfg.cmState||'available',anchorFor:async()=>({path:'x',x:0,y:0}),sendToClaude:async t=>{(window.__sent=window.__sent||[]).push(t);return{threadId:'t',commentId:'c'}}};if(n!=='db')return null;if(cfg.dbLate)await new Promise(r=>setTimeout(r,cfg.dbLate));return{doc:p=>({set:async b=>{docs[p]=JSON.parse(JSON.stringify(b));const [c,id]=p.split('/');setTimeout(()=>(cbs[c]||[]).forEach(f=>f({docs:[mk(c,id)]})),cfg.echo||250)},onSnapshot:()=>{}}),
  collection:c=>({onSnapshot:f=>{(cbs[c]=cbs[c]||[]).push(f);const snap0=JSON.parse(JSON.stringify(cfg.init||{}));setTimeout(()=>f({docs:Object.keys(snap0).filter(k=>k.startsWith(c+'/')).map(k=>({id:k.split('/')[1],exists:true,data:()=>JSON.parse(JSON.stringify(snap0[k]))}))}),cfg.delay||300)}})}}}})();`;
async function open(b,vp,cfg){const pg=await b.newPage({viewport:vp});pg.errs=[];pg.on('pageerror',e=>pg.errs.push(String(e)));await pg.addInitScript(STUB(cfg||{}));
 await pg.route('**/fonts.googleapis.com/**',r=>r.fulfill({status:200,body:''}));await pg.goto('file://'+page_);await pg.waitForFunction(()=>document.getElementById('vid').readyState>=2,null,{timeout:20000});await pg.waitForTimeout(700);return pg}
(async()=>{const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required','--allow-file-access-from-files']});const pg=await open(b,{width:1280,height:900});
 await pg.click('[data-t=tex]');await pg.waitForTimeout(1500);
 pg.on('console',m=>{if(m.type()==='error')console.log('console:',m.text())});await pg.evaluate(()=>{window.addEventListener('unhandledrejection',e=>console.error('rej '+e.reason))});
 const sig=()=>pg.evaluate(()=>{const c=document.querySelector('#p-tex canvas');const d=c.getContext('2d').getImageData(0,0,360,640).data;let s=0,nz=0;for(let i=0;i<d.length;i+=4){s=(s+d[i]*(i%13+1))%1e9;if(d[i+3])nz++}return [s,nz]});
 const a=await sig();ok(a[1]>100,'preview canvas drawn (non-empty samples '+a[1]+')');
 await pg.selectOption('#p-tex .pvbox select >> nth=0','S1');await pg.waitForTimeout(800);const s1=await sig();
 await pg.screenshot({path:'/tmp/preview_S1.png'});
 await pg.selectOption('#p-tex .tadd:has(button) select >> nth=2','tex_tl_grunge_223.jpg');await pg.click('#p-tex >> text=+ Add texture');await pg.waitForTimeout(1200);const c=await sig();ok(c[0]!==s1[0],'adding a texture changes the preview');
 const r=pg.locator('#p-tex details[open] .prow',{hasText:'Size X'}).locator('input[type=number]');await r.fill('30');await r.dispatchEvent('change');await pg.waitForTimeout(1200);const d=await sig();ok(d[0]!==c[0],'size change repaints the preview');
 await pg.screenshot({path:'/tmp/preview_S1b.png'});
 ok(pg.errs.length===0,'no page errors '+pg.errs.join(';'));console.log(log.join('\n'));console.log(fails?'FAILED':'ALL PASSED');await b.close();process.exit(fails?1:0)})();
