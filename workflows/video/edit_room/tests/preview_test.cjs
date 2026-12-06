// Live preview v2 test: node preview_test.cjs <page.html> -> the overlay canvas sits on the stage, follows the PLAYING video, repaints when a texture control changes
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
(async()=>{const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required','--allow-file-access-from-files']});const pg=await open(b,{width:1100,height:900});
 pg.on('console',m=>{if(m.type()==='error')console.log('console:',m.text())});
 await pg.click('.ri >> nth=2');await pg.waitForFunction(()=>window.__txState&&window.__txState().scene==='S2',null,{timeout:15000}).catch(()=>{});
 const st=await pg.evaluate(()=>window.__txState());ok(st.scene==='S2','tapping the S2 thumbnail selects the packed clip (no dropdown): '+JSON.stringify(st));
 const box=await pg.evaluate(()=>{const s=document.getElementById('stage').getBoundingClientRect(),c=document.querySelector('.txcv').getBoundingClientRect(),v=document.getElementById('vid').getBoundingClientRect();return{s:[s.x,s.y,s.width,s.height].map(Math.round),c:[c.x,c.y,c.width,c.height].map(Math.round),v:[v.x,v.y,v.width,v.height].map(Math.round),disp:getComputedStyle(document.querySelector('.txcv')).display}});
 ok(box.disp==='block'&&box.c.join()===box.s.join(),'overlay canvas sits exactly on the video stage '+JSON.stringify(box));
 const sig=()=>pg.evaluate(()=>{const c=document.querySelector('.txcv');const d=c.getContext('2d').getImageData(0,0,360,640).data;let s=0,nz=0;for(let i=0;i<d.length;i+=4){s=(s+d[i]*(i%13+1)+d[i+1]*7+d[i+2]*3)%1e9;if(d[i]<250||d[i+1]<250||d[i+2]<250)nz++}return [s,nz]});
 const a=await sig();ok(a[1]>500,'overlay shows the scene frame, not blank ('+a[1]+' non-white px)');
 await pg.screenshot({path:'/tmp/preview_S2_plain.png'});
 await pg.evaluate(()=>{const v=document.getElementById('vid');v.currentTime=0.2});await pg.waitForTimeout(500);const t0=await sig();
 await pg.evaluate(()=>{const v=document.getElementById('vid');v.currentTime=1.2});await pg.waitForTimeout(500);const t1=await sig();ok(t0[0]!==t1[0],'overlay follows the video when scrubbing');
 await pg.evaluate(()=>{const v=document.getElementById('vid');v.currentTime=0;v.play()});await pg.waitForTimeout(250);const p1=await sig();await pg.waitForTimeout(450);const p2=await sig();ok(p1[0]!==p2[0],'overlay animates while the video plays');
 await pg.evaluate(()=>document.getElementById('vid').pause());await pg.evaluate(()=>{document.getElementById('vid').currentTime=0.9});await pg.waitForTimeout(500);const base=await sig();
 await pg.click('[data-t=tex]');await pg.waitForTimeout(500);
 await pg.selectOption('#p-tex .tadd:has(button) select >> nth=0','S2');await pg.selectOption('#p-tex .tadd:has(button) select >> nth=1','bg');await pg.selectOption('#p-tex .tadd:has(button) select >> nth=2','tex_tl_grunge_223.jpg');await pg.click('#p-tex >> text=+ Add texture');await pg.waitForTimeout(1500);
 const c=await sig();ok(c[0]!==base[0],'adding a background texture repaints the playing video');
 await pg.screenshot({path:'/tmp/preview_S2_bg.png'});
 await pg.click('.txchip');await pg.waitForTimeout(500);const off=await sig();ok(off[0]!==c[0],'Textures-off chip changes the frame (untextured)');await pg.click('.txchip');await pg.waitForTimeout(500);const on=await sig();ok(on[0]===c[0],'Textures-on chip restores it');
 const r=pg.locator('#p-tex details[open] .prow',{hasText:'Size X'}).locator('input[type=number]');await r.fill('30');await r.dispatchEvent('change');await pg.waitForTimeout(1500);const d=await sig();ok(d[0]!==c[0],'size change repaints the video live');
 ok(pg.errs.length===0,'no page errors '+pg.errs.join(';'));console.log(log.join('\n'));console.log(fails?'FAILED':'ALL PASSED');await b.close();process.exit(fails?1:0)})();
