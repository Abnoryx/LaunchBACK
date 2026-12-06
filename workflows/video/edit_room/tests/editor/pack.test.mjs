import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, existsSync, copyFileSync, rmSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { mapUrl, mapPcm } from '../../editor/viewer.js';

const here = dirname(fileURLToPath(import.meta.url));
const VIDEO = join(here, '../../..');   // workflows/video
const RENDER = join(VIDEO, 'engine/render.mjs');
const tmp = mkdtempSync(join(tmpdir(), 'pack-test-'));
const PACK = join(tmp, 'pack');
const FOOT = join(tmp, 'footage');
const PROJ = join(tmp, 'project.json');
const LUTS = join(tmp, 'luts.json');
const LUT = { '9|9': { n: 2, data: [0, 0, 0, 255, 255, 255] } };   // keyed to no layer: must travel, must not change the frame
const LOOK = ['--luts', LUTS, '--blurk', '1.5'];

// the fixture, with the Sub comp's solid swapped for a still image so the pack has a real asset to record, and the
// full-frame red solid hidden so the comparison sees the text and the precomp
before(() => {
  mkdirSync(FOOT);
  execFileSync('convert', ['-size', '1080x1920', 'gradient:#ff8800-#0044ff', join(FOOT, 'grad.png')]);
  const p = JSON.parse(readFileSync(join(here, '../fixtures/mini_project.json'), 'utf8'));
  p.footage.push({ id: 1004, name: 'grad.png', file: 'C:\\assets\\grad.png', width: 1080, height: 1920, duration: 0, frame_rate: 0, has_video: true, pixel_aspect: 1, source_type: 'FileSource', is_still: true, loop: 1 });
  p.comps.find((c) => c.name === 'Sub').layers[0].src_id = 1004;
  p.comps.find((c) => c.name === 'Main').layers.find((L) => L.name === 'red').enabled = false;   // it covers the whole frame
  writeFileSync(PROJ, JSON.stringify(p));
  writeFileSync(LUTS, JSON.stringify(LUT));
  execFileSync('node', [RENDER, '--project', PROJ, '--footage', FOOT, '--comp', 'Main', '--samples', '1', ...LOOK, '--pack', PACK, '--preview', '540', '--cache', join(tmp, 'cache')], { cwd: VIDEO, stdio: 'pipe' });
});
after(() => rmSync(tmp, { recursive: true, force: true }));

test('pack writes a manifest with fonts and every still asset, all files present', () => {
  const man = JSON.parse(readFileSync(join(PACK, 'manifest.json'), 'utf8'));
  const keys = Object.keys(man);
  assert.ok(keys.some((k) => /\.(woff2|ttf)$/.test(k)), 'has a font entry');
  const p = JSON.parse(readFileSync(PROJ, 'utf8'));
  for (const f of p.footage.filter((f) => f.file)) assert.ok(man['/asset/' + encodeURIComponent(f.file.split(/[\\/]/).pop())], 'asset ' + f.name);
  for (const k of ['/', '/project.json', '/config.json']) assert.equal(man[k], undefined);
  for (const v of Object.values(man)) assert.ok(existsSync(join(PACK, v)), v);
  assert.ok(existsSync(join(PACK, 'fonts.css')));
  assert.deepEqual(JSON.parse(readFileSync(join(PACK, 'config.json'), 'utf8')), { blurK: 1.5, modelOpts: {}, luts: LUT });
  assert.match(man['/asset/grad.png'], /^files\/[0-9a-f]{40}\.png$/);
});

test('mapUrl: exact hit, nearest recorded /vid frame on a miss, null otherwise', () => {
  const man = { '/asset/a.png': 'files/a.png', '/vid/7/1000.jpg?name=c.mp4': 'files/v1.jpg', '/vid/7/1500.jpg?name=c.mp4': 'files/v2.jpg', '/vid/8/1200.jpg?name=d.mp4': 'files/v3.jpg' };
  assert.equal(mapUrl(man, '/asset/a.png'), 'files/a.png');
  assert.equal(mapUrl(man, '/vid/7/1200.jpg?name=c.mp4'), 'files/v1.jpg');
  assert.equal(mapUrl(man, '/vid/7/1300.jpg?name=c.mp4'), 'files/v2.jpg');
  assert.equal(mapUrl(man, '/vid/9/1000.jpg?name=e.mp4'), null);
  assert.equal(mapUrl(man, '/asset/missing.png'), null);
});

test('mapPcm sends the engine\'s /pcm/ URL through the pack, keeping misses as they were', () => {
  const man = { '/pcm/x.wav': 'files/p.f32' };
  const toUrl = (u) => (mapUrl(man, u) ? 'B/' + mapUrl(man, u) : null);
  const eng = { audSpectSource: (c, e) => (e ? { L: 1, url: '/pcm/' + e } : null) };
  mapPcm(eng, toUrl);
  assert.deepEqual(eng.audSpectSource(null, 'x.wav'), { L: 1, url: 'B/files/p.f32' });
  assert.deepEqual(eng.audSpectSource(null, 'y.wav'), { L: 1, url: '/pcm/y.wav' });
  assert.equal(eng.audSpectSource(null, null), null);
});

test('viewer renders the packed project like render.mjs (SSIM >= 0.98); unpacked /vid time still loads', async (t) => {
  // reference frame at t=1 from the normal render path
  const ref = join(tmp, 'ref');
  execFileSync('node', [RENDER, '--project', PROJ, '--footage', FOOT, '--comp', 'Main', '--from', '1', '--to', '1.02', ...LOOK, '--frames-dir', ref, '--cache', join(tmp, 'cache')], { cwd: VIDEO, stdio: 'pipe' });
  // a fake recorded video frame, to ask the viewer for a time the pack never saw
  const man = JSON.parse(readFileSync(join(PACK, 'manifest.json'), 'utf8'));
  copyFileSync(join(FOOT, 'grad.png'), join(PACK, 'files', 'fakevid.png'));
  man['/vid/77/1000.jpg?name=clip.mp4'] = 'files/fakevid.png';
  const nm = pathToFileURL(join(VIDEO, 'node_modules')).href;
  const config = readFileSync(join(PACK, 'config.json'), 'utf8');
  const html = `<!doctype html><html><head><style>body{margin:0}#c{display:block;width:270px;height:480px}</style></head><body><canvas id="c"></canvas>
<script type="importmap">{"imports":{"three":"${nm}/three/build/three.module.js","three/addons/":"${nm}/three/examples/jsm/"}}</script>
<script type="module">
import { Engine, setBlurK } from '${pathToFileURL(join(VIDEO, 'engine/engine.js')).href}';
import { createViewer } from '${pathToFileURL(join(VIDEO, 'edit_room/editor/viewer.js')).href}';
const project = ${readFileSync(PROJ, 'utf8')};
const v = await createViewer(document.getElementById('c'), project, ${JSON.stringify(man)}, '${pathToFileURL(PACK).href}/', { Engine, comp: 'Main', config: ${config}, setBlurK: (k) => { window.blurK = k; setBlurK(k); } });
await v.renderAt(1, 'full');
window.look = { luts: v.engine.luts, blurK: window.blurK };
window.shown = true;
await new Promise((r) => (window.shot = r));   // the test screenshots the canvas as displayed, then resumes
const im = await v.engine.loadImage(v.engine.videoFrameUrl({ id: 77, file: 'C:/x/clip.mp4', frame_rate: 30, duration: 5, loop: 1 }, 1.37));
window.vid = { ok: !!im, w: im && im.width, warned: [...v.engine.warned] };
const times = [], f0 = v.engine.frame.bind(v.engine);
v.engine.frame = (c, t) => { times.push(t); return f0(c, t); };
await Promise.all([v.renderAt(0.1), v.renderAt(0.2), v.renderAt(0.3)]);
window.coalesced = { times, mb: v.engine.mbSamples, ss: v.engine.ss };
window.done = true;
</script></body></html>`;
  const page_ = join(tmp, 'viewer.html');
  writeFileSync(page_, html);
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--disable-web-security', '--allow-file-access-from-files'] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if ((m.type() === 'warning' || m.type() === 'error') && !m.text().includes('GL Driver Message')) errors.push(m.text()); });   // driver perf notes are noise
    await page.goto(pathToFileURL(page_).href);
    await page.waitForFunction('window.shown === true', null, { timeout: 120000 });
    const mine = join(tmp, 'viewer.png');
    await page.locator('#c').screenshot({ path: mine });   // as displayed: the viewer's CSS flip included
    await page.evaluate(() => window.shot());
    await page.waitForFunction('window.done === true', null, { timeout: 120000 });
    assert.deepEqual(errors, []);
    assert.deepEqual(await page.evaluate(() => window.look), { luts: LUT, blurK: 1.5 });
    // upright: the gradient runs orange (top) to blue (bottom), as in the render.mjs frame
    const rb = execFileSync('python3', ['-I', '-c', 'import sys;from PIL import Image;a=Image.open(sys.argv[1]).convert("RGB");w,h=a.size;p=lambda y:a.getpixel((w//2,y));t,b=p(h//4),p(3*h//4);print(int(t[0]>t[2] and b[2]>b[0]))', mine], { encoding: 'utf8' }).trim();
    assert.equal(rb, '1', 'canvas is shown upright');
    const cmp = join(tmp, 'cmp');
    mkdirSync(cmp);
    copyFileSync(join(ref, 'f00030.png'), join(cmp, 'f00000.png'));
    const out = execFileSync('python3', [join(VIDEO, 'engine/ssim.py'), cmp, mine, '30'], { encoding: 'utf8' });
    const s = +out.match(/mean ssim ([\d.]+)/)[1];
    t.diagnostic('ssim ' + s);
    assert.ok(s >= 0.98, 'ssim ' + s);
    const vid = await page.evaluate(() => window.vid);
    assert.deepEqual(vid, { ok: true, w: 1080, warned: [] });
    assert.deepEqual(await page.evaluate(() => window.coalesced), { times: [0.1, 0.3], mb: 1, ss: 1 }, 'the middle request is dropped; draft = 1 sample, no supersampling');
  } finally { await browser.close(); }
});
