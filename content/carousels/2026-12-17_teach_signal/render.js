// Liquid-glass carousel: HTML/CSS slides rendered to 1080x1350 PNGs with Playwright.
// Usage: node render.js <fontsDir> <outDir>
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const [fontsDir, outDir] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const font = w => `url(data:font/woff2;base64,${fs.readFileSync(path.join(fontsDir, `inter-latin-${w}-normal.woff2`)).toString('base64')}) format('woff2')`;

const RED = '#E10600';
const slides = [
  { kicker: 'Read your comments', title: `<span class="q">“Can you<br>teach this?”</span>`, sub: 'is a purchase signal.', hero: true },
  { kicker: '01 · Curiosity', title: 'Interest.<br><span class="dim">Not intent yet.</span>', bubble: 'How do I even start?' },
  { kicker: '02 · Intent', title: 'They’re looking<br><span class="dim">for a path.</span>', bubble: 'Where can I learn more about this?' },
  { kicker: '03 · Buyer', title: 'They’re asking<br>you to <span class="r">sell.</span>', bubble: 'Can you teach this?', hot: true },
  { kicker: 'The method', title: 'Tally every question<br>for <span class="r">7 days.</span>', list: ['Curiosity', 'Intent', 'Buyer'], foot: 'Count them. Don’t guess.' },
  { kicker: 'Then', title: 'Lots of buyer<br>comments?', sub: 'Run a small test.<br><span class="dim">Not a full build.</span>', bubbles: ['Can you teach this?', 'Do you have a course on this?'] },
  { kicker: 'Your move', title: 'Save this.', sub: 'Then <span class="pill">DM BUILD</span>', foot: 'We’ll read your comments with you.', cta: true },
];

const css = `
@font-face{font-family:I;font-weight:400;src:${font(400)}}
@font-face{font-family:I;font-weight:500;src:${font(500)}}
@font-face{font-family:I;font-weight:600;src:${font(600)}}
@font-face{font-family:I;font-weight:700;src:${font(700)}}
@font-face{font-family:I;font-weight:800;src:${font(800)}}
*{margin:0;box-sizing:border-box}
body{width:1080px;height:1350px;font-family:I;color:#fff;background:#050505;overflow:hidden;position:relative;-webkit-font-smoothing:antialiased}
.blob{position:absolute;border-radius:50%;filter:blur(90px)}
.b1{width:720px;height:720px;left:-220px;top:-180px;background:radial-gradient(circle,${RED} 0%,rgba(225,6,0,.0) 70%);opacity:.75}
.b2{width:640px;height:640px;right:-240px;bottom:-160px;background:radial-gradient(circle,#ff3b2f 0%,rgba(255,59,47,0) 70%);opacity:.55}
.b3{width:420px;height:420px;right:80px;top:260px;background:radial-gradient(circle,#7a0300 0%,rgba(122,3,0,0) 70%);opacity:.8}
.grain{position:absolute;inset:0;opacity:.07;background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")}
.glass{position:absolute;left:64px;right:64px;top:64px;bottom:64px;border-radius:72px;
 background:linear-gradient(160deg,rgba(255,255,255,.14) 0%,rgba(255,255,255,.04) 38%,rgba(255,255,255,.02) 62%,rgba(255,255,255,.08) 100%);
 backdrop-filter:blur(48px) saturate(170%);-webkit-backdrop-filter:blur(48px) saturate(170%);
 box-shadow:inset 0 1.5px 0 rgba(255,255,255,.45),inset 0 -1px 0 rgba(255,255,255,.12),inset 0 0 0 1px rgba(255,255,255,.10),0 40px 120px rgba(0,0,0,.55);
 padding:88px 84px;display:flex;flex-direction:column}
.glass:before{content:'';position:absolute;inset:0;border-radius:inherit;pointer-events:none;
 background:radial-gradient(120% 60% at 15% -10%,rgba(255,255,255,.22),rgba(255,255,255,0) 55%)}
.top{display:flex;justify-content:space-between;align-items:center;position:relative}
.chip{font-weight:600;font-size:26px;letter-spacing:.02em;padding:14px 26px;border-radius:999px;
 background:rgba(255,255,255,.08);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),inset 0 0 0 1px rgba(255,255,255,.12)}
.count{font-weight:500;font-size:26px;color:rgba(255,255,255,.55)}
.kicker{margin-top:auto;font-weight:600;font-size:30px;letter-spacing:.14em;text-transform:uppercase;color:#ff4d45;position:relative}
h1{margin-top:28px;font-weight:800;font-size:118px;line-height:1.02;letter-spacing:-.035em;position:relative}
.hero h1{font-size:150px;margin-top:40px}
.q{background:linear-gradient(180deg,#fff 30%,#ffb3ae 100%);-webkit-background-clip:text;color:transparent}
.r{color:#ff3b30}
.dim{color:rgba(255,255,255,.5)}
.sub{margin-top:40px;font-weight:600;font-size:62px;line-height:1.15;letter-spacing:-.02em;position:relative}
.bubble{position:relative;align-self:flex-start;margin-top:72px;max-width:760px;padding:34px 44px;border-radius:44px 44px 44px 14px;
 font-weight:500;font-size:52px;line-height:1.25;letter-spacing:-.01em;
 background:rgba(255,255,255,.10);backdrop-filter:blur(30px);-webkit-backdrop-filter:blur(30px);
 box-shadow:inset 0 1px 0 rgba(255,255,255,.4),inset 0 0 0 1px rgba(255,255,255,.12),0 20px 50px rgba(0,0,0,.35)}
.bubble.hot{background:linear-gradient(160deg,rgba(255,59,48,.55),rgba(180,10,0,.35));box-shadow:inset 0 1px 0 rgba(255,255,255,.5),inset 0 0 0 1px rgba(255,120,110,.35),0 24px 70px rgba(225,6,0,.45)}
.tag{display:block;font-size:22px;font-weight:600;letter-spacing:.12em;text-transform:uppercase;color:rgba(255,255,255,.55);margin-bottom:12px}
.two{margin-top:56px;display:flex;flex-direction:column;gap:28px;position:relative}
.two .bubble{margin-top:0}
.two .bubble:nth-child(2){align-self:flex-end;border-radius:44px 44px 14px 44px}
.list{margin-top:64px;display:flex;gap:20px;position:relative}
.list div{flex:1;text-align:center;padding:30px 0;border-radius:32px;font-weight:600;font-size:34px;
 background:rgba(255,255,255,.08);box-shadow:inset 0 1px 0 rgba(255,255,255,.35),inset 0 0 0 1px rgba(255,255,255,.1)}
.list div:last-child{background:rgba(255,59,48,.35);box-shadow:inset 0 1px 0 rgba(255,255,255,.45),inset 0 0 0 1px rgba(255,120,110,.4)}
.foot{margin-top:auto;font-weight:500;font-size:38px;color:rgba(255,255,255,.7);position:relative}
.pill{display:inline-block;padding:10px 34px;border-radius:999px;background:linear-gradient(180deg,#ff453a,#c40500);
 box-shadow:inset 0 1.5px 0 rgba(255,255,255,.5),0 18px 50px rgba(225,6,0,.55);font-weight:800;letter-spacing:.01em}
.cta h1{font-size:190px;margin-top:40px}
.end{margin-top:auto}
.dense .kicker{margin-top:56px}.dense h1{font-size:100px}.dense .sub{font-size:52px;margin-top:28px}.dense .two{margin-top:44px}.dense .bubble{font-size:46px;padding:28px 40px}
.swipe{margin-top:auto;font-weight:500;font-size:30px;color:rgba(255,255,255,.55);position:relative}
`;

function html(s, i) {
  let body = `<div class="top"><div class="chip">@launch.back</div><div class="count">${i + 1} / ${slides.length}</div></div>`;
  body += `<div class="kicker">${s.kicker}</div><h1>${s.title}</h1>`;
  if (s.sub) body += `<div class="sub">${s.sub}</div>`;
  if (s.bubble) body += `<div class="bubble${s.hot ? ' hot' : ''}"><span class="tag">example comment</span>“${s.bubble}”</div>`;
  if (s.bubbles) body += `<div class="two">${s.bubbles.map(b => `<div class="bubble hot"><span class="tag">example comment</span>“${b}”</div>`).join('')}</div>`;
  if (s.list) body += `<div class="list">${s.list.map(x => `<div>${x}</div>`).join('')}</div>`;
  if (s.foot) body += `<div class="foot">${s.foot}</div>`;
  else if (s.hero) body += `<div class="swipe">Swipe → the 3 comments that matter</div>`;
  else body += `<div class="end"></div>`;
  const cls = s.hero ? 'hero' : s.cta ? 'cta' : s.bubbles ? 'dense' : '';
  return `<!doctype html><html><head><style>${css}</style></head><body class="${cls}">
<div class="blob b1"></div><div class="blob b2"></div><div class="blob b3"></div><div class="grain"></div>
<div class="glass">${body}</div></body></html>`;
}

(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  for (let i = 0; i < slides.length; i++) {
    await p.setContent(html(slides[i], i), { waitUntil: 'load' });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: path.join(outDir, `slide_${i + 1}.png`) });
  }
  await b.close();
})();
