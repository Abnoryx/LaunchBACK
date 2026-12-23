// node render.mjs --out x.mp4 [--w 1080] [--n 24] [--from 0] [--to 300] [--stills 0,20,40 --dir d]
import fs from 'fs'; import path from 'path'; import { spawn, execFileSync } from 'child_process'; import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
const a = Object.fromEntries(process.argv.slice(2).reduce((o, v, i, r) => (v.startsWith('--') ? [...o, [v.slice(2), r[i + 1]]] : o), []));
const HERE = path.dirname(new URL(import.meta.url).pathname), NM = path.join(HERE, '../../../node_modules'), w = +(a.w || 1080), h = Math.round(w * 16 / 9 / 2) * 2, N = +(a.n || 24);
const M = { '.js': 'text/javascript', '.html': 'text/html', '.woff2': 'font/woff2' };
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage();
p.on('console', (m) => ['warning', 'error'].includes(m.type()) && console.error('[page]', m.text().slice(0, 400))); p.on('pageerror', (e) => { console.error('[err]', e.stack); process.exit(2); });
await p.route('http://run.local/**', (r) => { const u = new URL(r.request().url()).pathname; const f = u === '/' ? path.join(HERE, 'page.html') : u.startsWith('/nm/') ? path.join(NM, u.slice(4)) : path.join(HERE, u.slice(5)); return fs.existsSync(f) ? r.fulfill({ path: f, contentType: M[path.extname(f)] }) : r.fulfill({ status: 404 }); });
await p.goto('http://run.local/'); await p.waitForFunction('window.ready===true', null, { timeout: 90000 });
const list = a.stills ? a.stills.split(',').map(Number) : Array.from({ length: +(a.to || 300) - +(a.from || 0) }, (_, i) => i + +(a.from || 0));
const enc = a.out && spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-r', '30', '-i', '-', '-vf', 'vflip,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p', '-c:v', 'libx264', '-crf', a.crf || '12', '-preset', 'medium', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', a.out], { stdio: ['pipe', 'inherit', 'inherit'] });
const t0 = Date.now(); if (a.dir) fs.mkdirSync(a.dir, { recursive: true });
for (const [i, f] of list.entries()) {
  const buf = Buffer.from(await p.evaluate(([f, N, w, h]) => window.renderFrame(f, N, w, h), [f, N, w, h]), 'base64');
  if (enc) await new Promise((r) => (enc.stdin.write(buf) ? r() : enc.stdin.once('drain', r)));
  if (a.dir) execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${w}x${h}`, '-i', '-', '-vf', 'vflip', path.join(a.dir, `f${String(f).padStart(3, '0')}.png`)], { input: buf });
  if (i % 30 === 0) console.log(i, '/', list.length, ((Date.now() - t0) / (i + 1) / 1000).toFixed(2), 's/f');
}
if (enc) { enc.stdin.end(); await new Promise((r) => enc.on('close', r)); } await b.close();
