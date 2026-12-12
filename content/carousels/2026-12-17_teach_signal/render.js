// Carousel v3 ("unslopped"): flat off-black, editorial type, real-looking Instagram comment cards.
// Usage: node render.js <fontsDir> <outDir>
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const [fontsDir, outDir] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const font = w => `url(data:font/woff2;base64,${fs.readFileSync(path.join(fontsDir, `inter-latin-${w}-normal.woff2`)).toString('base64')}) format('woff2')`;

// One comment card, styled like an Instagram comment. Handles are blurred bars (examples, not real people).
const card = (text, { time = '2h', likes = '', hot = false, w = 120, tilt = 0 } = {}) => `
<div class="c${hot ? ' hot' : ''}" style="transform:rotate(${tilt}deg)">
  <div class="av"></div>
  <div class="cb">
    <div class="meta"><span class="handle" style="width:${w}px"></span><span class="t">${time} · example</span></div>
    <div class="ct">${text}</div>
    <div class="act">Reply${likes ? `<span>${likes} likes</span>` : ''}</div>
  </div>
  <svg class="heart" viewBox="0 0 24 24"><path d="M12 21s-7.5-4.6-9.6-9.1C.9 8.6 3 5 6.6 5c2.1 0 3.5 1.2 4.4 2.6C11.9 6.2 13.3 5 15.4 5 19 5 21.1 8.6 19.6 11.9 17.5 16.4 12 21 12 21z"/></svg>
</div>`;

const slides = [
  { cls: 'hero', body: `
    <div class="stack">
      ${card('This is so helpful, thank you', { w: 150, time: '5h', tilt: -2 })}
      ${card('Where can I learn more about this?', { w: 110, time: '3h', tilt: 1.2 })}
      ${card('Can you teach this?', { w: 135, time: '1h', likes: 48, hot: true, tilt: -0.6 })}
    </div>
    <h1>One of these comments<br>is a <em>purchase signal.</em></h1>` },
  { body: `<div class="n">1</div><h1>Curiosity.</h1>${card('How do I even start?', { w: 140, likes: 6 })}<p>Interest, not intent. Answer it, don't sell to it.</p>` },
  { body: `<div class="n">2</div><h1>Intent.</h1>${card('Where can I learn more about this?', { w: 120, likes: 19 })}<p>They want a path, and they're asking where it is.</p>` },
  { body: `<div class="n">3</div><h1><em>Buyer.</em></h1>${card('Can you teach this?', { w: 130, likes: 48, hot: true })}<p>They're asking you to sell. Most creators reply "maybe one day".</p>` },
  { body: `<h1>For 7 days,<br>tally every question.</h1>
    <table><tr><td>Curiosity</td><td class="m">IIII IIII II</td></tr><tr><td>Intent</td><td class="m">IIII III</td></tr><tr><td><em>Buyer</em></td><td class="m"><em>IIII</em></td></tr></table>
    <p>Count them. Don't guess.</p>` },
  { body: `<h1>Buyer comments<br>keep showing up?</h1><p class="big">Run a small test.<br><span class="g">Not a full build.</span></p>
    <p>A waitlist, a DM keyword, a question box. See who says yes before you make anything.</p>` },
  { cls: 'end', body: `<h1>Save this.</h1><p class="big">Then DM us <em>BUILD</em>.</p><p>We'll read your comments with you.</p>` },
];

const css = `
@font-face{font-family:I;font-weight:400;src:${font(400)}}
@font-face{font-family:I;font-weight:500;src:${font(500)}}
@font-face{font-family:I;font-weight:600;src:${font(600)}}
@font-face{font-family:I;font-weight:700;src:${font(700)}}
*{margin:0;box-sizing:border-box}
body{width:1080px;height:1350px;font-family:I;color:#F2F0EC;background:#0E0E0F;overflow:hidden;position:relative;
 padding:120px 96px 170px;display:flex;flex-direction:column;justify-content:center;-webkit-font-smoothing:antialiased}
body:after{content:'';position:absolute;inset:0;opacity:.05;pointer-events:none;background-image:url("data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>")}
em{font-style:normal;color:#E5372E}
h1{font-weight:700;font-size:104px;line-height:1.0;letter-spacing:-.045em}
p{margin-top:56px;font-size:40px;line-height:1.35;color:#9B9893;max-width:820px;letter-spacing:-.01em}
p.big{font-size:64px;line-height:1.12;color:#F2F0EC;font-weight:600;letter-spacing:-.03em;margin-top:48px}
.g{color:#6E6B67}
.n{font-size:30px;font-weight:500;color:#6E6B67;margin-bottom:28px;font-variant-numeric:tabular-nums}
.n:before{content:'0'}
.c{margin-top:64px;display:flex;gap:24px;align-items:flex-start;padding:30px 34px;border-radius:30px;width:100%;
 background:#1B1B1D;border:1px solid #2A2A2D;box-shadow:0 1px 0 rgba(255,255,255,.04) inset,0 18px 40px rgba(0,0,0,.35);position:relative}
.c.hot{border-color:rgba(229,55,46,.55);box-shadow:0 0 0 1px rgba(229,55,46,.25),0 18px 40px rgba(0,0,0,.35)}
.av{flex:none;width:68px;height:68px;border-radius:50%;background:linear-gradient(135deg,#3A3A3E,#26262A)}
.cb{flex:1}
.meta{display:flex;align-items:center;gap:16px;height:30px}
.handle{display:inline-block;height:20px;border-radius:10px;background:#3A3A3E;filter:blur(1.5px)}
.t{font-size:26px;color:#6E6B67}
.ct{margin-top:6px;font-size:42px;line-height:1.25;letter-spacing:-.015em;color:#F2F0EC}
.act{margin-top:12px;font-size:26px;font-weight:600;color:#6E6B67;display:flex;gap:28px}
.heart{flex:none;width:30px;height:30px;margin-top:40px;fill:none;stroke:#6E6B67;stroke-width:1.8}
.hot .heart{fill:#E5372E;stroke:#E5372E}
.stack{position:relative;margin-bottom:72px}
.stack .c{margin-top:22px}
.stack .c:not(.hot){opacity:.55}
.hero h1{font-size:92px}
table{margin-top:64px;border-collapse:collapse;width:100%}
td{font-size:46px;padding:26px 0;border-bottom:1px solid #2A2A2D;letter-spacing:-.01em}
td.m{text-align:right;font-weight:300;letter-spacing:.18em;color:#9B9893}
.end h1{font-size:150px}
.foot{position:absolute;left:96px;right:96px;bottom:76px;display:flex;justify-content:space-between;font-size:26px;color:#6E6B67;font-weight:500}
`;

const html = (s, i) => `<!doctype html><html><head><style>${css}</style></head><body class="${s.cls || ''}">
${s.body}<div class="foot"><span>@launch.back</span><span>${i === 0 ? 'Swipe' : `${i + 1}/${slides.length}`}</span></div></body></html>`;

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
