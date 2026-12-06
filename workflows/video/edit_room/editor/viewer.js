// Live viewer: runs the engine on a canvas from an asset pack (engine/render.mjs --pack).
// createViewer(canvas, project, manifest, base, {Engine, setBlurK, comp, config}): Engine and setBlurK come from
// engine/engine.js (passed in so this file does not depend on where the engine is published); comp = comp name (default:
// the first comp); config = the pack's config.json {blurK, modelOpts, luts}, applied on every (re)load like page.html.
// base = URL of the pack folder, ending in '/'; it holds the manifest's files and fonts.css.
// Orientation: the engine leaves the frame bottom-up in the canvas (GL order), so createViewer sets
// canvas.style.transform = 'scaleY(-1)'. As displayed, the canvas is upright: comp pixel (x, y), y down, maps straight
// to the element's box (x * clientWidth / comp.w, y * clientHeight / comp.h), so hit-testing needs no flip.

// URL the engine asked for -> pack file (relative to base) | null. A video frame time that was never packed (e.g. a
// sub-frame motion-blur sample) falls back to the nearest recorded time of the same footage.
const vidIndex = new WeakMap();
export function mapUrl(manifest, url) {
  if (manifest[url]) return manifest[url];
  const m = url.match(/^\/vid\/([^/]+)\/(\d+)\.jpg/);
  if (!m) return null;
  let idx = vidIndex.get(manifest);
  if (!idx) {
    idx = new Map();
    for (const k of Object.keys(manifest)) {
      const v = k.match(/^\/vid\/([^/]+)\/(\d+)\.jpg/);
      if (v) { if (!idx.has(v[1])) idx.set(v[1], []); idx.get(v[1]).push([+v[2], manifest[k]]); }
    }
    vidIndex.set(manifest, idx);
  }
  let best = null, bd = Infinity;
  for (const [ms, f] of idx.get(m[1]) || []) { const d = Math.abs(ms - +m[2]); if (d < bd) { bd = d; best = f; } }
  return best;
}

// same URL formulas as engine/page.html
const assetPath = (f) => (f.file ? '/asset/' + encodeURIComponent(f.file.split(/[\\/]/).pop()) : null);
const videoPath = (f, t) => (f.file ? `/vid/${f.id}/${Math.max(0, Math.round((((tt) => (f.frame_rate > 0 ? Math.floor(tt * f.frame_rate + 1e-4) / f.frame_rate - 0.001 : tt))((f.loop > 1 && f.duration) ? (t < f.duration * f.loop ? t % (f.duration - 0.05) : t) : t)) * 1000))}.jpg?name=${encodeURIComponent(f.file.split(/[\\/]/).pop())}` : null);

// Audio Spectrum: the engine fetches '/pcm/<file>' itself (not through assetUrl); send that URL through the pack too
export function mapPcm(eng, toUrl) {
  const src = eng.audSpectSource.bind(eng);
  eng.audSpectSource = (comp, e) => { const s = src(comp, e); return s && { ...s, url: toUrl(s.url) || s.url }; };
}

async function loadFonts(base) {
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = base + 'fonts.css';
  await new Promise((res) => { link.onload = link.onerror = res; document.head.appendChild(link); });
}

export async function createViewer(canvas, project, manifest, base, { Engine, setBlurK, comp: compName, config = {} } = {}) {
  const toUrl = (p) => { const f = p && mapUrl(manifest, p); return f ? (/^(\/|https?:)/.test(f) ? f : base + f) : null; };
  const engOpts = { assetUrl: (f) => toUrl(assetPath(f)), videoFrameUrl: (f, t) => toUrl(videoPath(f, t)) };
  await loadFonts(base);
  canvas.style.transform = 'scaleY(-1)';
  let eng, comp;
  const load = async (pj) => {
    const images = eng?.images;
    comp = compName ? pj.comps.find((c) => c.name === compName) : pj.comps[0];
    canvas.width = comp.w; canvas.height = comp.h;
    if (config.blurK && setBlurK) setBlurK(config.blurK);
    eng = new Engine(pj, engOpts);
    eng.modelOpts = config.modelOpts || {};
    eng.luts = config.luts || {};
    mapPcm(eng, toUrl);
    await eng.init(canvas);
    if (images) eng.images = images;
  };
  await load(project);

  let nextProject = null;
  const draw = async (t, quality) => {
    if (nextProject) { const pj = nextProject; nextProject = null; await load(pj); }
    eng.mbSamples = quality === 'full' ? 8 : 1;   // draft: 1 sample, no supersampling; full: the comp's motion blur
    eng.ss = quality === 'full' ? 2 : 1;
    const acc = await eng.frame(comp, t);
    eng.g.run('copy', { fb: null, w: comp.w, h: comp.h }, {}, { uTex: acc });
    eng.g.release(acc);
  };

  // a call made while a frame renders waits; only the latest waiting call runs next
  let running = null, queued = null;
  const renderAt = (t, quality = 'draft') => {
    if (!running) { running = draw(t, quality).finally(() => { running = null; }); return running; }
    if (!queued) {
      const q = (queued = {});
      q.p = running.catch(() => {}).then(() => { queued = null; return renderAt(q.t, q.quality); });
    }
    queued.t = t; queued.quality = quality;
    return queued.p;
  };

  return {
    renderAt,
    setProject(pj) { nextProject = pj; },
    get comp() { return comp; },
    get fps() { return comp.fps; },
    get dur() { return comp.dur; },
    get engine() { return eng; },
  };
}
