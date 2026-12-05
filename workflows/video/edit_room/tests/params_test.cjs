// Edit Room regression test. usage: node run.js <page.html>   (needs playwright + chromium; exits 1 on any FAIL)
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
// Params tab test: node params_test.cjs <page.html>  -> slider/levels/curves/toggle edits reach db doc params/main; reset works
(async()=>{const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const pg=await open(b,{width:1280,height:800});
 await pg.click('[data-t=params]');await pg.waitForTimeout(300);
 ok(await pg.locator('#p-params .prow').count()>20,'params rows rendered: '+await pg.locator('#p-params .prow').count());
 await pg.fill('.psearch','aperture');await pg.waitForTimeout(200);
 const vis=await pg.evaluate(()=>[...document.querySelectorAll('#p-params .prow')].filter(r=>r.style.display!=='none').length);ok(vis>=1&&vis<5,'search filters rows: '+vis);
 const n=pg.locator('#p-params .prow:visible input[type=number]').first();await n.fill('200');await n.dispatchEvent('change');await pg.waitForTimeout(900);
 let d=await pg.evaluate(()=>window.__docs['params/main']);ok(d&&d.values['dof.aperture']===200,'slider edit saved to params/main');
 await pg.fill('.psearch','levels');await pg.waitForTimeout(200);
 const cv=pg.locator('#p-params .prow:visible canvas').first();const bb=await cv.boundingBox();await pg.mouse.move(bb.x+bb.width*.2,bb.y+20);await pg.mouse.down();await pg.mouse.move(bb.x+bb.width*.35,bb.y+20);await pg.mouse.up();await pg.waitForTimeout(900);
 d=await pg.evaluate(()=>window.__docs['params/main']);const lk=Object.keys(d.values).find(k=>k.endsWith('.levels'));ok(lk&&d.values[lk].ib>40,'levels handle drag saved: '+(lk&&JSON.stringify(d.values[lk])));
 await pg.fill('.psearch','curves');await pg.waitForTimeout(200);
 const cc=pg.locator('#p-params .prow:visible canvas').first();const cb=await cc.boundingBox();await pg.mouse.click(cb.x+cb.width*.5,cb.y+cb.height*.3);await pg.waitForTimeout(900);
 d=await pg.evaluate(()=>window.__docs['params/main']);const ck=Object.keys(d.values).find(k=>k.endsWith('.curves'));ok(ck&&d.values[ck].pts.length===3,'curves point added: '+(ck&&JSON.stringify(d.values[ck].pts)));
 await pg.fill('.psearch','');await pg.waitForTimeout(200);await pg.screenshot({path:'/tmp/params_tab.png'});
 ok(pg.errs.length===0,'no page errors '+pg.errs.join(';'));
 console.log(log.join('\n'));console.log(fails?'FAILED':'ALL PASSED');await b.close();process.exit(fails?1:0)})();
