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
// Textures tab test: node tex_test.cjs <page.html> -> library shown, add a texture to a layer, edit size/displacement, saved to params/main {values, uses}
(async()=>{const b=await chromium.launch({args:['--autoplay-policy=no-user-gesture-required']});const pg=await open(b,{width:1280,height:900});
 await pg.click('[data-t=tex]');await pg.waitForTimeout(300);
 ok(await pg.locator('#p-tex .tcard').count()>=8,'library cards: '+await pg.locator('#p-tex .tcard').count());
 const sels=pg.locator('#p-tex .tadd:has(button) select');await sels.nth(0).selectOption('S2');await pg.waitForTimeout(100);
 const opts=await sels.nth(1).locator('option').allTextContents();ok(opts[0]==='Background'&&opts.length>3,'targets listed for S2: '+opts.length);
 await sels.nth(1).selectOption({index:2});await sels.nth(2).selectOption({index:1});
 await pg.click('#p-tex >> text=+ Add texture');await pg.waitForTimeout(900);
 let d=await pg.evaluate(()=>window.__docs['params/main']);ok(d&&d.uses&&d.uses.length===1&&d.uses[0].id==='S2.u1','use saved: '+JSON.stringify(d&&d.uses));
 const row=pg.locator('#p-tex details[open] .prow',{hasText:'Size X'}).locator('input[type=number]');await row.fill('333');await row.dispatchEvent('change');
 const dr=pg.locator('#p-tex details[open] .prow',{hasText:'Displacement vertical'}).locator('input[type=number]');await dr.fill('7');await dr.dispatchEvent('change');await pg.waitForTimeout(900);
 d=await pg.evaluate(()=>window.__docs['params/main']);ok(d.values['S2.u1.scale']===333&&d.values['S2.u1.disp_y']===7,'size + vertical displacement saved: '+JSON.stringify(d.values));
 const nctl=await pg.locator('#p-tex details[open] .prow').count();ok(nctl>=14,'controls per added texture: '+nctl);
 await pg.click('#p-tex >> text=remove this texture');await pg.waitForTimeout(900);
 d=await pg.evaluate(()=>window.__docs['params/main']);ok(d.uses.length===0,'remove clears the use');
 ok(pg.errs.length===0,'no page errors '+pg.errs.join(';'));
 console.log(log.join('\n'));console.log(fails?'FAILED':'ALL PASSED');await b.close();process.exit(fails?1:0)})();
