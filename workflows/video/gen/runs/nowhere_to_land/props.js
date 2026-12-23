// Original props for "nowhere to land", drawn with three.js on a transparent canvas:
//   globe   an Earth made of question bubbles (one full turn in LOOP frames, so it loops)
//   q0 q1   single question bubbles for the ring of words (one full wobble in LOOP frames)
//   ring ringv capout capland   the words, letter by letter; dust   a landing puff
//   page    a flag that unfolds into a course page (UNFOLD frames, then it waves; the last panel hangs free)
import * as THREE from 'three';
import '/run/topojson-client.min.js';
const RED = '#E10600', INK = '#111012', cv = document.getElementById('c');
const Q = new URLSearchParams(location.search), LOOP = 225, TAU = Math.PI * 2;
const cl = (x) => Math.min(1, Math.max(0, x)), P = (f, a, b) => cl((f - a) / (b - a)), rnd = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const back = (t) => { const s = 1.3, u = t - 1; return 1 + (s + 1) * u * u * u + s * u * u; };
await Promise.all([400, 700, 800].map((w) => document.fonts.load(`${w} 40px IT`)).concat(document.fonts.load('40px LG')));
const spring = (t) => t <= 0 ? 0 : 1 - Math.exp(-.2 * t) * Math.cos(.42 * t);      // t in frames: pops past 1, settles in ~18
const R = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, preserveDrawingBuffer: true });
R.setClearColor(0, 0); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.outputColorSpace = THREE.SRGBColorSpace;
const img = (u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = u; });
const mark = await img('/run/mark.png');
function texOf(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; return t; }
const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .55, ...o });

// ---------- one speech bubble: rounded box with a tail, "?" on the face
const BW = 100, BH = 82;
function bubbleGeo(depth) {
  const s = new THREE.Shape(), w = BW / 2, h = BH / 2, r = 27;
  s.moveTo(-w + r, h); s.lineTo(w - r, h); s.quadraticCurveTo(w, h, w, h - r); s.lineTo(w, -h + r); s.quadraticCurveTo(w, -h, w - r, -h);
  s.lineTo(-w + 40, -h); s.lineTo(-w + 14, -h - 20); s.lineTo(-w + 18, -h + 1); s.quadraticCurveTo(-w, -h + 4, -w, -h + r); s.lineTo(-w, h - r); s.quadraticCurveTo(-w, h, -w + r, h);
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 4, bevelThickness: 5, bevelSegments: 3, curveSegments: 6 });
  const p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 130 + .5, p.getY(i) / 130 + .5);
  return g;
}
const qTex = (bg, fg) => texOf(256, 256, (x) => { x.fillStyle = bg; x.fillRect(0, 0, 256, 256); x.fillStyle = fg; x.font = '800 142px IT'; x.textAlign = 'center'; x.fillText('?', 128, 178); });
const mats = (bg, fg) => [std('#fff', { map: qTex(bg, fg) }), std(new THREE.Color(bg).multiplyScalar(.8))];

const scenes = {};
const lit = (sc, k = 1) => { sc.add(new THREE.HemisphereLight('#ffffff', '#27324a', 1.1 * k)); const d = new THREE.DirectionalLight('#ffffff', 3.1 * k); d.position.set(-700, 800, 1100); d.castShadow = true; d.shadow.mapSize.set(2048, 2048); Object.assign(d.shadow.camera, { left: -700, right: 700, top: 700, bottom: -700, near: 1, far: 3000 }); d.shadow.radius = 4; d.shadow.normalBias = 2; sc.add(d); };

// ---------- globe
{
  const sc = new THREE.Scene(); lit(sc);
  const land = topojson.feature(await (await fetch('/run/land-110m.json')).json(), 'land');
  const mc = document.createElement('canvas'); mc.width = 720; mc.height = 360; const mx = mc.getContext('2d', { willReadFrequently: true });   // white = land
  mx.fillStyle = '#fff'; (land.features || [land]).forEach((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates).forEach((poly) => { mx.beginPath(); poly.forEach((ring) => ring.forEach(([lo, la], i) => mx[i ? 'lineTo' : 'moveTo']((lo + 180) * 2, (90 - la) * 2))); mx.fill('evenodd'); }));
  const px = mx.getImageData(0, 0, 720, 360).data, isLand = (lo, la) => { let n = 0; for (const [a, b] of [[0, 0], [5, 0], [-5, 0], [0, 5], [0, -5]]) { const X = ((Math.round((lo + a + 180) * 2) % 720) + 720) % 720, Y = Math.min(359, Math.max(0, Math.round((90 - la - b) * 2))); n += px[(Y * 720 + X) * 4 + 3] > 127; } return n >= 3; };
  const pal = Q.get('pal') === 'brand' ? [mats('#ffffff', RED), mats(RED, '#ffffff')] : [mats('#3F9BE8', '#ffffff'), mats('#3DA93F', '#ffffff')];
  const N = +(Q.get('n') || 260), RAD = 398, geo = bubbleGeo(16), sets = [[], []], inst = [], M = new THREE.Matrix4(), G = new THREE.Group(); sc.add(G);
  for (let i = 0; i < N; i++) {
    const y = 1 - (i + .5) * 2 / N, r = Math.sqrt(1 - y * y), a = i * 2.399963, n = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    const la = Math.asin(y) * 57.2958, lo = Math.atan2(n.x, n.z) * 57.2958;
    const m = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3().crossVectors(up, n).normalize(), Y = new THREE.Vector3().crossVectors(n, X);
    m.matrix.makeBasis(X, Y, n); m.quaternion.setFromRotationMatrix(m.matrix); m.rotateZ((rnd(i) - .5) * .5); m.position.copy(n).multiplyScalar(RAD - 14 + rnd(i + 900) * 12);
    m.scale.setScalar(.8 + rnd(i + 400) * .14); m.updateMatrix(); sets[isLand(lo, la) ? 1 : 0].push(m.matrix.clone());
  }
  sets.forEach((s, k) => { const im = new THREE.InstancedMesh(geo, pal[k], s.length); s.forEach((m, i) => im.setMatrixAt(i, m)); inst.push(...s.map((m, i) => ({ im, i, m, n: new THREE.Vector3().setFromMatrixPosition(m).normalize(), k: 3 + Math.floor(rnd(i + k * 500) * 4), p: rnd(i * 3 + k * 77 + 5) }))); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; G.add(im); });
  const core = new THREE.Mesh(new THREE.SphereGeometry(RAD - 12, 64, 48), std(Q.get('pal') === 'brand' ? '#8f0a06' : '#14406b')); core.receiveShadow = true; G.add(core);
  const T = new THREE.Group(); T.rotation.set(.28, 0, .2); sc.add(T); T.add(G);
  scenes.globe = { sc, w: 1000, h: 1000, set: (f) => { G.rotation.y = 1.15 + f / LOOP * TAU * 2; T.rotation.z = .2 + .09 * Math.sin(f / LOOP * TAU * 3);     // two turns a loop, rocking; bubbles hop out of the crowd one by one
    inst.forEach((o) => { const h = 46 * Math.max(0, Math.sin((o.k * f / LOOP + o.p) * TAU)) ** 5; M.copy(o.m); const c = 1 + h / 110; M.scale(new THREE.Vector3(c, c, c)); M.setPosition(new THREE.Vector3().setFromMatrixPosition(o.m).addScaledVector(o.n, h)); o.im.setMatrixAt(o.i, M); });
    sets.forEach((_, k) => { const im = inst.find((o) => o.im === G.children[k]).im; im.instanceMatrix.needsUpdate = true; }); } };
}
// ---------- single bubbles
[['#ffffff', RED], [RED, '#ffffff']].forEach(([bg, fg], k) => {
  const sc = new THREE.Scene(); lit(sc); const m = new THREE.Mesh(bubbleGeo(22), mats(bg, fg)); m.scale.setScalar(2.3); m.position.z = -30; const g = new THREE.Group(); g.add(m); sc.add(g);
  scenes['q' + k] = { sc, w: 400, h: 400, set: (f) => { const p = f / LOOP * Math.PI * 2; g.rotation.set(.25 * Math.sin(5 * p + k), .6 * Math.sin(4 * p + k * 2), .25 * Math.sin(7 * p + k)); g.scale.setScalar(.92 + .1 * Math.sin(8 * p + k * 2)); } };
});
// ---------- flag that unfolds into a course page: 3 panels, hinged top to bottom, left edge on the pole
{
  const W = 760, H = 380, PN = 3, SEGX = 48, SEGY = 16;
  const rr = (x, a, b, w, h, r, c) => { x.fillStyle = c; x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); };
  const tx = (x, s, a, b, z, c, wt = 700, al = 'left') => { x.fillStyle = c; x.font = `${wt} ${z}px IT`; x.letterSpacing = `${-.03 * z}px`; x.textAlign = al; x.fillText(s, a, b); };
  const play = (x, a, b, r, bg, fg) => { x.fillStyle = bg; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); x.fillStyle = fg; x.beginPath(); x.moveTo(a - r * .3, b - r * .45); x.lineTo(a + r * .52, b); x.lineTo(a - r * .3, b + r * .45); x.fill(); };
  const page = texOf(W * 2, H * PN * 2, (x) => {
    x.scale(2, 2); x.fillStyle = '#fff'; x.fillRect(0, 0, W, H * PN);
    x.drawImage(mark, W / 2 - 137, 62, 274, 240);                                    // panel 1: the flag, just the logo
    rr(x, 44, H + 16, W - 88, H - 40, 36, RED); play(x, W / 2, H + 176, 82, '#fff', RED); rr(x, 84, H + 312, W - 168, 12, 6, 'rgba(255,255,255,.35)'); rr(x, 84, H + 312, 230, 12, 6, '#fff');
    ['Lesson 1', 'Lesson 2'].forEach((s, i) => { const y = 2 * H + 12 + i * 176; rr(x, 44, y, W - 88, 152, 34, '#F3EFE8'); play(x, 128, y + 76, 42, RED, '#fff'); tx(x, s, 206, y + 94, 62, INK, 700); });
  });
  const backM = std('#d9d6d0', { side: THREE.BackSide, roughness: .9 });
  const sc = new THREE.Scene(); lit(sc, .92); const panels = [];
  for (let k = 0; k < PN; k++) {
    const g = new THREE.PlaneGeometry(W, H, SEGX, SEGY), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - (k + 1 - uv.getY(i)) / PN);
    const f = new THREE.Mesh(g, std('#fff', { map: page, side: THREE.FrontSide, roughness: .9 })), b = new THREE.Mesh(g, backM); [f, b].forEach((m) => { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; sc.add(m); }); panels.push(g);
  }
  scenes.page = { sc, w: 1000, h: 1400, set: (f) => {
    // f counts from the plant; panel 2 opens 5..15, panel 3 opens 12..23
    const A = [0, Math.PI * (1 - back(P(f, 5, 15))), Math.PI * (1 - back(P(f, 12, 23)))], ph = f / 30 * 8.5; let top = H * 1.5, tz = 0, ang = 0;
    panels.forEach((g, k) => {
      ang += k % 2 ? -A[k] : A[k]; const dy = -Math.cos(ang), dz = Math.sin(ang), p = g.attributes.position;
      for (let j = 0; j <= SEGY; j++) for (let i = 0; i <= SEGX; i++) {
        const u = i / SEGX, v = j / SEGY, d = v * H, free = u * (.55 + .45 * (k + v) / PN), wv = Math.sin(u * 7.5 - ph + (k + v) * .55) * 58 * free;
        p.setXYZ(j * (SEGX + 1) + i, (u - .5) * W - 14 * free * Math.sin(ph * .5), top + dy * d + Math.sin(u * 5 - ph) * 17 * free, tz + dz * d + wv - 46 * (k ? cl(A[1] / Math.PI) : 0) - 46 * (k > 1 ? cl(A[2] / Math.PI) : 0));
      }
      top += dy * H; tz += dz * H; p.needsUpdate = true; g.computeVertexNormals();
    });
  } };
}
// ---------- words, letter by letter (2D canvas): every letter pops in on a spring, then keeps bobbing
const c2 = document.createElement('canvas'), g2 = c2.getContext('2d'), LG = (z) => { g2.font = `${z}px LG`; };
const letters = (str, z, tr) => { LG(z); let x = 0; const o = [...str].map((ch) => { const w = g2.measureText(ch).width, r = { ch, x: x + w / 2 }; x += w - tr * z; return r; }); return { o, w: x + tr * z }; };
const glyph = (ch, x, y, rot, sx, sy, z, col) => { g2.save(); g2.translate(x, y); g2.rotate(rot); g2.scale(sx, sy); LG(z); g2.textAlign = 'center'; g2.fillStyle = col; g2.fillText(ch, 0, 0); g2.restore(); };
const beat = (f, i, k) => Math.sin((k * f / LOOP) * TAU - i * .75);
function ring(f, main) {                // centre 750,750; baseline radius 457.5; "your" slides in 64 degrees over 26 frames, exactly like the two bubbles
  const RB = 457.5, put = (str, z, mid, col, pop) => { const L = letters(str, z, .03); L.o.forEach((l, i) => {
    const s = pop == null ? 1 : spring(f - pop - i * 1.6); if (s <= 0) return; const a = mid + (l.x - L.w / 2) / RB, q = RB + 13 * beat(f, i, 8) - (1 - Math.min(1, s)) * 120;
    glyph(l.ch, 750 + q * Math.sin(a), 750 - q * Math.cos(a), a + .07 * beat(f, i + 2, 8), s, s * (1 + .05 * beat(f, i + 1, 8)), z, col); }); };
  const e = main ? 1 - (1 - cl(f / 26)) ** 2 : 0; put('your', 303, (-1 + 64 * (1 - e)) / 57.2958, RED); if (main) put('followers', 262, 179 / 57.2958, '#fff', 15);
}
function caption(f, lines, z, x0, y0, lead, t0, st, drop) {
  let n = 0; lines.forEach((str, r) => letters(str, z, .03).o.forEach((l) => {
    if (l.ch === ' ') return; const i = n++, t = f - t0 - i * st; if (t <= 0) return; const s = spring(t), b = beat(f, i, 9), fall = drop ? 260 * Math.max(0, 1 - t / 4) ** 2 : 0, sq = drop ? .32 * Math.exp(-.3 * Math.max(0, t - 4)) * Math.cos(.7 * (t - 4)) * (t > 4) : 0;
    glyph(l.ch, x0 + l.x, y0 + r * lead - fall - 7 * Math.max(0, b), .045 * b + (1 - Math.min(1, s)) * .5, (drop ? Math.min(1, t / 3) : s) * (1 + sq), (drop ? Math.min(1, t / 3) : s) * (1 - sq), z, '#fff'); }));
}
const flat = {
  ring: { w: 1500, h: 1500, draw: (f) => ring(f, true) }, ringv: { w: 1500, h: 1500, draw: (f) => ring(f, false) },
  capout: { w: 1080, h: 560, draw: (f) => caption(f, ['are out', 'there'], 169.8, 268, 246, 141, 0, 1.3, false) },          // window of a 1080x1920 frame, y 580..1140
  capland: { w: 1080, h: 700, draw: (f) => caption(f, ['land'], 282, 230, 566, 0, 0, 1.6, true) },                            // window y 480..1180
  dust: { w: 900, h: 420, draw: (f) => { for (let i = 0; i < 90; i++) { const a = rnd(i) * TAU, v = 90 + 330 * rnd(i + 200), life = 15 + 13 * rnd(i + 50), t = f / life; if (t >= 1) continue; const e = 1 - (1 - t) ** 2.6, x = 450 + Math.cos(a) * v * e, y = 330 + Math.sin(a) * v * .16 * e - (60 + 190 * rnd(i + 90)) * 4 * t * (1 - t) * .55, r = (5 + 24 * rnd(i + 30) ** 2) * (1 + 1.3 * t); const g = g2.createRadialGradient(x, y, 0, x, y, r); const al = (1 - t) ** 1.1; g.addColorStop(0, `rgba(226,231,242,${al})`); g.addColorStop(.55, `rgba(186,195,215,${al * .75})`); g.addColorStop(1, 'rgba(140,150,175,0)'); g2.fillStyle = g; g2.beginPath(); g2.arc(x, y, r, 0, 7); g2.fill(); } } },
};
window.renderProp = (name, f) => {
  if (flat[name]) { const o = flat[name]; c2.width = o.w; c2.height = o.h; o.draw(f); return c2.toDataURL('image/png').split(',')[1]; }
  const s = scenes[name], cam = new THREE.PerspectiveCamera(2 * Math.atan(s.h / 2 / 3200) * 57.29578, s.w / s.h, 100, 6000); cam.position.z = 3200;
  R.setPixelRatio(1); R.setSize(s.w, s.h, false); s.set(f); R.render(s.sc, cam); return cv.toDataURL('image/png').split(',')[1];
};
window.ready = true;
