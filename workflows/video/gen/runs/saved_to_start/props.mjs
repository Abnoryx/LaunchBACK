// node props.mjs --name globe --from 0 --to 240 --dir <png dir> [--q "pal=brand&n=300"]
import fs from 'fs'; import path from 'path'; import { createRequire } from 'module';
const { chromium } = createRequire(import.meta.url)('playwright');
const a = Object.fromEntries(process.argv.slice(2).reduce((o, v, i, r) => (v.startsWith('--') ? [...o, [v.slice(2), r[i + 1]]] : o), []));
const HERE = path.dirname(new URL(import.meta.url).pathname), NM = path.join(HERE, '../../../node_modules');
const M = { '.js': 'text/javascript', '.html': 'text/html', '.woff2': 'font/woff2', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg' };
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage();
p.on('console', (m) => m.type() === 'error' && console.error('[page]', m.text().slice(0, 300))); p.on('pageerror', (e) => { console.error('[err]', e.stack); process.exit(2); });
await p.route('http://run.local/**', (r) => { const u = new URL(r.request().url()).pathname, f = u === '/' ? path.join(HERE, 'page.html') : u.startsWith('/nm/') ? path.join(NM, u.slice(4)) : path.join(HERE, u.slice(5)); return fs.existsSync(f) ? r.fulfill({ path: f, contentType: M[path.extname(f)] }) : r.fulfill({ status: 404 }); });
await p.goto('http://run.local/?' + (a.q || '')); await p.waitForFunction('window.ready===true', null, { timeout: 60000 });
fs.mkdirSync(a.dir, { recursive: true });
for (let f = +(a.from || 0); f < +a.to; f += +(a.step || 1)) fs.writeFileSync(path.join(a.dir, `${a.name}_${String(f).padStart(4, '0')}.png`), Buffer.from(await p.evaluate(([n, f]) => window.renderProp(n, f), [a.name, f]), 'base64'));
await b.close();
