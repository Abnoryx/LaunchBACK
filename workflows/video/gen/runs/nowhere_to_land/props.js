// Original props for "nowhere to land", drawn with three.js on a transparent canvas:
//   globe   an Earth made of question bubbles (one full turn in LOOP frames, so it loops)
//   q0 q1   single question bubbles for the ring of words (one full wobble in LOOP frames)
//   page    a flag that unfolds into a course page (UNFOLD frames, then it waves; the last panel hangs free)
import * as THREE from 'three';
import '/run/topojson-client.min.js';
const RED = '#E10600', INK = '#111012', cv = document.getElementById('c');
const Q = new URLSearchParams(location.search), LOOP = 240;
const cl = (x) => Math.min(1, Math.max(0, x)), P = (f, a, b) => cl((f - a) / (b - a)), rnd = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const back = (t) => { const s = 1.3, u = t - 1; return 1 + (s + 1) * u * u * u + s * u * u; };
await Promise.all([400, 700, 800].map((w) => document.fonts.load(`${w} 40px IT`)));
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
  const N = +(Q.get('n') || 260), RAD = 398, geo = bubbleGeo(16), sets = [[], []], G = new THREE.Group(); sc.add(G);
  for (let i = 0; i < N; i++) {
    const y = 1 - (i + .5) * 2 / N, r = Math.sqrt(1 - y * y), a = i * 2.399963, n = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
    const la = Math.asin(y) * 57.2958, lo = Math.atan2(n.x, n.z) * 57.2958;
    const m = new THREE.Object3D(), up = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3().crossVectors(up, n).normalize(), Y = new THREE.Vector3().crossVectors(n, X);
    m.matrix.makeBasis(X, Y, n); m.quaternion.setFromRotationMatrix(m.matrix); m.rotateZ((rnd(i) - .5) * .5); m.position.copy(n).multiplyScalar(RAD - 14 + rnd(i + 900) * 12);
    m.scale.setScalar(.8 + rnd(i + 400) * .14); m.updateMatrix(); sets[isLand(lo, la) ? 1 : 0].push(m.matrix.clone());
  }
  sets.forEach((s, k) => { const im = new THREE.InstancedMesh(geo, pal[k], s.length); s.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = im.receiveShadow = true; im.frustumCulled = false; G.add(im); });
  const core = new THREE.Mesh(new THREE.SphereGeometry(RAD - 12, 64, 48), std(Q.get('pal') === 'brand' ? '#8f0a06' : '#14406b')); core.receiveShadow = true; G.add(core);
  const T = new THREE.Group(); T.rotation.set(.28, 0, .2); sc.add(T); T.add(G);
  scenes.globe = { sc, w: 1000, h: 1000, set: (f) => { G.rotation.y = 1.15 + f / LOOP * Math.PI * 2; } };
}
// ---------- single bubbles
[['#ffffff', RED], [RED, '#ffffff']].forEach(([bg, fg], k) => {
  const sc = new THREE.Scene(); lit(sc); const m = new THREE.Mesh(bubbleGeo(22), mats(bg, fg)); m.scale.setScalar(2.3); m.position.z = -30; const g = new THREE.Group(); g.add(m); sc.add(g);
  scenes['q' + k] = { sc, w: 400, h: 400, set: (f) => { const p = f / LOOP * Math.PI * 2; g.rotation.set(.18 * Math.sin(2 * p + k), .5 * Math.sin(3 * p + k * 2), .12 * Math.sin(2 * p)); } };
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
    const A = [0, Math.PI * (1 - back(P(f, 5, 15))), Math.PI * (1 - back(P(f, 12, 23)))], ph = f / 30 * 4.2; let top = H * 1.5, tz = 0, ang = 0;
    panels.forEach((g, k) => {
      ang += k % 2 ? -A[k] : A[k]; const dy = -Math.cos(ang), dz = Math.sin(ang), p = g.attributes.position;
      for (let j = 0; j <= SEGY; j++) for (let i = 0; i <= SEGX; i++) {
        const u = i / SEGX, v = j / SEGY, d = v * H, free = u * (.55 + .45 * (k + v) / PN), wv = Math.sin(u * 7.5 - ph + (k + v) * .55) * 34 * free;
        p.setXYZ(j * (SEGX + 1) + i, (u - .5) * W - 14 * free * Math.sin(ph * .5), top + dy * d + Math.sin(u * 5 - ph) * 8 * free, tz + dz * d + wv - 46 * (k ? cl(A[1] / Math.PI) : 0) - 46 * (k > 1 ? cl(A[2] / Math.PI) : 0));
      }
      top += dy * H; tz += dz * H; p.needsUpdate = true; g.computeVertexNormals();
    });
  } };
}
window.renderProp = (name, f) => {
  const s = scenes[name], cam = new THREE.PerspectiveCamera(2 * Math.atan(s.h / 2 / 3200) * 57.29578, s.w / s.h, 100, 6000); cam.position.z = 3200;
  R.setPixelRatio(1); R.setSize(s.w, s.h, false); s.set(f); R.render(s.sc, cam); return cv.toDataURL('image/png').split(',')[1];
};
window.ready = true;
