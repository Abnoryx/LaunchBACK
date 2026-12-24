// Original props for "saved_to_start" (2D canvas):
//   screen   what the phone shows: a creator's cooking video (our own clip, runs/michelin_gen), then the red course player that opens from the bookmark, drawn sideways
//   streak   the red tail of the Launch      glow   soft light behind the phone      bm bmred   the bookmark, grey and red
const cv = document.getElementById('c'), g = cv.getContext('2d'), RED = '#E10600';
await Promise.all([document.fonts.load('40px RB'), document.fonts.load('40px RM')]);
const img = (u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = u; });
const cl = (x) => Math.min(1, Math.max(0, x)), out = (t, n, w = .08, tau = 16) => t <= 0 ? 0 : (1 - w) * (1 - (1 - cl(t / n)) ** 3) + w * (1 - Math.exp(-t / tau));
const rr = (x, y, w, h, r, c) => { g.fillStyle = c; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
const tx = (s, x, y, z, c, f = 'RM', al = 'left') => { g.fillStyle = c; g.font = `${z}px ${f}`; g.textAlign = al; g.fillText(s, x, y); };
const W = 860, H = 1864, OPEN = 104, DOCK = [0, 0];
const heart = (x, y, s) => { g.beginPath(); g.moveTo(x, y + s * .9); g.bezierCurveTo(x - s * 1.5, y - s * .1, x - s * .8, y - s, x, y - s * .3); g.bezierCurveTo(x + s * .8, y - s, x + s * 1.5, y - s * .1, x, y + s * .9); g.stroke(); };
function reel() {                                  // plain short-video interface, no app's logo, no made-up numbers
  let q = g.createLinearGradient(0, H * .62, 0, H); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,.72)'); g.fillStyle = q; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#fff'; g.lineWidth = 8; g.lineJoin = g.lineCap = 'round'; g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = 14; const X = 768;
  heart(X, 1080, 32); g.beginPath(); g.arc(X, 1230, 34, .7, 6.7); g.lineTo(X + 36, 1268); g.closePath(); g.stroke();
  g.beginPath(); g.moveTo(X - 36, 1350); g.lineTo(X + 38, 1350); g.lineTo(X + 2, 1420); g.lineTo(X - 8, 1380); g.closePath(); g.stroke();
  g.beginPath(); g.moveTo(X - 27, 1500); g.lineTo(X + 27, 1500); g.lineTo(X + 27, 1570); g.lineTo(X, 1546); g.lineTo(X - 27, 1570); g.closePath(); g.stroke();
  g.beginPath(); g.arc(96, 1640, 38, 0, 7); g.fillStyle = '#d9d2c8'; g.fill(); g.lineWidth = 5; g.stroke(); tx('You', 156, 1656, 46, '#fff', 'RB'); tx('How to plate like a chef', 58, 1744, 42, '#fff'); g.shadowBlur = 0; g.shadowColor = 'transparent';
}
function player(f, clip) {                               // landscape space: 1864 wide, 860 high; the words are text layers in the scene
  g.fillStyle = RED; g.fillRect(0, 0, H, W); let q = g.createRadialGradient(560, 300, 60, 700, 420, 1300); q.addColorStop(0, 'rgba(255,70,50,.35)'); q.addColorStop(1, 'rgba(90,0,0,.42)'); g.fillStyle = q; g.fillRect(0, 0, H, W);
  g.save(); g.beginPath(); g.rect(1864 - 574 * out(f - OPEN - 5, 11, .05, 8), 0, 574, 860); g.clip(); g.drawImage(clip, 0, 330, 860, 1288, 1290, 0, 574, 860); g.fillStyle = 'rgba(60,0,0,.22)'; g.fillRect(1290, 0, 574, 860); g.restore();      // the same creator's clip is the lesson
  const p = out(f - OPEN - 13, 12), cx = 1577, cy = 430; g.save(); g.beginPath(); g.arc(cx, cy, 112, 0, 7); g.clip(); g.fillStyle = '#fff'; g.fillRect(cx - 120, cy + 120 - 240 * p, 240, 240); g.fillStyle = RED; g.beginPath(); g.moveTo(cx - 33, cy - 51); g.lineTo(cx + 58, cy); g.lineTo(cx - 33, cy + 51); if (p > .8) g.fill(); g.restore();
  const b = out(f - OPEN - 8, 14); g.save(); g.globalAlpha = 1; rr(120, 742, 1090 * b, 16, 8, 'rgba(255,255,255,.35)'); const t = Math.max(0, f - OPEN - 24) / 30; if (t > 0) { const w = 1090 * Math.min(1, t * .085); rr(120, 742, Math.max(16, w), 16, 8, '#fff'); g.beginPath(); g.arc(120 + w, 750, 21, 0, 7); g.fillStyle = '#fff'; g.fill(); } g.restore();
  g.save(); g.beginPath(); g.rect(100, 640, 600, 78); g.clip(); tx('Lesson 1', 120, 706 + 80 * (1 - out(f - OPEN - 9, 11)), 66, '#fff', 'RB'); g.restore();
}
const bookmark = (c1, c2) => { const w = 400, h = 480, x = 50, y = 40; g.beginPath(); g.moveTo(x + 44, y); g.lineTo(x + w - 44, y); g.quadraticCurveTo(x + w, y, x + w, y + 44); g.lineTo(x + w, y + h); g.lineTo(x + w / 2, y + h - 150); g.lineTo(x, y + h); g.lineTo(x, y + 44); g.quadraticCurveTo(x, y, x + 44, y); g.closePath(); const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, c1); q.addColorStop(1, c2); g.fillStyle = q; g.fill(); };
const P = {
  screen: [W, H, async (f) => {
    g.save(); g.beginPath(); g.roundRect(0, 0, W, H, 118); g.clip();
    const clip = await img(`/run/chef/${String(1 + Math.min(129, f)).padStart(4, '0')}.jpg`); g.drawImage(clip, 0, 0, W, H); reel();
    const u = f - OPEN; if (u > 0) {               // box cut: a hard box that grows out of the bookmark (its spot in landscape space: 1545, 395)
      g.save(); g.translate(0, H); g.rotate(-Math.PI / 2); const e = Math.min(1, out(u, 8, 0)), L = (a, b) => a + (b - a) * e, cx = 1545, cy = 395; g.beginPath(); g.rect(L(cx - 120, 0), L(cy - 150, 0), L(240, H), L(300, W)); g.clip(); player(f, clip); g.restore(); }
    g.restore(); }],
  streak: [1600, 300, () => { const q = g.createLinearGradient(0, 0, 1600, 0); q.addColorStop(0, 'rgba(225,6,0,0)'); q.addColorStop(.12, 'rgb(225,6,0)'); q.addColorStop(1, '#ff1a10'); g.fillStyle = q; g.beginPath(); g.moveTo(0, 150); g.lineTo(1600, 0); g.lineTo(1600, 300); g.closePath(); g.fill(); }],
  glow: [1000, 1000, () => { const q = g.createRadialGradient(500, 500, 0, 500, 500, 500); [[0, .8], [.3, .45], [.6, .14], [1, 0]].forEach(([a, o]) => q.addColorStop(a, `rgba(225,6,0,${o})`)); g.fillStyle = q; g.fillRect(0, 0, 1000, 1000); }],
  bm: [500, 560, () => bookmark('#f1f0ee', '#a9a8a6')], bmred: [500, 560, () => bookmark('#ff1d10', '#c40500')],
};
window.renderProp = async (n, f) => { const [w, h, d] = P[n]; cv.width = w; cv.height = h; g.clearRect(0, 0, w, h); await d(f); return cv.toDataURL('image/png').split(',')[1]; };
window.ready = true;
