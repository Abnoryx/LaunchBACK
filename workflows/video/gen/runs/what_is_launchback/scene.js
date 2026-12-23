// "What is LaunchBack": 10 s, all original. One continuous 3D take, 1 unit = 1 px at z=0, y up, frame 1080x1920.
// Accumulation renderer: each frame is N sub-frames jittered in time (shutter 360), pixel (AA), lens (DOF) and light (soft shadows).
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
const W = 1080, H = 1920, FPS = 30, B = 18;            // B = one beat at 100 BPM
const RED = '#E10600', PAPER = '#F3F0EA', INK = '#111012', GREY = '#A8A39B';
const FOV = 36, D0 = H / 2 / Math.tan(FOV / 2 * Math.PI / 180);
await document.fonts.load('800 100px IT'); await document.fonts.load('600 100px IT');

// ---------- maths (house ease: quad)
const cl = (x) => Math.min(1, Math.max(0, x)), lerp = (a, b, t) => a + (b - a) * t;
const P = (f, a, b) => cl((f - a) / (b - a));
const qo = (t) => 1 - (1 - t) * (1 - t), qi = (t) => t * t, qio = (t) => t < .5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);
const back = (t) => { const s = 1.4, u = t - 1; return 1 + (s + 1) * u * u * u + s * u * u; };
const rnd = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

// ---------- renderer
const cv = document.getElementById('c');
const R = new THREE.WebGLRenderer({ canvas: cv, antialias: false, alpha: false, preserveDrawingBuffer: true });
R.setPixelRatio(1); R.toneMapping = THREE.NoToneMapping; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap; R.autoClear = true;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(FOV, W / H, 20, 26000);
scene.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .5;
const sun = new THREE.DirectionalLight('#fff', 2.0); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.002; sun.shadow.normalBias = 3;
Object.assign(sun.shadow.camera, { left: -1500, right: 1500, top: 1700, bottom: -1700, near: 100, far: 7000 }); scene.add(sun, sun.target);

// ---------- flat type (opaque alpha-test planes: they sort and occlude like real objects; AA comes from the accumulation)
const mctx = document.createElement('canvas').getContext('2d');
const TRACK = -.045;
function texOf(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; }
function setFont(x, size, wt) { x.font = `${wt} ${size}px IT`; x.letterSpacing = `${TRACK * size}px`; x.textBaseline = 'alphabetic'; }
function measure(s, size, wt) { setFont(mctx, size, wt); return mctx.measureText(s).width; }
function word(str, size, color, { wt = 800, chars = false, align = 'l', max = 850 } = {}) {   // group whose origin is the baseline start (l) or centre (c)
  const w0 = measure(str, size, wt) - TRACK * size; if (w0 > max) size *= max / w0;
  const g = new THREE.Group(); g.userData = { w: measure(str, size, wt) - TRACK * size, size, parts: [] };
  const ox = align === 'c' ? -g.userData.w / 2 : 0;
  const bits = chars ? [...str].map((c, i) => [c, measure(str.slice(0, i + 1), size, wt) - measure(c, size, wt)]) : [[str, 0]];
  for (const [s, x0] of bits) {
    if (s === ' ') continue;
    const sc = Math.min(2, 1800 / (measure(s, size, wt) + size)), pw = measure(s, size, wt) + size * .5, ph = size * 1.5;
    const t = texOf(Math.ceil(pw * sc), Math.ceil(ph * sc), (x) => { x.scale(sc, sc); setFont(x, size, wt); x.fillStyle = '#fff'; x.fillText(s, size * .25, size * 1.08); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), new THREE.MeshBasicMaterial({ color, alphaMap: null, map: t, alphaTest: .5, side: THREE.DoubleSide }));
    const p = new THREE.Group(); p.add(m); p.position.set(ox + x0 - size * .25 + pw / 2, size * 1.08 - ph / 2, 0); p.userData = { x: p.position.x, y: p.position.y }; g.add(p); g.userData.parts.push(p);
  }
  return g;
}
const put = (g, x, y, z = 0) => { g.position.set(x, y, z); g.userData.base = [x, y, z]; return g; };
// entry: parts fly from the lens (big, out of focus) or up from below, staggered; settle with quad_out
function enter(g, f, at, { dur = 8, st = 1.2, from = [0, -160, 700], rx = -.5, rz = 0 } = {}) {
  g.userData.parts.forEach((p, i) => { const t = P(f, at + i * st, at + i * st + dur), e = 1 - qo(t); p.visible = f >= at + i * st; p.position.set(p.userData.x + from[0] * e, p.userData.y + from[1] * e, from[2] * e); p.rotation.set(rx * e, 0, rz * e); });
}

// ---------- parametric slab: rounded rect with per-corner radius, bevel, flat caps. mats: [front, side, back]
const NC = 9, RINGS = [[1, -1], [.55, -.94], [.16, -.72], [0, -.42], [0, .42], [.16, .72], [.55, .94], [1, 1]];
function slab(mats) {
  const cn = NC * 4, vn = cn * RINGS.length, geo = new THREE.BufferGeometry(), idx = [];
  const pos = new Float32Array((vn + 2 * (cn + 1)) * 3), uv = new Float32Array((vn + 2 * (cn + 1)) * 2);
  for (let j = 0; j + 1 < RINGS.length; j++) for (let i = 0; i < cn; i++) { const a = j * cn + i, b = j * cn + (i + 1) % cn; idx.push(a, b, a + cn, b, b + cn, a + cn); }
  const s = idx.length, F = vn, K = vn + cn + 1;
  for (let i = 0; i < cn; i++) idx.push(F, F + 1 + i, F + 1 + (i + 1) % cn); const f = idx.length;
  for (let i = 0; i < cn; i++) idx.push(K, K + 1 + (i + 1) % cn, K + 1 + i);
  geo.setIndex(idx); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.addGroup(0, s, 1); geo.addGroup(s, f - s, 0); geo.addGroup(f, idx.length - f, 2);
  const m = new THREE.Mesh(geo, mats); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; let key = '';
  m.userData.shape = (w, h, d, r, bev = 10) => {            // r: [tl,tr,br,bl]
    const k = [w, h, d, ...r, bev].map((v) => v.toFixed(2)).join(); if (k === key) return; key = k;
    const ring = (ins) => { const o = []; [[1, 1, r[1], 0], [-1, 1, r[0], 1], [-1, -1, r[3], 2], [1, -1, r[2], 3]].forEach(([sx, sy, rr, q]) => { const ri = Math.max(.01, rr - ins), cx = sx * (w / 2 - ins - ri), cy = sy * (h / 2 - ins - ri); for (let i = 0; i < NC; i++) { const a = (q + i / (NC - 1)) * Math.PI / 2; o.push([cx + ri * Math.cos(a), cy + ri * Math.sin(a)]); } }); return o; };
    let n = 0; const w3 = (x, y, z) => { pos[n * 3] = x; pos[n * 3 + 1] = y; pos[n * 3 + 2] = z; uv[n * 2] = x / w + .5; uv[n * 2 + 1] = y / h + .5; n++; };
    for (const [ins, z] of RINGS) for (const [x, y] of ring(ins * bev)) w3(x, y, z * d / 2);
    const cap = ring(bev); w3(0, 0, d / 2); cap.forEach(([x, y]) => w3(x, y, d / 2)); w3(0, 0, -d / 2); cap.forEach(([x, y]) => w3(x, y, -d / 2));
    geo.attributes.position.needsUpdate = geo.attributes.uv.needsUpdate = true; geo.computeVertexNormals();
  };
  return m;
}
const std = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: .5, specularIntensity: .25, clearcoat: .12, clearcoatRoughness: .25, ...o });

// ---------- question bubbles
const BW = 270, BH = 222, BD = 74, BR = 74;
const qTex = (bg, fg) => texOf(540, 444, (x) => { x.fillStyle = bg; x.fillRect(0, 0, 540, 444); x.fillStyle = fg; x.font = '800 350px IT'; x.textAlign = 'center'; x.fillText('?', 270, 346); });
const KIND = [[RED, '#fff'], ['#ffffff', RED], [INK, '#fff']].map(([bg, fg]) => ({ face: std('#ececec', { map: qTex(bg, fg) }), side: std(new THREE.Color(bg).multiplyScalar(.84), { clearcoat: .5, specularIntensity: .6 }) }));
const tailGeo = (() => { const s = new THREE.Shape(); s.moveTo(-34, 30); s.lineTo(44, 30); s.lineTo(-52, -62); s.quadraticCurveTo(-30, -20, -34, 30); return new THREE.ExtrudeGeometry(s, { depth: BD - 34, bevelEnabled: true, bevelSize: 7, bevelThickness: 7, bevelSegments: 3 }).translate(0, 0, -(BD - 34) / 2); })();
function bubble(kind, backMat) {
  const k = KIND[kind], g = new THREE.Group(), s = slab([k.face, k.side, backMat || k.side]), t = new THREE.Mesh(tailGeo, k.side);
  t.castShadow = true; s.userData.shape(BW, BH, BD, [BR, BR, BR, BR], 16); g.add(s, t); t.position.set(-BW * .24, -BH / 2 - 8, 0); g.userData = { s, t }; return g;
}

// ---------- world A: paper, hook + "no where"
const A = new THREE.Group(); scene.add(A);
const HY = -2350;                                           // centre of the second composition
const oSize = 640, oC = { x: 250, y: HY + 150 };             // the "o" of "no"
// measure the real o glyph so the hole sits exactly inside its counter
const oBox = (() => { const c = document.createElement('canvas'); c.width = c.height = 900; const x = c.getContext('2d', { willReadFrequently: true }); setFont(x, oSize, 800); x.fillText('o', 100, 700); const d = x.getImageData(0, 0, 900, 900).data; let l = 900, r = 0, t = 900, b = 0; for (let y = 0; y < 900; y++) for (let q = 0; q < 900; q++) if (d[(y * 900 + q) * 4 + 3] > 127) { l = Math.min(l, q); r = Math.max(r, q); t = Math.min(t, y); b = Math.max(b, y); } const cx = (l + r) >> 1, cy = (t + b) >> 1; let il = cx, it = cy; while (d[(cy * 900 + il) * 4 + 3] < 127) il--; while (d[(it * 900 + cx) * 4 + 3] < 127) it--; return { cx: cx - 100, cy: 700 - cy, hw: cx - il, hh: cy - it }; })();
const noX = -430, noY = HY + 60, nW = measure('no', oSize, 800) - measure('o', oSize, 800);
oC.x = noX + nW + oBox.cx; oC.y = noY + oBox.cy;
{
  const s = new THREE.Shape(); s.moveTo(-6000, 6000); s.lineTo(6000, 6000); s.lineTo(6000, -8000); s.lineTo(-6000, -8000);
  const h = new THREE.Path(); h.absellipse(oC.x, oC.y, oBox.hw + 12, oBox.hh + 12, 0, Math.PI * 2, true); s.holes.push(h);
  const g = new THREE.ShapeGeometry(s, 48);
  const pap = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: PAPER })); pap.position.z = -14; A.add(pap);
  const sh = new THREE.Mesh(g, new THREE.ShadowMaterial({ opacity: .2 })); sh.position.z = -12; sh.receiveShadow = true; A.add(sh);
  const tun = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 2400, 64, 1, true), new THREE.MeshBasicMaterial({ side: THREE.BackSide, map: texOf(4, 256, (x) => { const q = x.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, RED); q.addColorStop(.3, '#8a0400'); q.addColorStop(.7, '#2a0505'); q.addColorStop(1, INK); x.fillStyle = q; x.fillRect(0, 0, 4, 256); }) }));
  tun.scale.set(oBox.hw + 12, 1, oBox.hh + 12); tun.rotation.x = Math.PI / 2; tun.position.set(oC.x, oC.y, -14 - 1200); A.add(tun);
}
const T = {};
T.your = put(word('Your followers', 134, INK, { chars: true }), -440, 480); T.keep = put(word('keep', 400, INK, { chars: true }), -446, 130); T.ask = put(word('asking', 336, RED, { chars: true }), -436, -206);
T.ask2 = put(word('asking', 336, '#D9D3C8', {}), -436, -484, -6); T.ask3 = put(word('asking', 336, '#E6E1D8', {}), -436, -762, -8);
T.there = put(word('There’s', 134, INK, { chars: true }), -430, HY + 520); T.no = put(word('no', oSize, INK, { chars: true }), noX, noY); T.where = put(word('where', 366, INK, { chars: true }), -436, HY - 240); T.send = put(word('to send them.', 134, RED, { chars: true }), -430, HY - 420);
for (const k in T) A.add(T[k]);

// ---------- world C: dark, behind the hole. The 12 bubbles become a course page.
const CZ = -7200, C = new THREE.Group(); C.position.set(oC.x, oC.y, CZ); scene.add(C);
const PW = 828, PH = 1040, CYP = -250;                       // page slab size + centre
const rr = (x, a, b, w, h, r, c) => { x.fillStyle = c; x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); };
const tx = (x, s, a, b, size, c, wt = 700, al = 'left') => { x.fillStyle = c; setFont(x, size, wt); x.letterSpacing = `${-.025 * size}px`; x.textAlign = al; x.fillText(s, a, b); };
const play = (x, a, b, r, bg, fg) => { x.fillStyle = bg; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); x.fillStyle = fg; x.beginPath(); x.moveTo(a - r * .3, b - r * .45); x.lineTo(a + r * .5, b); x.lineTo(a - r * .3, b + r * .45); x.closePath(); x.fill(); };
const pageTex = (draw) => texOf(PW * 2, PH * 2, (x) => { x.scale(2, 2); x.fillStyle = '#fff'; x.fillRect(0, 0, PW, PH); draw(x); });
const LINE = '#E9E5DE', SOFT = '#F5F2EC';
const course = pageTex((x) => {
  rr(x, 44, 44, PW - 88, 420, 36, RED); play(x, PW / 2, 254, 84, '#fff', RED); rr(x, 84, 410, PW - 168, 12, 6, 'rgba(255,255,255,.35)'); rr(x, 84, 410, 250, 12, 6, '#fff');
  [['Lesson 1', 1], ['Lesson 2', 1], ['Lesson 3', 0]].forEach(([s, d], i) => { const y = 500 + i * 168; rr(x, 44, y, PW - 88, 144, 32, SOFT); play(x, 124, y + 72, 40, d ? RED : '#CFC9BF', '#fff'); tx(x, s, 196, y + 70, 54, INK); rr(x, 198, y + 94, d ? 330 : 240, 14, 7, '#D8D2C7'); if (d) { x.strokeStyle = RED; x.lineWidth = 11; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(676, y + 74); x.lineTo(696, y + 94); x.lineTo(732, y + 52); x.stroke(); } });
});
const community = pageTex((x) => {
  tx(x, 'Members', 48, 112, 66, INK, 800); ['#E10600', '#111012', '#FF6A55', '#8F1410'].forEach((c, i) => { x.fillStyle = '#fff'; x.beginPath(); x.arc(780 - 48 - i * 58, 90, 44, 0, 7); x.fill(); x.fillStyle = c; x.beginPath(); x.arc(780 - 48 - i * 58, 90, 38, 0, 7); x.fill(); });
  const msg = (y, me, w, h, c, a, n) => { const X = me ? PW - 48 - w : 148; if (!me) { x.fillStyle = a; x.beginPath(); x.arc(92, y + h - 40, 40, 0, 7); x.fill(); } rr(x, X, y, w, h, 44, c); for (let i = 0; i < n; i++) rr(x, X + 42, y + 44 + i * 44, (w - 84) * (i === n - 1 ? .62 : 1), 18, 9, me ? 'rgba(255,255,255,.75)' : '#CFC9BF'); };
  msg(178, 0, 500, 150, SOFT, INK, 2); msg(358, 1, 520, 194, RED, RED, 3); msg(582, 0, 430, 106, SOFT, '#FF6A55', 1); msg(718, 0, 540, 150, SOFT, '#8F1410', 2);
  rr(x, 44, 912, PW - 88, 92, 46, SOFT); rr(x, 92, 948, 230, 18, 9, '#CFC9BF'); x.fillStyle = RED; x.beginPath(); x.arc(PW - 92, 958, 36, 0, 7); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 9; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(PW - 92, 975); x.lineTo(PW - 92, 941); x.moveTo(PW - 107, 955); x.lineTo(PW - 92, 940); x.lineTo(PW - 77, 955); x.stroke();
});
const product = pageTex((x) => {
  rr(x, 44, 44, PW - 88, 560, 36, INK); const cx = PW / 2, cy = 330; // a box, drawn flat
  const poly = (c, ...p) => { x.fillStyle = c; x.beginPath(); p.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](cx + a, cy + b)); x.closePath(); x.fill(); };
  poly('#B00500', [-190, -70], [0, 20], [0, 210], [-190, 120]); poly(RED, [190, -70], [0, 20], [0, 210], [190, 120]); poly('#FF3B2E', [-190, -70], [0, -160], [190, -70], [0, 20]); poly('#fff', [-118, -104], [72, -14], [72, 44], [110, 26], [110, -32], [-80, -122]);
  tx(x, 'Your method,', 48, 706, 72, INK, 800); tx(x, 'packaged.', 48, 782, 72, INK, 800);
  rr(x, 44, 850, PW - 88, 146, 73, RED); tx(x, 'Get access', PW / 2, 944, 62, '#fff', 700, 'center');
});
const faceMat = (t) => std('#e9e9e9', { map: t, roughness: .7, clearcoat: 0, specularIntensity: 0 }), sideW = std('#EDE8DF');
const NCOL = 3, NROW = 4, tw = PW / NCOL, th = PH / NROW, tiles = [];
const page1 = new THREE.Group(); C.add(page1);
for (let r = 0; r < NROW; r++) for (let c = 0; c < NCOL; c++) {
  const t = course.clone(); t.wrapS = THREE.RepeatWrapping; t.repeat.set(-1 / NCOL, 1 / NROW); t.offset.set((c + 1) / NCOL, 1 - (r + 1) / NROW); t.needsUpdate = true;   // back cap is seen mirrored after the flip
  const kd = [0, 0, 1, 0, 2, 0, 1, 0, 0, 0, 2, 0][r * 3 + c], b = bubble(kd, faceMat(t)); page1.add(b);
  const sm = KIND[kd].side.clone(), sc = sm.color.clone(); b.userData.s.material = [KIND[kd].face, sm, b.userData.s.material[2]];
  tiles.push({ b, r, c, x: (c - 1) * tw, y: (1.5 - r) * th, i: r * 3 + c, sm, sc });
}
const mkPage = (t) => { const s = slab([faceMat(t), sideW, sideW]); s.userData.shape(PW, PH, 60, [48, 48, 48, 48], 8); const g = new THREE.Group(); g.add(s); C.add(g); return g; };
const PS = .93, PY = -300, solid = mkPage(course), page2 = mkPage(community), page3 = mkPage(product);
page1.add(solid); solid.position.y = CYP; page2.scale.setScalar(PS); page3.scale.setScalar(PS); page1.scale.setScalar(PS);
const G = {};
G.so = put(word('So we', 134, PAPER, { chars: true }), -436, 640); G.build = put(word('build it', 262, PAPER, { chars: true }), -442, 410); G.with = put(word('with you.', 134, RED, { chars: true }), -436, 276);
G.y1 = put(word('Your', 134, PAPER, { chars: true }), -436, 622); G.course = put(word('course', 292, RED, { chars: true, max: 830 }), -444, 406);
G.y2 = put(word('Your', 134, PAPER, { chars: true }), -436, 622); G.comm = put(word('community', 186, RED, { chars: true, max: 830 }), -440, 434);
G.y3 = put(word('Your', 134, PAPER, { chars: true }), -436, 622); G.prod = put(word('product', 262, RED, { chars: true, max: 830 }), -442, 400);
for (const k in G) C.add(G[k]);

// ---------- world E: paper, logo. The mark is traced from library/assets/launchback_mark.png
const E = new THREE.Group(); E.position.set(0, 0, 30000); scene.add(E);
const ms = 2.15, mk = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo']((x - 119) * ms, (104 - y) * ms)); return new THREE.ExtrudeGeometry(s, { depth: 44, bevelEnabled: true, bevelSize: 1.2, bevelThickness: 3, bevelSegments: 2 }); };
const redM = std(new THREE.Color(RED).multiplyScalar(.86), { roughness: .45 }), mark = new THREE.Group(); E.add(mark);
const up = new THREE.Mesh(mk([[51.7, 5], [97.6, 71], [66, 71], [66, 203.5], [38, 203.5], [38, 71], [5.6, 71]]), redM);
const dia = new THREE.Mesh(mk([[219.7, 5], [142, 22.5], [166, 45.5], [66, 160.5], [66, 203], [219.9, 30]]), redM);
const bee = new THREE.Mesh(mk([[219.9, 30], [178.2, 74.2], [188.1, 64.5], [191.5, 68.2], [193.9, 74.5], [193.6, 85.4], [189.6, 93.5], [182.9, 99.8], [177.1, 101.8], [168.5, 102.4], [146.6, 127.4], [179.1, 128.2], [195.8, 145.5], [167, 175.8], [102.9, 176.2], [80, 203.5], [177.5, 203.5], [233.4, 146], [205.6, 115.1], [215.5, 100.4], [219.8, 87.5]]), redM);
[up, dia, bee].forEach((m) => { m.castShadow = m.receiveShadow = true; mark.add(m); });
{ const pg = new THREE.PlaneGeometry(9000, 9000), p = new THREE.Mesh(pg, new THREE.MeshBasicMaterial({ color: PAPER })); p.position.z = -60; const s = new THREE.Mesh(pg, new THREE.ShadowMaterial({ opacity: .2 })); s.position.z = -58; s.receiveShadow = true; E.add(p, s); }
const L = {};
L.name = put(word('LaunchBack', 168, INK, { chars: true, align: 'c' }), 0, -104); L.sub1 = put(word('We build it with creators.', 76, INK, { wt: 600, align: 'c' }), 0, -212);
L.dm = put(word('DM', 190, INK, { chars: true }), -418, -502);
for (const k in L) E.add(L[k]);
const btn = new THREE.Group(), buildTex = texOf(1048, 456, (x) => { x.fillStyle = RED; x.fillRect(0, 0, 1048, 456); x.fillStyle = '#fff'; x.font = '800 300px IT'; x.letterSpacing = '-10px'; x.textAlign = 'center'; x.fillText('BUILD', 520, 334); });
{ const s = slab([std('#ececec', { map: buildTex }), KIND[0].side, KIND[0].side]); s.userData.shape(524, 228, BD, [84, 84, 84, 84], 16); const t = new THREE.Mesh(tailGeo, KIND[0].side); t.castShadow = true; t.position.set(140, -122, 0); t.scale.x = -1; t.material = KIND[0].side.clone(); t.material.side = THREE.DoubleSide; btn.add(s, t); E.add(btn); }
// red launch wipe: an arrow the width of the frame, parented to the camera
const wipe = new THREE.Mesh(new THREE.ShapeGeometry((() => { const s = new THREE.Shape(); [[0, 0], [1250, -900], [620, -900], [620, -4200], [-620, -4200], [-620, -900], [-1250, -900]].forEach(([x, y], i) => s[i ? 'lineTo' : 'moveTo'](x, y)); return s; })()), new THREE.MeshBasicMaterial({ color: RED })); wipe.position.z = -D0; cam.add(wipe); scene.add(cam);

// ---------- bubbles of world A
const swarm = [];
// [x,y,z] rest around the hook, kind, in-frame, scale
[[335, 765, 120, 0, 2, 1], [-330, 760, -0, 1, 7, .8], [520, 235, 160, 1, 18, .85], [95, 880, 60, 2, 11, .62], [300, -475, 260, 0, 21, 1.15], [-300, -560, 180, 0, 27, 1.05], [40, -690, 90, 1, 31, .85], [400, -780, 40, 2, 34, .8], [-420, -880, 320, 0, 37, .9], [180, -940, 300, 0, 39, 1.0], [-560, -330, 420, 0, 41, .8], [-100, 700, 260, 0, 36, .66]].forEach(([x, y, z, k, at, s], i) => { const b = bubble(k); A.add(b); swarm.push({ b, x, y, z, at, s, i }); });
const LEAD = 4;                                               // the loop bubble: the sent DM comes out of the lens on frame 0 and lands as this question

const focus = { z: 0 };
const camKeys = (f) => {                                      // returns camera position, look roll, focus distance, aperture
  // A: slow push, whip down to "no where", dive through the o, brake in C
  const wd = qio(P(f, 47, 63)), dv = P(f, 92, 116);
  let x = 0, y = 40, z = D0 + 60 - f * 2.2, rz = 0, ry = 0, rx = 0, foc = null, ap = lerp(12, 60, P(f, 0, 18));
  if (f < 116) {
    y = lerp(40, HY + 40, wd); rz = .035 * Math.sin(wd * Math.PI) - .02 * (1 - P(f, 0, 47)); ry = lerp(-.10, .04, P(f, 0, 50));
    const e = qi(dv); x = lerp(0, oC.x, qio(P(f, 88, 104))); y = lerp(y, oC.y, qio(P(f, 88, 104)));
    z = lerp(z, -1500, e); rz += -.12 * Math.sin(P(f, 90, 116) * Math.PI); ry *= 1 - P(f, 86, 100); foc = z > 700 ? z : lerp(700, D0 + 1500 + 500, cl((700 - z) / 2200));
  } else if (f < 3.0 * 72 + 6) {
    const e = qo(P(f, 116, 132)), u = P(f, 132, 222);
    x = oC.x; y = oC.y; z = lerp(-1500, CZ + D0, e) - u * 150; ry = lerp(.0, .10, qio(P(f, 126, 160))) - .20 * qio(P(f, 162, 214)); x += Math.sin(ry) * 0; foc = z - CZ; rz = .03 * (1 - e);
  } else {
    const e = qo(P(f, 222, 246)); x = lerp((52 - 119) * ms, 0, e); y = lerp((104 - 125) * ms, 0, e); z = 30000 + lerp(120, D0, e) - P(f, 246, 300) * 90; foc = z - 30000; ry = -.10 * (1 - P(f, 226, 262)); ap = lerp(34, 8, P(f, 284, 296));
  }
  return { x, y, z, rx, ry, rz, foc, ap };
};
const orbit = new THREE.Vector3();
function setTime(f, jl, kfrac) {                               // f in frames (fractional), jl = lens/light jitter [-1..1]x4
  const k = camKeys(f), world = f < 116 ? 0 : f < 222 ? 1 : 2;
  A.visible = f < 118; C.visible = f > 92 && f < 222; E.visible = f >= 222;
  scene.background = BG[world === 2 ? 0 : 1];
  // orbit the camera round the focus point by ry
  const F = Math.max(200, k.foc); cam.rotation.set(k.rx, k.ry, k.rz, 'YXZ'); cam.position.set(k.x + Math.sin(k.ry) * F, k.y, k.z - F + Math.cos(k.ry) * F);
  const a = k.ap; orbit.set(jl[0] * a, jl[1] * a, 0).applyEuler(cam.rotation); cam.position.add(orbit); cam.userData.shear = [-jl[0] * a / F, -jl[1] * a / F];
  const cx = k.x, cy = world === 0 ? k.y : k.y, cz = world === 0 ? 0 : world === 1 ? CZ : 30000;
  sun.target.position.set(cx, cy, cz); sun.position.set(cx - 1100 + jl[2] * 330, cy + 2300 + jl[3] * 330, cz + 3000);

  // --- A
  if (A.visible) {
    enter(T.your, f, -30); enter(T.keep, f, -12, { from: [0, -260, 900], st: 1.5 }); enter(T.ask, f, 8, { from: [0, -200, 1300], st: 1.4, rx: -.8, dur: 9 });
    enter(T.ask2, f, 20, { from: [0, 290, 0], rx: 0, dur: 7 }); enter(T.ask3, f, 28, { from: [0, 290, 0], rx: 0, dur: 7 });
    enter(T.there, f, 52, { st: .5 }); enter(T.no, f, 55, { from: [0, 420, 700], st: 3 }); enter(T.where, f, 62, { from: [0, -200, 800], st: 1 }); enter(T.send, f, 72, { st: .55 });
    for (const s of swarm) {
      const L0 = s.i === LEAD, t = P(f, s.at, s.at + 9), e = L0 ? 1 : back(t); s.b.visible = (L0 || f >= s.at) && f < 112;
      const w = f + s.i * 13, px = s.x + 14 * Math.sin(w * .07), py = s.y + 16 * Math.sin(w * .09 + s.i);
      // after the whip each bubble drops into the o, one after another
      const d0 = 56 + s.i * 3.1, d = P(f, d0, d0 + 17), fall = P(f, 46 + s.i * .5, 62 + s.i * .5);
      let X = px, Y = py + (1 - e) * (s.y > 500 ? 300 : -300), Z = s.z + (1 - e) * 500, S = s.s * lerp(.2, 1, e), RZ = -.1 + .3 * (rnd(s.i) - .5) + (1 - e) * .8, RX = .1 * Math.sin(w * .08), RY = .35 * Math.sin(w * .05 + s.i);
      if (L0 && f < 16) { const l = qio(P(f, -1, 15)); X = lerp(-222, X, l); Y = lerp(-128, Y, l); Z = lerp(D0 - 700, Z, l); RZ = lerp(-.07, RZ, l); RX = lerp(.12, RX, l); RY = lerp(-.12, RY, l) + Math.sin(l * Math.PI) * .5; }
      if (fall > 0) { const hx = oC.x + 60 + rnd(s.i + 5) * 300, hy = oC.y + 900 + rnd(s.i + 9) * 260; const q = qio(fall); X = lerp(X, hx, q); Y = lerp(Y, hy, q); Z = lerp(Z, 420, q); RZ += q * 1.2; }
      if (d > 0) { const q = qi(d); X = lerp(X, oC.x, qo(Math.min(1, d * 1.35))); Y = lerp(Y, oC.y, qo(Math.min(1, d * 1.25))); Z = 420 + 260 * Math.sin(d * Math.PI) * (1 - d) - q * 1500; S = lerp(s.s, .62, Math.min(1, d * 1.5)); RZ += d * 2.4; RX += d * 1.6; }
      s.b.position.set(X, Y, Z); s.b.rotation.set(RX, RY, RZ); s.b.scale.setScalar(S);
    }
  }
  // --- C
  if (C.visible) {
    const land = 126;
    for (const t of tiles) {
      const a = t.i * 7.3, st = (t.r + t.c) * 1.15, e = qio(P(f, 108 + st, land + st)), fl = qio(P(f, 134 + st * 1.25, 146 + st * 1.25)), join = qio(P(f, 146 + st * .6, 155 + st * .6));
      const sx = Math.cos(a) * (340 + 160 * rnd(t.i)), sy = Math.sin(a) * (520 + 220 * rnd(t.i + 3)) , sz = 900 + 1900 * rnd(t.i + 20);
      const gap = 1 + .075 * (1 - join), b = t.b, w = lerp(BW * .9, tw + 2, join), h = lerp(BH * .98, th + 2, join);
      const X = lerp(sx, t.x * gap, e), Y = lerp(sy, CYP + t.y * gap, e), Z = lerp(sz, 0, e) + 150 * Math.sin(fl * Math.PI);
      b.position.set(X, Y, Z); b.rotation.set((1 - e) * 1.5 * (rnd(t.i) - .3), Math.PI * fl + (1 - e) * 1.2, (1 - e) * 2 * (rnd(t.i + 2) - .5)); 
      const o = (r, c) => t.r === r && t.c === c ? 48 : 0, br = (v) => lerp(BR * .9, v, join);   // x is mirrored by the flip
      b.userData.s.userData.shape(w, h, lerp(BD, 60, join), [br(o(0, 2)), br(o(0, 0)), br(o(3, 0)), br(o(3, 2))], lerp(16, .02, join));
      t.sm.color.copy(t.sc).lerp(sideW.color, qio(P(f, 138 + st * 1.25, 146 + st * 1.25)));
      const tl = 1 - qo(P(f, land - 6 + st, land + 5 + st)); b.userData.t.visible = tl > .02; b.userData.t.scale.setScalar(Math.max(.01, tl));
      b.visible = f < 159;
    }
    const s2 = 180, s3 = 198, out = (g, at, dir) => { const u = P(f, at - 5, at + 6), v = qi(u); g.position.x += dir * 1500 * v; g.rotation.y += dir * -.7 * v; g.rotation.z += dir * -.12 * v; };
    const inn = (g, at, dir) => { const v = 1 - qo(P(f, at - 4, at + 9)); g.position.set(dir * 1300 * v, PY, -700 * v); g.rotation.set(0, dir * .9 * v, dir * .1 * v); g.visible = f > at - 4 && f < 222; };
    const pulse = qo(P(f, 158, 162)) * (1 - qio(P(f, 162, 170)));
    page1.position.set(0, PY - CYP * PS, pulse * 90); solid.visible = f >= 159; page1.rotation.set(0, 0, 0); out(page1, s2, -1); page1.visible = f < s2 + 8;
    inn(page2, s2, 1); out(page2, s3, -1); inn(page3, s3, 1);
    // words
    const lift = (g, at) => { const u = qi(P(f, at - 4, at + 1)); g.position.y = g.userData.base[1] + 420 * u; g.position.z = 500 * u; g.visible = f < at + 1; };
    enter(G.so, f, 114, { st: .6 }); enter(G.build, f, 120, { st: 1, from: [0, -200, 1000] }); enter(G.with, f, 133, { st: .7 });
    [G.so, G.build, G.with].forEach((g) => lift(g, 161));
    enter(G.y1, f, 159, { st: .3, dur: 5 }); enter(G.course, f, 160, { st: .4, from: [0, -160, 650], dur: 5 }); [G.y1, G.course].forEach((g) => lift(g, 179));
    enter(G.y2, f, 177, { st: .3, dur: 5 }); enter(G.comm, f, 178, { st: .3, from: [0, -160, 650], dur: 5 }); [G.y2, G.comm].forEach((g) => lift(g, 197));
    enter(G.y3, f, 195, { st: .3, dur: 5 }); enter(G.prod, f, 196, { st: .35, from: [0, -160, 650], dur: 5 });
    const go = qi(P(f, 211, 222)); page3.position.y += 2300 * go; [G.y3, G.prod].forEach((g) => { g.position.y = g.userData.base[1] + 1500 * go; });
  }
  // --- wipe + E
  wipe.visible = f >= 211 && f < 222; wipe.position.y = lerp(-1000, 2050, qi(P(f, 211, 221)));
  if (E.visible) {
    const d = qo(P(f, 226, 240)), c = qo(P(f, 231, 245)); dia.position.set(-300 * (1 - d) * .67, -300 * (1 - d) * .75, -60 * (1 - d) - .5); dia.scale.setScalar(Math.max(.01, d)); bee.position.set(900 * (1 - c), -200 * (1 - c), -1); bee.rotation.z = -.8 * (1 - c);
    const m = qio(P(f, 227, 241)); mark.position.set(0, 330 * m, 0); mark.scale.setScalar(lerp(1.25, 1, m)); mark.rotation.y = .45 * Math.sin(P(f, 230, 262) * Math.PI) * (1 - P(f, 230, 262)) + .1 * Math.sin(P(f, 256, 300) * Math.PI);
    enter(L.name, f, 235, { st: .8, from: [0, -230, 260] }); enter(L.sub1, f, 243, { from: [0, -110, 300] }); enter(L.dm, f, 247, { st: 1.5, from: [-200, -200, 600] });
    const bi = back(P(f, 249, 259)), press = Math.sin(P(f, 268, 275) * Math.PI), go = qi(P(f, 288, 300)); btn.visible = f >= 249;
    btn.position.set(lerp(192, 8, go), lerp(-440, -112, go) - 400 * (1 - bi), 70 + 900 * (1 - bi) - press * 50 + (D0 - 90 - 640) * go); btn.scale.setScalar(1 - .13 * press); btn.rotation.set(-.12 + .3 * go, .16 - .1 * go, .05 + .15 * go + .6 * (1 - bi));
  }
}
const BG = [new THREE.Color(PAPER), new THREE.Color(INK)];

// ---------- accumulation
let acc, sub, quadS, quadC, addM, outM, rw = 0, rh = 0;
function size(w, h) {
  if (w === rw && h === rh) return; rw = w; rh = h; cv.width = w; cv.height = h; R.setSize(w, h, false); acc?.dispose(); sub?.dispose();
  sub = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: true }); acc = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, depthBuffer: false });
  const vs = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}';
  addM = new THREE.ShaderMaterial({ uniforms: { t: { value: sub.texture }, w: { value: 1 } }, vertexShader: vs, fragmentShader: 'uniform sampler2D t;uniform float w;varying vec2 v;void main(){gl_FragColor=vec4(min(texture2D(t,v).rgb,vec3(1.6))*w,1.);}', blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthTest: false, depthWrite: false });
  outM = new THREE.ShaderMaterial({ uniforms: { t: { value: acc.texture } }, vertexShader: vs, fragmentShader: 'uniform sampler2D t;varying vec2 v;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}void main(){vec3 c=clamp(texture2D(t,v).rgb,0.,1.);c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));c+=(h(gl_FragCoord.xy)-.5)/255.;gl_FragColor=vec4(c,1.);}', depthTest: false });
  quadS = new THREE.Scene(); quadS.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), addM)); quadC = new THREE.Camera();
}
window.renderFrame = (f, N, w, h) => {
  size(w, h); R.setRenderTarget(acc); R.setClearColor(0, 1); R.clear();
  const fb = f, q = quadS.children[0];
  for (let i = 0; i < N; i++) {
    const a = 2 * Math.PI * halton(i + 1, 2), r = Math.sqrt(halton(i + 1, 3)), a2 = 2 * Math.PI * halton(i + 1, 5), r2 = Math.sqrt(halton(i + 1, 7));
    setTime(fb + (i + .5) / N - .5, [r * Math.cos(a), r * Math.sin(a), r2 * Math.cos(a2), r2 * Math.sin(a2)]);
    cam.updateProjectionMatrix(); const e = cam.projectionMatrix.elements; e[8] += e[0] * cam.userData.shear[0] * 1 + (halton(i + 1, 11) - .5) * 2 / w; e[9] += e[5] * cam.userData.shear[1] + (halton(i + 1, 13) - .5) * 2 / h; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    R.setRenderTarget(sub); R.setClearColor(0, 1); R.autoClear = true; R.render(scene, cam);
    q.material = addM; addM.uniforms.w.value = 1 / N; R.setRenderTarget(acc); R.autoClear = false; R.render(quadS, quadC); R.autoClear = true;
  }
  q.material = outM; R.setRenderTarget(null); R.render(quadS, quadC);
  const g = R.getContext(), px = new Uint8Array(w * h * 4); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, px);
  let s = ''; for (let i = 0; i < px.length; i += 32768) s += String.fromCharCode.apply(null, px.subarray(i, i + 32768)); return btoa(s);
};
window.info = { oBox, oC }; window.ready = true;
