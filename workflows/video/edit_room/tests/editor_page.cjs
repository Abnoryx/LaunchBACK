// Edit mode page test. usage: node edit_room/tests/editor_page.cjs <out dir>/index.html
// The fixture lab is (re)built in <out dir> on every run with build_editor.py, so the current editor/ files are tested; the
// staged project + pack are made once in <out dir>_src (render.mjs --pack) and reused.
// Serves <out dir> over http (as the artifact host would), stubs the artifact db/comments like run.cjs, and checks the
// phone (390x664) and desktop (1280x800) layouts. Exits 1 on any FAIL.
const { chromium } = require('playwright');
const path = require('path'), fs = require('fs'), http = require('http'), os = require('os');
const { execFileSync } = require('child_process');

const VIDEO = path.join(__dirname, '..', '..');   // workflows/video
const index = path.resolve(process.argv[2] || path.join(os.tmpdir(), 'editor-fixture', 'index.html'));
const OUT = path.dirname(index);
let fails = 0; const log = [];
const ok = (c, m) => { log.push((c ? 'PASS ' : 'FAIL ') + m); if (!c) fails++; };

// the fixture: red solid at half size (so the frame has more than red in it) with an Opacity prop to scrub, and separated
// keyed X/Y Position, so one drag emits two ops (one gesture = one undo step)
function buildFixture() {
  const src = OUT + '_src'; fs.mkdirSync(path.join(src, 'footage'), { recursive: true });
  const p = JSON.parse(fs.readFileSync(path.join(__dirname, 'fixtures', 'mini_project.json'), 'utf8'));
  const red = p.comps.find((c) => c.name === 'Main').layers.find((L) => L.name === 'red');
  const key = (v) => [0, 3].map((t) => ({ t, v, in: 6613, out: 6613, ie: [[0, 33.333]], oe: [[0, 33.333]] }));
  red.props[0].c.push({ n: 'X Position', m: 'ADBE Position_0', k: key(540) }, { n: 'Y Position', m: 'ADBE Position_1', k: key(960) }, { n: 'Scale', m: 'ADBE Scale', v: [50, 50, 100] }, { n: 'Opacity', m: 'ADBE Opacity', v: 100 });
  fs.writeFileSync(path.join(src, 'project.json'), JSON.stringify(p));
  if (!fs.existsSync(path.join(src, 'pack', 'manifest.json'))) execFileSync('node', [path.join(VIDEO, 'engine/render.mjs'), '--project', path.join(src, 'project.json'), '--footage', path.join(src, 'footage'), '--comp', 'Main', '--samples', '1', '--pack', path.join(src, 'pack'), '--preview', '540', '--cache', path.join(src, 'cache')], { cwd: VIDEO, stdio: 'pipe' });
  fs.writeFileSync(path.join(src, 'room.json'), JSON.stringify({ title: 'Fixture lab', run: 'fixture', reel: '', scenes: [{ id: 's01', n: '01', sec: 3, clip: '', words: [], chrome: [] }] }));
  execFileSync('python3', [path.join(VIDEO, 'edit_room/build_editor.py'), path.join(src, 'room.json'), path.join(src, 'project.json'), path.join(src, 'pack'), OUT, '--comp', 'Main'], { stdio: 'pipe' });
}
buildFixture();

const STUB = (cfg) => `window.__cfg=${JSON.stringify(cfg)};(()=>{const cfg=window.__cfg,docs={},cbs={};window.__docs=docs;
 const mk=(c,id)=>({id,exists:true,data:()=>JSON.parse(JSON.stringify(docs[c+'/'+id]))});
 for(const k in (cfg.init||{}))docs[k]=cfg.init[k];
 window.claude={use:async(n)=>{if(n==='comments')return{canSendToClaude:async()=>cfg.cmState||'available',anchorFor:async()=>({path:'x',x:0,y:0}),sendToClaude:async t=>{(window.__sent=window.__sent||[]).push(t);return{threadId:'t',commentId:'c'}}};if(n!=='db')return null;return{doc:p=>({set:async b=>{docs[p]=JSON.parse(JSON.stringify(b));const [c,id]=p.split('/');setTimeout(()=>(cbs[c]||[]).forEach(f=>f({docs:[mk(c,id)]})),cfg.echo||250)},onSnapshot:()=>{}}),
  collection:c=>({onSnapshot:f=>{(cbs[c]=cbs[c]||[]).push(f);const snap0=JSON.parse(JSON.stringify(cfg.init||{}));setTimeout(()=>f({docs:Object.keys(snap0).filter(k=>k.startsWith(c+'/')).map(k=>({id:k.split('/')[1],exists:true,data:()=>JSON.parse(JSON.stringify(snap0[k]))}))}),cfg.delay||300)}})}}}})();`;

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.webm': 'video/webm' };
const server = http.createServer((req, res) => {
  const f = path.join(OUT, decodeURIComponent(new URL(req.url, 'http://x').pathname));
  if (!f.startsWith(OUT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'edpage-'));
let shotN = 0;
async function shot(pg) {   // the canvas pixels only (the selection overlay hidden)
  const f = path.join(tmp, 's' + (shotN++) + '.png');
  await pg.evaluate(() => { document.getElementById('edSel').style.visibility = 'hidden'; });
  await pg.locator('#ed canvas').screenshot({ path: f });
  await pg.evaluate(() => { document.getElementById('edSel').style.visibility = ''; });
  return f;
}
function ssim(a, b) {
  const d = fs.mkdtempSync(path.join(tmp, 'c')); fs.copyFileSync(a, path.join(d, 'f00000.png'));
  return +execFileSync('python3', [path.join(VIDEO, 'engine/ssim.py'), d, b, '30'], { encoding: 'utf8' }).match(/mean ssim ([\d.]+)/)[1];
}
const nonBlank = (f) => execFileSync('python3', ['-I', '-c', 'import sys;from PIL import Image;a=Image.open(sys.argv[1]).convert("RGB");c=a.getcolors(1<<20) or [0,0];print(int(len(c)>1 and a.getextrema()[0][1]>40))', f], { encoding: 'utf8' }).trim() === '1';

async function open(b, vp, cfg) {
  const pg = await b.newPage({ viewport: vp }); pg.errs = [];
  pg.on('pageerror', (e) => pg.errs.push(String(e)));
  pg.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('GL Driver')) pg.errs.push(m.text()); });
  await pg.addInitScript(STUB(cfg || {}));
  await pg.route('**/fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, body: '' }));
  await pg.goto(`http://127.0.0.1:${server.address().port}/index.html`);
  await pg.waitForSelector('#edit:not([hidden])', { timeout: 20000 });
  await pg.click('#edit');
  await pg.waitForFunction(() => window.__editor && window.__editor.ready, null, { timeout: 120000 });
  await idle(pg);
  return pg;
}
const smallButtons = (pg) => pg.evaluate(async () => { await Promise.all(document.getAnimations().filter((x) => x.effect && x.effect.getTiming().iterations !== Infinity).map((x) => x.finished.catch(() => {})));   // entrance animations scale boxes
  return [...document.querySelectorAll('#ed button')].filter((e) => e.offsetParent).map((e) => { const r = e.getBoundingClientRect(); return [e.id || e.getAttribute('aria-label') || e.textContent.trim().slice(0, 12), Math.round(r.width), Math.round(r.height)]; }).filter(([, w, h]) => w < 44 || h < 44); });
const idle = (pg) => pg.evaluate(() => window.__editor.idle());
const saved = (pg) => pg.evaluate(() => JSON.parse(JSON.stringify(window.__docs['edit/ops'] || null)));
async function boxCenter(pg) { const r = await pg.locator('#ed canvas').boundingBox(); return [r.x + r.width / 2, r.y + r.height / 2]; }

(async () => {
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  try {
    for (const [name, vp] of [['phone', { width: 390, height: 664 }], ['desktop', { width: 1280, height: 800 }]]) {
      const T = (m) => name + ': ' + m;
      let pg = await open(b, vp);
      const s0 = await shot(pg);
      ok(nonBlank(s0), T('Edit opens and the canvas shows a non-blank frame'));
      const [cx, cy] = await boxCenter(pg);
      await pg.mouse.click(cx, cy); await idle(pg);
      ok(await pg.evaluate(() => { const r = document.querySelector('#ed .ed-row[aria-selected="true"]'); return !!r && r.textContent.includes('red'); }), T('tap on the red solid highlights it in Layers'));
      ok(await pg.locator('#ed .ed-sel polygon').count() === 1, T('selection box drawn'));
      const a = await shot(pg);
      await pg.mouse.move(cx, cy); await pg.mouse.down();
      for (let i = 1; i <= 10; i++) { await pg.mouse.move(cx + i * 10, cy, { steps: 1 }); await pg.waitForTimeout(30); }
      await pg.mouse.up(); await idle(pg); await pg.waitForTimeout(700);
      const d1 = await saved(pg);
      ok(!!d1 && d1.ops.length === 2 && d1.cursor === 2 && JSON.stringify(d1.sizes) === '[2]' && /^[0-9a-f]{40}$/.test(d1.base), T('drag 100 px saves its X and Y ops as one gesture (' + JSON.stringify(d1 && { n: d1.ops.length, sizes: d1.sizes }) + ')'));
      ok(d1 && d1.base === require('crypto').createHash('sha1').update(fs.readFileSync(path.join(OUT, 'project.json'))).digest('hex'), T('base = sha1 of the shipped project.json'));
      const bShot = await shot(pg);
      ok(ssim(a, bShot) < 0.99, T('the canvas changes after the drag'));
      await pg.click('#edUndo'); await idle(pg);
      const c = await shot(pg); const sc = ssim(a, c);
      ok(sc >= 0.999, T('undo restores the pre-drag frame (ssim ' + sc + ')'));
      await pg.click('#edRedo'); await idle(pg);
      const sd = ssim(bShot, await shot(pg));
      ok(sd >= 0.999, T('redo re-applies the drag (ssim ' + sd + ')'));
      await pg.waitForTimeout(700);
      const d2 = await saved(pg);
      ok(pg.errs.length === 0, T('no page errors (' + pg.errs.join(';').slice(0, 200) + ')'));
      await pg.close();

      // reload: ops come back from the db, frame still edited
      pg = await open(b, vp, { init: { 'edit/ops': d2 } });
      ok(await pg.evaluate(() => { const h = window.__editor.history, s = h.snapshot(); return s.ops.length === 2 && s.cursor === 2 && h.cursor === 1; }), T('reload restores the ops as one gesture'));
      const se = ssim(bShot, await shot(pg));
      ok(se >= 0.999, T('reload shows the edited frame (ssim ' + se + ')'));
      await pg.click('#edUndo'); await idle(pg);
      const su = ssim(a, await shot(pg));
      ok(su >= 0.999 && await pg.evaluate(() => !window.__editor.history.canUndo), T('after reload one Undo reverts the whole drag (ssim ' + su + ')'));
      await pg.click('#edRedo'); await idle(pg);
      // props: scrub the Opacity label 30 px -> one history entry
      const [cx2, cy2] = await boxCenter(pg);
      await pg.mouse.click(cx2 + 100, cy2); await idle(pg);   // red was dragged 100 px right
      await pg.click('#ed [role=tab][data-tab="props"]'); await pg.waitForTimeout(700);
      const lab = pg.locator('#ed .pp-row', { has: pg.locator('.pp-name', { hasText: /^Opacity$/ }) }).locator('.pp-lab').first();
      await lab.scrollIntoViewIfNeeded(); const lb = await lab.boundingBox();
      const n0 = await pg.evaluate(() => window.__editor.history.snapshot().ops.length);
      await pg.mouse.move(lb.x + lb.width / 2, lb.y + lb.height / 2); await pg.mouse.down();
      for (let i = 1; i <= 6; i++) { await pg.mouse.move(lb.x + lb.width / 2 - i * 5, lb.y + lb.height / 2); await pg.waitForTimeout(30); }
      await pg.mouse.up(); await idle(pg); await pg.waitForTimeout(300);
      const after = await pg.evaluate(() => { const s = window.__editor.history.snapshot(); return { n: s.ops.length, v: s.ops[s.ops.length - 1].v, focus: document.activeElement && document.activeElement.className }; });
      ok(after.n === n0 + 1 && after.v === 70, T('scrubbing Opacity 30 px changes it (' + after.v + ') as one history entry (' + n0 + ' -> ' + after.n + ')'));
      ok(!/pp-in/.test(after.focus || ''), T('no input focused after the scrub'));
      // every visible button is a 44x44 target
      await pg.click('#edZoomIn'); await pg.waitForTimeout(300);   // Fit and zoom out show while zoomed
      ok(await pg.evaluate(() => !document.getElementById('edFit').hidden && !document.getElementById('edZoomOut').disabled), T('zoom in button zooms the view (Fit shows)'));
      let small = await smallButtons(pg);
      await pg.click('#edFit'); await pg.click('#ed [role=tab][data-tab="layers"]'); await pg.waitForTimeout(700);
      small = small.concat(await smallButtons(pg));
      ok(small.length === 0, T('every button (top bar, transport, zoom/Fit, tabs, props, Layers) is at least 44x44 (' + JSON.stringify(small) + ')'));
      const gap = await pg.evaluate(() => { const r = [...document.querySelectorAll('#ed .ed-row')].map((e) => e.querySelector('.ed-eye').getBoundingClientRect()); return Math.min(...r.slice(1).map((b, i) => b.top - r[i].bottom)); });
      ok(gap >= 8, T('Layers rows keep >= 8 px between targets (' + gap + ')'));
      // Send: saves first, then one "Apply my edits" message
      await pg.click('#edSend'); await pg.waitForTimeout(600);
      const sent = await pg.evaluate(() => window.__sent || []);
      ok(sent.length === 1 && /^Apply my edits \(fixture\): 2 changes/.test(sent[0].text), T('Send posts "Apply my edits (fixture): 2 changes" (' + (sent[0] && sent[0].text.slice(0, 60)) + ')'));
      ok(((await saved(pg)) || { cursor: 0 }).cursor === 3, T('edits saved before sending (3 ops in 2 gestures)'));
      ok(pg.errs.length === 0, T('no page errors after reload/props/send (' + pg.errs.join(';').slice(0, 200) + ')'));
      await pg.close();

      // ops saved on an older build: banner, Keep for Claude moves them to edit/stale
      pg = await open(b, vp, { init: { 'edit/ops': { ...d2, base: 'f'.repeat(40) } } });
      ok(await pg.evaluate(() => { const e = document.getElementById('edBanner'); return !e.hidden && /older build/.test(e.textContent); }), T('stale ops show the older-build banner'));
      const smallB = await smallButtons(pg); ok(smallB.length === 0, T('banner buttons are at least 44x44 (' + JSON.stringify(smallB) + ')'));
      await pg.click('#ed [role=tab][data-tab="layers"]'); await pg.waitForTimeout(700);
      await pg.locator('#ed .ed-eye').first().click(); await pg.waitForTimeout(700);   // an edit while the banner is open
      ok(await pg.evaluate(() => document.getElementById('edSend').disabled && /Not saving: choose Discard or Keep/.test(document.getElementById('edSync').textContent) && window.__docs['edit/ops'].base === 'f'.repeat(40)), T('banner open: Send disabled, status says not saving, the old doc is untouched'));
      await pg.click('#edKeep'); await pg.waitForTimeout(700);
      ok(await pg.evaluate(() => !document.getElementById('edSend').disabled && window.__docs['edit/ops'].ops.length === 1 && window.__docs['edit/ops'].base !== 'f'.repeat(40)), T('after Keep: Send enabled and the new edit is saved'));
      ok(await pg.evaluate(() => !!window.__docs['edit/stale'] && window.__docs['edit/stale'].ops.length === 2 && document.getElementById('edBanner').hidden), T('Keep for Claude stores them in edit/stale'));
      await pg.click('#edSend'); await pg.waitForTimeout(600);
      const sentS = await pg.evaluate(() => (window.__sent || []).map((x) => x.text));
      ok(sentS.length === 1 && /: 1 change in Edit mode, plus 1 older edit kept in edit\/stale/.test(sentS[0]), T('Send counts kept old edits in gestures (' + (sentS[0] || '').slice(0, 90) + ')'));
      ok(pg.errs.length === 0, T('no page errors (stale) (' + pg.errs.join(';').slice(0, 200) + ')'));
      await pg.close();
    }
  } finally { await b.close(); server.close(); }
  console.log(log.join('\n')); console.log(fails ? '\n' + fails + ' FAILED' : '\nALL PASSED'); process.exit(fails ? 1 : 0);
})();
