// Lit 3D set plates for the scream scenes (our own geometry, three.js): node plates.mjs <work dir with wood_s.jpg, paper_s.jpg> <out dir> [names]
import { createRequire } from 'module'; import { execSync } from 'child_process'; import http from 'http'; import fs from 'fs'; import path from 'path';
const { chromium } = createRequire(execSync('npm root -g').toString().trim() + '/')('playwright');
const [work, out, only] = process.argv.slice(2), nm = path.resolve(import.meta.dirname, '../../../node_modules');
const srv = http.createServer((q, r) => { const u = decodeURIComponent(q.url); if (u === '/') { r.setHeader('content-type', 'text/html'); return r.end('<canvas id=c></canvas><script type="importmap">{"imports":{"three":"/nm/three/build/three.module.js"}}</script>'); }
  const f = u.startsWith('/nm/') ? path.join(nm, u.slice(4)) : path.join(work, u); if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', f.endsWith('js') ? 'text/javascript' : 'image/jpeg'); fs.createReadStream(f).pipe(r); }).listen(0);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage();
p.on('console', (m) => m.type() === 'error' && console.log(m.text())); p.on('pageerror', (e) => console.log('ERR', e.message)); await p.goto(`http://localhost:${srv.address().port}/`);
const names = only ? only.split(',') : ['wall_brown', 'wall_tan', 'wall_close', 'wall_blue', 'studio', 'easel', 'table'];
for (const n of names) {
  const url = await p.evaluate(async (n) => {
    const T = await import('three'), tx = async (f, rx, ry, srgb = true) => { const t = await new T.TextureLoader().loadAsync(f); t.wrapS = t.wrapT = T.MirroredRepeatWrapping; t.repeat.set(rx, ry); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t; };
    const W = 1728, H = 3072, alpha = n === 'easel' || n === 'table', R = new T.WebGLRenderer({ canvas: document.createElement('canvas'), antialias: true, alpha, preserveDrawingBuffer: true });
    R.setSize(W, H); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = { wall_brown: 4.3, wall_tan: 2.7, wall_close: 2.9, wall_blue: 2.1, studio: 2.0, easel: 5, table: 5 }[n];
    const S = new T.Scene(), cam = new T.PerspectiveCamera(2 * Math.atan(1.4222 / 4) * 180 / Math.PI, W / H, .1, 30); cam.position.z = 4;      // 1 unit = one reel frame width at the wall; the plate shows 1.6 frames
    const M = (o) => new T.MeshStandardMaterial({ roughness: .8, ...o }), add = (g, m, x, y, z, o = {}) => { const k = new T.Mesh(g, m); k.position.set(x, y, z); k.castShadow = o.cast ?? true; k.receiveShadow = true; if (o.r) k.rotation.set(...o.r); S.add(k); return k; };
    const box = (w, h, d, m, x, y, z, o) => add(new T.BoxGeometry(w, h, d), m, x, y, z, o);
    const frame = (x0, y0, x1, y1, m, t = .012) => { for (const [k, d] of [[0, .024], [t * 1.3, .036], [t * 2.8, .016]]) { const a = x0 + k, c = x1 - k, e = y0 + k, f = y1 - k; box(c - a, t, d, m, (a + c) / 2, e, d / 2); box(c - a, t, d, m, (a + c) / 2, f, d / 2); box(t, f - e, d, m, a, (e + f) / 2, d / 2); box(t, f - e, d, m, c, (e + f) / 2, d / 2); } };
    const spot = (c, I, x, y, z, tx_, ty, tz, ang, pen) => { const l = new T.SpotLight(c, I, 0, ang, pen, 2); l.position.set(x, y, z); l.target.position.set(tx_, ty, tz); l.castShadow = true; l.shadow.mapSize.set(2048, 2048); l.shadow.bias = -.0004; l.shadow.radius = 6; l.shadow.camera.near = .02; S.add(l, l.target); return l; };
    const plaster = await tx('/paper_s.jpg', 1.3, 2.2), bump = await tx('/paper_s.jpg', 1.3, 2.2, false), wood = await tx('/wood_s.jpg', 1, 1);
    const wall = (c) => M({ color: c, map: plaster, bumpMap: bump, bumpScale: 1.5 }), floorM = M({ color: '#6a4a38', map: await tx('/wood_s.jpg', 2, 3), roughness: .45 });
    if (n.startsWith('wall_')) {
      const close = n === 'wall_close', tan = close || n === 'wall_tan', blue = n === 'wall_blue', c = blue ? '#c9d2d6' : tan ? '#9c8474' : '#75564a', w = wall(c), bg = box(4, 6, .1, w, 0, 0, -.05);
      if (blue) { for (const x of [-.62, 0, .62]) for (const y of [-.95, .3]) frame(x - .27, y - .55, x + .27, y + .5, w, .022); for (const y of [.42, .50, .55]) box(4, .022, .05, w, 0, y, .025); S.add(new T.AmbientLight('#fff', 1.0)); spot('#fff', 9, .9, 1.6, 2.2, -.1, 0, 0, .9, 1); }
      else {
        const px = tan ? .40 : .385; if (close) { frame(-.56, -.45, .56, 1.6, w); frame(-.56, -1.3, .56, -.50, w); } else { frame(-px, -.14 - (tan ? .0 : 0), px, tan ? .95 : .90, w, .017); frame(-px, -.60, px, -.20, w, .015); box(4, .03, .02, w, 0, -.17, .01);
        box(4, .13, .035, w, 0, -.70, .017); box(4, .02, .05, w, 0, -.63, .025);                                               // rail, skirting
        for (const s of [-1, 1]) { box(.05, 4, .05, w, s * (px + .07), 1.24, .025); box(.10, 4, .03, w, s * (px + .13), 1.24, .015); }   // casing
        box(4, .02, 3, floorM, 0, -.775, 1.45, { cast: false }); }
        if (tan) { const br = M({ color: '#b5713f', metalness: .8, roughness: .35 }); add(new T.CylinderGeometry(.016, .016, .30, 24), br, 0, .70, .10, { r: [0, 0, Math.PI / 2] }); box(.05, .035, .05, br, 0, .74, .04); add(new T.CylinderGeometry(.006, .006, .285, 12), new T.MeshBasicMaterial({ color: '#fff3e0' }), 0, .692, .108, { r: [0, 0, Math.PI / 2], cast: false }); for (const x of [-.12, -.06, 0, .06, .12]) { const l = spot('#ffc08a', .19, x, .69, .12, x, .15, 0, 1.35, 1); l.castShadow = false; } spot('#ffd9b0', 3.2, 0, 1.75, .75, 0, .2, 0, .42, .9).castShadow = false; S.add(new T.HemisphereLight('#f2d6c4', '#4a3a36', .40)); }
        else { const dk = M({ color: '#181210', metalness: .5, roughness: .4 }), lx = 0; add(new T.SphereGeometry(.05, 40, 20, 0, 7, 0, Math.PI / 2), M({ color: '#181210', metalness: .5, roughness: .4, side: 2 }), lx, .70, .10); add(new T.CylinderGeometry(.008, .008, .10, 12), dk, lx, .75, .05, { r: [1.2, 0, 0] }); add(new T.SphereGeometry(.02, 20, 20), new T.MeshBasicMaterial({ color: '#fff' }), lx, .692, .10, { cast: false });
          spot('#ffe3c6', .62, lx, .68, .105, lx, .0, .02, .95, .9).castShadow = false; spot('#ffe3c6', .5, lx, .68, .14, lx, -.4, .0, .7, 1).castShadow = false; S.add(new T.HemisphereLight('#f0cdb0', '#33221a', .55)); spot('#ffd8b4', 4, .9, 1.3, 2.2, 0, 0, 0, .7, 1).castShadow = false; }
      }
    } else if (n === 'studio') {
      const w = wall('#4a3a34'); const sh = new T.Shape(); sh.moveTo(-3, -3); sh.lineTo(3, -3); sh.lineTo(3, 3); sh.lineTo(-3, 3); sh.lineTo(-3, -3); const h = new T.Path(), x0 = -.62, x1 = -.33, y0 = -.02, y1 = .62, r = (x1 - x0) / 2; h.moveTo(x0, y0); h.lineTo(x1, y0); h.lineTo(x1, y1); h.absarc((x0 + x1) / 2, y1, r, 0, Math.PI); h.lineTo(x0, y0); sh.holes.push(h);
      plaster.repeat.set(.6, .6); bump.repeat.set(.6, .6); add(new T.ExtrudeGeometry(sh, { depth: .18, bevelEnabled: false }), w, 0, 0, -.18);
      const sky = new T.MeshBasicMaterial({ color: '#f3efe9' }); add(new T.PlaneGeometry(2, 3), sky, -.5, .4, -.3, { cast: false }); const bar = M({ color: '#2a1c14' });
      for (const x of [x0 + r * .02, x0 + r, x1 - r * .02]) box(.016, 1, .03, bar, x, .4, -.12); for (const y of [y0, .16, .32, .48, .62]) box(x1 - x0, .012, .03, bar, (x0 + x1) / 2, y, -.12); const ar = new T.TorusGeometry(r, .014, 10, 60, Math.PI); add(ar, bar, (x0 + x1) / 2, y1, -.12); add(new T.TorusGeometry(r + .02, .022, 10, 60, Math.PI), w, (x0 + x1) / 2, y1, 0); box(.04, .66, .03, w, x1 + .02, .3, 0); box(.4, .04, .08, w, (x0 + x1) / 2, y0 - .02, .02);
      box(6, .02, 4, floorM, 0, -.62, 1.9, { cast: false }); box(6, .1, .04, bar, 0, -.56, .02); box(.10, 4, .12, bar, .50, .7, .06); add(new T.TorusGeometry(.5, .05, 10, 60, Math.PI / 2), bar, 0, .9, .03);
      const rug = document.createElement('canvas'); rug.width = 700; rug.height = 500; const g = rug.getContext('2d'); g.fillStyle = '#5c1c1c'; g.fillRect(0, 0, 700, 500); for (let i = 0; i < 5; i++) { g.strokeStyle = ['#b08a62', '#2a1420', '#8d3a2c', '#c7a27a', '#23181f'][i]; g.lineWidth = 7; g.strokeRect(16 + i * 15, 16 + i * 15, 668 - i * 30, 468 - i * 30); } for (let i = 0; i < 260; i++) { g.fillStyle = ['#a7674a', '#2a1a28', '#b99268', '#7d2a26'][i % 4]; const a = 100 + (i * 37 % 20) * 25, c = 100 + Math.floor(i / 20) * 24; g.beginPath(); g.moveTo(a, c - 8); g.lineTo(a + 9, c); g.lineTo(a, c + 8); g.lineTo(a - 9, c); g.fill(); }
      const rt = new T.CanvasTexture(rug); rt.colorSpace = T.SRGBColorSpace; add(new T.PlaneGeometry(1.5, 1.1), M({ map: rt, roughness: 1, color: '#a58a80' }), .22, -.605, 1.0, { r: [-Math.PI / 2, 0, -.12], cast: false });
      const gold = M({ color: '#5d452c' }); for (const [x, y, a, c] of [[.02, .22, .09, .13], [.45, -.05, .07, .1]]) { box(a, c, .02, gold, x, y, .01); box(a - .03, c - .03, .022, M({ color: '#6d6355' }), x, y, .012); }
      box(.34, .30, .3, bar, -.55, -.47, .15); box(.5, .02, .34, bar, -.55, -.31, .16); for (const [x, hh, c] of [[-.62, .1, '#6b7a75'], [-.5, .07, '#8a5a3a'], [-.42, .12, '#39424a']]) add(new T.CylinderGeometry(.022, .026, hh, 20), M({ color: c, roughness: .3 }), x, -.30 + hh / 2, .18);
      const l = spot('#e9eef5', 11, -1.5, 1.2, 1.6, .2, -.2, 0, .8, 1); S.add(new T.HemisphereLight('#c9ced8', '#3b2a20', .55)); const pl = new T.PointLight('#fff', .5); pl.position.set(-.35, .4, .2); S.add(pl);
    } else if (n === 'easel') {
      const w = M({ map: wood, color: '#c98a58' }), beam = (x0, y0, x1, y1, z, t = .03) => { const L = Math.hypot(x1 - x0, y1 - y0); box(t, L, t, w, (x0 + x1) / 2, (y0 + y1) / 2, z, { r: [0, 0, -Math.atan2(x1 - x0, y1 - y0)] }); };
      beam(0, .62, 0, .40, 0, .034); beam(-.13, -.22, -.19, -.70, .05); beam(.13, -.22, .19, -.70, .05); beam(0, -.2, .02, -.62, -.1, .026); box(.36, .024, .03, w, 0, -.44, .05); box(.44, .03, .06, w, 0, -.215, .08); box(.05, .06, .05, w, 0, .43, .04); box(.36, .02, .02, w, 0, -.27, .05);
      spot('#fff3e6', 12, -1.2, 1.4, 2.4, 0, 0, 0, .7, 1); S.add(new T.HemisphereLight('#dfe4ea', '#4a3527', .9));
    } else if (n === 'table') {
      const w = M({ map: wood, color: '#5a3522' }); box(.75, .035, .4, w, -.1, .2, .1); box(.7, .08, .03, w, -.1, .14, .28); for (const x of [-.42, .2]) for (const z of [-.05, .27]) box(.04, .75, .04, w, x, -.18, z);
      const ps = new T.Shape(); ps.absellipse(0, 0, .19, .125, 0, 7); const hole = new T.Path(); hole.absellipse(.1, -.02, .022, .018, 0, 7); ps.holes.push(hole); add(new T.ExtrudeGeometry(ps, { depth: .008, bevelEnabled: false }), M({ map: wood, color: '#d8a878' }), .02, .222, .14, { r: [-Math.PI / 2, 0, .1] });
      const cs = ['#c8291c', '#e7a52a', '#f0e6cf', '#24479a', '#1f6b4a', '#6b2b1a', '#e06a24', '#121820']; cs.forEach((c, i) => { const a = 1.2 + i * .62, k = add(new T.SphereGeometry(.019 + .005 * (i % 3), 16, 12), M({ color: c, roughness: .3 }), .02 + Math.cos(a) * .135, .236, .14 - Math.sin(a) * .083); k.scale.y = .45; });
      const cl = new T.PlaneGeometry(.17, .46, 40, 60), v = cl.attributes.position; for (let i = 0; i < v.count; i++) { const x = v.getX(i), y = v.getY(i), d = (.23 - y) / .46; v.setZ(i, (Math.sin(x * 44 + y * 5 + 1) + .5 * Math.sin(x * 97 - y * 3)) * .010 * (.3 + d)); v.setX(i, x * (1 - .25 * d) + .02 * Math.sin(y * 9)); } cl.computeVertexNormals(); add(cl, M({ color: '#57483d', side: 2, roughness: 1 }), .13, 0, .31);
      for (const [x, a] of [[-.34, .15], [-.31, -.12], [-.37, .3]]) add(new T.CylinderGeometry(.005, .007, .26, 8), M({ color: '#a5764a' }), x, .39, .12, { r: [0, 0, a] }); add(new T.CylinderGeometry(.045, .04, .11, 24), M({ color: '#3c4a48', roughness: .35 }), -.34, .27, .12);
      cam.position.y = .9; cam.lookAt(0, -.05, 0); spot('#eef1f6', 12, -1.3, 1.8, 2, 0, .1, 0, .7, 1); S.add(new T.HemisphereLight('#cfd5de', '#2e211a', .7));
    }
    R.render(S, cam); return R.domElement.toDataURL(alpha ? 'image/png' : 'image/jpeg', .95);
  }, n);
  fs.writeFileSync(`${out}/plate_${n}.${url.startsWith('data:image/png') ? 'png' : 'jpg'}`, Buffer.from(url.split(',')[1], 'base64')); console.log(n);
}
await b.close(); srv.close();
