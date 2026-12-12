// Carousel v4: one style only - every slide is the Instagram (dark mode, iPhone) comment sheet,
// scaled up so it reads in the feed. @launch.back's pinned caption is the headline, its replies are the lesson.
// Other commenters use Instagram's default avatar + blurred handles and are tagged "example".
// Usage: node render.js <fontsDir> <outDir> <markPng>
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const [fontsDir, outDir, markPng] = process.argv.slice(2);
fs.mkdirSync(outDir, { recursive: true });
const b64 = f => fs.readFileSync(f).toString('base64');
const font = w => `url(data:font/woff2;base64,${b64(path.join(fontsDir, `inter-latin-${w}-normal.woff2`))}) format('woff2')`;
const MARK = `data:image/png;base64,${b64(markPng)}`;

const heart = (on) => `<svg class="hrt${on ? ' on' : ''}" viewBox="0 0 24 24"><path d="M12 20.5s-7.6-4.5-9.4-9.1C1.2 7.9 3.4 4.5 6.8 4.5c2 0 3.4 1.1 5.2 3.1 1.8-2 3.2-3.1 5.2-3.1 3.4 0 5.6 3.4 4.2 6.9-1.8 4.6-9.4 9.1-9.4 9.1z"/></svg>`;
const defAv = `<svg class="av" viewBox="0 0 40 40"><circle cx="20" cy="20" r="20" fill="#3A3A3C"/><circle cx="20" cy="16" r="7" fill="#8E8E93"/><path d="M6 34c3-6 8-9 14-9s11 3 14 9" fill="#8E8E93"/></svg>`;
const lbAv = `<div class="av lb"><img src="${MARK}"></div>`;

// a comment from someone else (example)
const cm = (text, { t = '2h', likes = 0, liked = false, name = 'user', hi = false } = {}) => `
<div class="row${hi ? ' hi' : ''}">${defAv}<div class="body">
  <div class="who"><b>${name}</b><span class="t">${t}</span><span class="ex">example</span></div>
  <div class="txt">${text}</div>
  <div class="act"><span>Reply</span>${likes ? `<span>${likes} likes</span>` : ''}</div>
</div><div class="like">${heart(liked)}${likes ? `<span>${likes}</span>` : ''}</div></div>`;

// a reply from @launch.back (indented)
const rp = (text) => `
<div class="row reply">${lbAv}<div class="body">
  <div class="who"><b>launch.back</b><span class="auth">Author</span><span class="t">1m</span></div>
  <div class="txt">${text}</div>
  <div class="act"><span>Reply</span></div>
</div><div class="like">${heart(false)}</div></div>`;

// pinned caption from @launch.back = the slide headline
const pin = (text) => `
<div class="pin">${lbAv}<div class="body">
  <div class="who"><b>launch.back</b><span class="t">Pinned</span></div>
  <div class="cap">${text}</div>
</div></div>`;

const slides = [
  { title: 'One of these comments is a <em>purchase signal.</em>',
    rows: cm('This is so helpful, thank you', { t: '5h', likes: 3, name: 'pasta_enjoyer_99' }) + cm('Where can I learn more about this?', { t: '3h', likes: 12, name: 'certified.yapper' }) + cm('Can you teach this?', { t: '1h', likes: 48, liked: true, name: 'goblinmode.gary' }),
    input: 'Add a comment for launch.back…' },
  { title: '1. <em>Curiosity</em>',
    rows: cm('How do I even start?', { likes: 6, name: 'lowkey_kevin_3000' }) + rp('Interest, not intent yet. Answer it. Don’t sell to it.'),
    input: 'Add a comment for launch.back…' },
  { title: '2. <em>Intent</em>',
    rows: cm('Where can I learn more about this?', { likes: 19, name: 'notaspy.jpg' }) + rp('They want a path, and they’re asking where it is.'),
    input: 'Add a comment for launch.back…' },
  { title: '3. <em>Buyer</em>',
    rows: cm('Can you teach this?', { likes: 48, liked: true, name: 'goblinmode.gary', hi: true }) + rp('They’re asking you to sell. Most creators reply “maybe one day.”'),
    input: 'Add a comment for launch.back…' },
  { title: 'For 7 days, <em>tally every question.</em>',
    rows: rp('Curiosity: 12<br>Intent: 8<br><b>Buyer: 4</b>') + rp('Count them. Don’t guess.'),
    input: 'Add a comment for launch.back…' },
  { title: 'Buyer comments keep showing up? <em>Run a small test.</em>',
    rows: cm('Do you have a course on this?', { t: '4h', likes: 22, liked: true, name: 'auntie.wifi' }) + rp('Not a full build. A waitlist, a DM keyword, a question box. See who says yes first.'),
    input: 'Add a comment for launch.back…' },
  { title: 'Save this. Then <em>DM us BUILD.</em>',
    rows: rp('We’ll read your comments with you.'),
    input: 'Add a comment for launch.back…' },
];

const css = `
@font-face{font-family:I;font-weight:400;src:${font(400)}}
@font-face{font-family:I;font-weight:500;src:${font(500)}}
@font-face{font-family:I;font-weight:600;src:${font(600)}}
@font-face{font-family:I;font-weight:700;src:${font(700)}}
*{margin:0;box-sizing:border-box}
body{width:1080px;height:1350px;font-family:I;background:#000;color:#F5F5F5;overflow:hidden;position:relative;-webkit-font-smoothing:antialiased}
.status{height:96px;display:flex;align-items:center;justify-content:space-between;padding:18px 64px 0 86px;font-weight:600;font-size:34px}
.status svg{height:26px;margin-left:12px}
.sheet{position:absolute;top:150px;left:0;right:0;bottom:0;background:#1C1C1E;border-radius:44px 44px 0 0;display:flex;flex-direction:column}
.grab{width:72px;height:9px;border-radius:5px;background:#5A5A5E;margin:20px auto 0}
.head{text-align:center;font-weight:700;font-size:34px;padding:24px 0 26px;border-bottom:1px solid #2C2C2E}
.list{flex:1;padding:6px 0}
.pin,.row{display:flex;gap:26px;padding:34px 48px 30px}
.pin{border-bottom:1px solid #2C2C2E;padding-bottom:40px}
.av{flex:none;width:84px;height:84px;border-radius:50%}
.av.lb{background:#0B0B0B;border:2px solid #3A3A3C;display:flex;align-items:center;justify-content:center;overflow:hidden}
.av.lb img{width:62%}
.body{flex:1;min-width:0}
.who{display:flex;align-items:center;gap:14px;font-size:28px;color:#8E8E93;height:36px}
.who b{color:#F5F5F5;font-weight:600}
.blur{display:inline-block;height:22px;border-radius:11px;background:#636366;filter:blur(3px)}
.ex{font-size:22px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:#636366;border:1px solid #3A3A3C;border-radius:8px;padding:2px 10px}
.auth{font-size:24px;color:#8E8E93}
.cap{margin-top:10px;font-weight:700;font-size:76px;line-height:1.04;letter-spacing:-.035em}
em{font-style:normal;color:#F5F5F5}
.txt{margin-top:6px;font-size:46px;line-height:1.28;letter-spacing:-.012em}
.act{margin-top:14px;display:flex;gap:30px;font-size:28px;font-weight:600;color:#8E8E93}
.like{flex:none;width:56px;display:flex;flex-direction:column;align-items:center;gap:6px;padding-top:44px;font-size:24px;color:#8E8E93}
.hrt{width:34px;height:34px;fill:none;stroke:#8E8E93;stroke-width:1.8}
.hrt.on{fill:#FF3040;stroke:#FF3040}
.reply{padding-left:158px}
.reply .av{width:64px;height:64px}
.hi{background:rgba(255,255,255,.05)}
.input{display:flex;align-items:center;gap:24px;padding:20px 40px 64px;border-top:1px solid #2C2C2E}
.input .av{width:76px;height:76px}
.field{flex:1;height:84px;border-radius:42px;border:1.5px solid #3A3A3C;display:flex;align-items:center;justify-content:space-between;padding:0 18px 0 34px;font-size:34px;color:#8E8E93}
.typed .field{color:#F5F5F5;font-weight:600;border-color:#FF453A}
.send{display:none;width:60px;height:60px;border-radius:50%;background:#0A84FF;align-items:center;justify-content:center}
.typed .send{display:flex}
.send svg{width:30px;height:30px;fill:#fff}
.pageno{position:absolute;right:52px;top:42px;font-size:26px;color:#636366;font-weight:600}
`;

const status = `<div class="status"><span>12:30</span><span>
<svg viewBox="0 0 34 22"><rect x="0" y="14" width="6" height="8" rx="1.5" fill="#fff"/><rect x="9" y="10" width="6" height="12" rx="1.5" fill="#fff"/><rect x="18" y="5" width="6" height="17" rx="1.5" fill="#fff"/><rect x="27" y="0" width="6" height="22" rx="1.5" fill="#fff"/></svg>
<svg viewBox="0 0 30 22"><path d="M15 21l4-4.6a6 6 0 0 0-8 0zM5.6 11.6l2.6 2.9a10 10 0 0 1 13.6 0l2.6-2.9a14 14 0 0 0-18.8 0zM.5 6l2.6 2.9a18 18 0 0 1 23.8 0L29.5 6a22 22 0 0 0-29 0z" fill="#fff"/></svg>
<svg viewBox="0 0 52 24"><rect x="1" y="1" width="44" height="22" rx="6" fill="none" stroke="#8E8E93" stroke-width="2"/><rect x="4" y="4" width="32" height="16" rx="3.5" fill="#fff"/><rect x="47" y="8" width="3.5" height="8" rx="1.5" fill="#8E8E93"/></svg>
</span></div>`;

const html = (s, i) => `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body class="${s.typed ? 'typed' : ''}">
${status}<div class="sheet"><div class="grab"></div><div class="head">Comments</div><div class="pageno">${i + 1}/${slides.length}</div>
<div class="list">${pin(s.title)}${s.rows}</div>
<div class="input">${defAv}<div class="field"><span>${s.input}</span><span class="send"><svg viewBox="0 0 24 24"><path d="M12 4l7 7-1.4 1.4L13 7.8V20h-2V7.8l-4.6 4.6L5 11z"/></svg></span></div></div>
</div></body></html>`;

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
