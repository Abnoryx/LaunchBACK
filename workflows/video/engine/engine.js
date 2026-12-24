// AE-semantics renderer: evaluates a comp tree (from the .aep dump format) at time t and composites it with WebGL.
import { evalProp, keyValue } from './anim.js';
import { textAnimation, drawText, mapFont, ensureFont, glyphSprite, glyphAdvance } from './text.js';
import { GL, BLEND } from './gl.js';
import { ModelRenderer, U as MODEL_U, ANCHOR_RAW } from './gltf.js';

// ------------------------------------------------------------------ math (column-major 4x4)
const I4 = () => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function mm(a, b) {
  const o = new Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
    let s = 0;
    for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k];
    o[c * 4 + r] = s;
  }
  return o;
}
const T = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
const S = (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];
const D2R = Math.PI / 180;
const RX = (a) => { const c = Math.cos(a * D2R), s = Math.sin(a * D2R); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
const RY = (a) => { const c = Math.cos(a * D2R), s = Math.sin(a * D2R); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
const RZ = (a) => { const c = Math.cos(a * D2R), s = Math.sin(a * D2R); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
const xf = (m, p) => [0, 1, 2, 3].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r] * (p[3] ?? 1));
function inv(m) {
  const [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = m;
  const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11;
  const b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12, b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30;
  const b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
  const d = 1 / (b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06);
  return [
    (a11 * b11 - a12 * b10 + a13 * b09) * d, (a02 * b10 - a01 * b11 - a03 * b09) * d, (a31 * b05 - a32 * b04 + a33 * b03) * d, (a22 * b04 - a21 * b05 - a23 * b03) * d,
    (a12 * b08 - a10 * b11 - a13 * b07) * d, (a00 * b11 - a02 * b08 + a03 * b07) * d, (a32 * b02 - a30 * b05 - a33 * b01) * d, (a20 * b05 - a22 * b02 + a23 * b01) * d,
    (a10 * b10 - a11 * b08 + a13 * b06) * d, (a01 * b08 - a00 * b10 - a03 * b06) * d, (a30 * b04 - a31 * b02 + a33 * b00) * d, (a21 * b02 - a20 * b04 - a23 * b00) * d,
    (a11 * b07 - a10 * b09 - a12 * b06) * d, (a00 * b09 - a01 * b07 + a02 * b06) * d, (a31 * b01 - a30 * b03 - a32 * b00) * d, (a20 * b03 - a21 * b01 + a22 * b00) * d,
  ];
}

// AE Gaussian 'Blurriness' -> sigma (px). Calibrated against renders; see golden-shot notes.
export let BLUR_K = 0.5;
export const setBlurK = (k) => { BLUR_K = k; };
const DOF_MAX = 400;   // comp px
export let DOF_K = 0.1;   // fitted 2026-12-11 on brands s03 + s08 vs the reel: blur radius = DOF_K * aperture * |d - focus| / d * blurLevel * zoom / focus (screen px; thin-lens magnification)
export let ENV_K = 20;   // Environment Light intensity (AE %/100) -> three.js environmentIntensity; fitted on brands s01 phone vs the reel (UnderWater_C_4K.hdr)
export const setDofK = (k) => { DOF_K = k; };
const findM = (node, m) => (node?.c || node?.props || []).find((c) => c.m === m);
const isEnabled = (L) => L.enabled === true;


// inverse of the homography taking the unit square (0,0),(1,0),(1,1),(0,1) to p0..p3; column-major mat3 for GLSL
function invHomography(p0, p1, p2, p3) {
  const dx1 = p1[0] - p2[0], dx2 = p3[0] - p2[0], dx3 = p0[0] - p1[0] + p2[0] - p3[0];
  const dy1 = p1[1] - p2[1], dy2 = p3[1] - p2[1], dy3 = p0[1] - p1[1] + p2[1] - p3[1];
  const den = dx1 * dy2 - dx2 * dy1; if (Math.abs(den) < 1e-9) return null;
  const g = (dx3 * dy2 - dx2 * dy3) / den, h = (dx1 * dy3 - dx3 * dy1) / den;
  const a = p1[0] - p0[0] + g * p1[0], b = p3[0] - p0[0] + h * p3[0], c = p0[0];
  const d = p1[1] - p0[1] + g * p1[1], e = p3[1] - p0[1] + h * p3[1], f = p0[1];
  // M = [[a,b,c],[d,e,f],[g,h,1]] (row-major) maps (u,v,1) -> pixel; invert it
  const A = e - f * h, B = -(d - f * g), C = d * h - e * g, det = a * A + b * B + c * C; if (Math.abs(det) < 1e-12) return null;
  const inv = [A, -(b - c * h), b * f - c * e, B, a - c * g, -(a * f - c * d), C, -(a * h - b * g), a * e - b * d].map((v) => v / det);
  return [inv[0], inv[3], inv[6], inv[1], inv[4], inv[7], inv[2], inv[5], inv[8]];
}

export class Engine {
  constructor(project, opts = {}) {
    this.p = project;
    this.comps = new Map(project.comps.map((c) => [c.id, c]));
    this.compsByName = new Map(project.comps.map((c) => [c.name, c]));
    this.footage = new Map(project.footage.map((f) => [f.id, f]));
    this.assetUrl = opts.assetUrl; // (footage) => url | null
    this.videoFrameUrl = opts.videoFrameUrl; // (footage, sourceTime) => url
    this.images = new Map();
    this.warned = new Set();
    this.mbSamples = opts.mbSamples ?? 8;
    this.ss = opts.supersample ?? 2;
  }
  warn(k) { if (!this.warned.has(k)) { this.warned.add(k); console.warn('[engine]', k); } }

  async init(canvas) {
    this.canvas = canvas;
    canvas.addEventListener?.('webglcontextlost', () => { window.__glLost = true; });
    this.g = new GL(canvas);
    this.g.keep = [...new Set(this.p.comps.map((c) => c.w + 'x' + c.h))].map((k) => k.split('x').map(Number));
    for (const f of ['Inter Variable', 'Inter Tight Variable', 'Anton', 'Tinos', 'Patrick Hand', 'League Gothic', 'Archivo Narrow', 'Bodoni Moda', 'Playfair Display', 'Bowlby One', 'Arimo', 'Coolvetica Compressed', 'Coolvetica Condensed', 'Coolvetica Crammed', 'Coolvetica', 'Helvetica Real', 'Kokila Real', 'GFS Didot', 'Montserrat', 'Barlow Condensed', 'Space Grotesk', 'Bitcount Prop Single', 'Roboto', 'Shadows Into Light', 'Luckiest Guy', 'Mea Culpa', 'Holtwood One SC'])
    { let n = 0; for (const w of [100, 300, 400, 500, 600, 700, 800, 900]) for (const st of ['', 'italic ']) n += (await document.fonts.load(`${st}${w} 40px "${f}"`).catch(() => [])).length;
      if (!n) this.warn('font did not load: ' + f); }
  }

  // ------------------------------------------------------------ time & visibility
  localTime(L, t) { // layer source time
    const st = L.start_time || 0, str = (L.stretch || 100) / 100;
    const tr = (L.props || []).find((p) => p.m === 'ADBE Time Remapping');
    if (L.time_remap_enabled && tr) return evalProp(tr, t);
    return (t - st) / str;
  }
  // in/out points are frame-aligned but stored rounded to 1e-4 s: compare with a 1 ms tolerance
  active(L, t) { return isEnabled(L) && t >= L.in_point - 1e-3 && t < L.out_point - 1e-3; }

  // ------------------------------------------------------------ expressions context
  ctxFor(comp, L) {
    const self = this;
    return {
      frameDuration: 1 / comp.fps,
      index: (L.i ?? 0) + 1,
      seed: (L.i ?? 0) + 1,
      fx2: comp.fx2, inPoint: L.in_point, outPoint: L.out_point, startTime: L.start_time || 0, compW: comp.w, compH: comp.h,
      effectValue(name) {
        const fx = findM(L, 'ADBE Effect Parade');
        const e = fx?.c?.find((x) => x.n === name);
        const p = e?.c?.find((x) => !x.c);
        return p ? evalProp(p, self._t) : 0;
      },
      effectProp(name) {
        const fx = findM(L, 'ADBE Effect Parade');
        return fx?.c?.find((x) => x.n === name)?.c?.find((x) => !x.c);
      },
      roundabout() {   // JIM Roundabout 3D rig (biz outro): parent null's pseudo effect + this layer's rank among the parent's children
        const par = comp.layers.find((x) => x.i === L.parent);
        const e = par && findM(par, 'ADBE Effect Parade')?.c?.find((x) => x.n === 'Roundabout 3D');
        if (!e) return null;
        const v = (n, d) => { const q = e.c?.find((x) => x.n === n && !x.c); const r = q ? evalProp(q, self._t) : d; return r ?? d; };
        const sib = comp.layers.filter((x) => x.parent === L.parent && x.i !== par.i).map((x) => x.i).sort((a, b) => a - b);
        return { infl: v('Influence', 100) / 100, radius: v('Radius', 0), arc: v('Arc', 360), start: v('Start Angle', 0),
          tiltX: v('Tilt X', 0), tiltY: v('Tilt Y', 0), orient: v('Orient to Center', 0), idx: Math.max(0, sib.indexOf(L.i)), n: sib.length };
      },
      ctrl(compName, layerName, effName) {
        const c = compName == null ? comp : self.compsByName.get(compName);
        const l = c?.layers.find((x) => x.name === layerName);
        const fx = l && findM(l, 'ADBE Effect Parade');
        const e = fx?.c?.find((x) => x.n === effName);
        const p = e?.c?.find((x) => !x.c);
        return p ? evalProp(p, self._t) : 0;
      },
    };
  }

  // ------------------------------------------------------------ transforms
  sourceSize(L) {
    if (L.src_id != null) {
      const c = this.comps.get(L.src_id);
      if (c) return [c.w, c.h];
      const f = this.footage.get(L.src_id);
      if (f) return [f.width || 100, f.height || 100];
    }
    return [0, 0];
  }
  transformOf(comp, L, t) {
    const tg = findM(L, 'ADBE Transform Group') || { c: [] };
    const ctx = this.ctxFor(comp, L);
    const g = (m, d) => { const p = findM(tg, m); return p ? evalProp(p, t, ctx) : d; };
    const [sw, sh] = this.sourceSize(L);
    const isAV = L.type === 'AVLayer' && L.src_id != null;
    const isCam = L.type === 'CameraLayer';
    let anchor = isCam ? [0, 0, 0] : g('ADBE Anchor Point', isAV ? [sw / 2, sh / 2, 0] : [0, 0, 0]);
    if (L.type === 'ThreeDModelLayer') anchor = anchor.map((a) => (a * MODEL_U) / ANCHOR_RAW); // AE stores model anchors in raw units
    let pos;
    const sep = ['ADBE Position_0', 'ADBE Position_1', 'ADBE Position_2'].map((m) => findM(tg, m));
    const P = g('ADBE Position', [comp.w / 2, comp.h / 2, 0]);
    if (sep.some((p) => p && p.k)) pos = sep.map((p, i) => (p ? evalProp(p, t, ctx) : (P[i] || 0)));
    else pos = P;
    const sc = g('ADBE Scale', [100, 100, 100]);
    const ori = g('ADBE Orientation', [0, 0, 0]);
    const rx = g('ADBE Rotate X', 0), ry = g('ADBE Rotate Y', 0), rz = g('ADBE Rotate Z', 0);
    const op = g('ADBE Opacity', 100);
    const is3D = !!L.three_d_layer || isCam;
    let m = T(pos[0], pos[1], is3D ? pos[2] || 0 : 0);
    if (is3D) m = mm(m, mm(RX(ori[0]), mm(RY(ori[1]), RZ(ori[2]))));
    if (is3D) m = mm(m, mm(RX(rx), mm(RY(ry), RZ(rz))));
    else m = mm(m, RZ(rz));
    if (!isCam) m = mm(m, mm(S(sc[0] / 100, sc[1] / 100, is3D ? (sc[2] ?? 100) / 100 : 1), T(-anchor[0], -anchor[1], is3D ? -(anchor[2] || 0) : 0)));
    return { m, op: op / 100, is3D };
  }
  worldOf(comp, L, t, cache) {
    if (cache.has(L)) return cache.get(L);
    let { m, op, is3D } = this.transformOf(comp, L, t);
    if (L.parent != null) {
      const P = comp.layers.find((x) => x.i === L.parent);
      if (P) {
        const pw = this.worldOf(comp, P, t, cache);
        // parenting ignores parent's anchor-less scale on camera; uses full parent matrix
        m = mm(pw.m, m);
      }
    }
    const r = { m, op, is3D };
    cache.set(L, r);
    return r;
  }
  cameraOf(comp, t, cache) {
    const cams = comp.layers.filter((L) => L.type === 'CameraLayer' && this.active(L, t)).sort((a, b) => a.i - b.i);
    const W = comp.w, H = comp.h;
    if (!cams.length) {
      const zoom = W * 1.38889;
      return { view: inv(T(W / 2, H / 2, -zoom)), zoom, W, H };
    }
    const C = cams[0];
    const w = this.worldOf(comp, C, t, cache);
    const co = findM(C, 'ADBE Camera Options Group');
    const zoomP = co && findM(co, 'ADBE Camera Zoom');
    const zoom = zoomP ? evalProp(zoomP, t) : W * 1.38889;
    // one-node camera: camera space x right, y down, z forward. Its world origin is at comp centre offset.
    return { view: inv(w.m), zoom, W, H, layer: C, dof: co };
  }
  // project a world point to clip space of target (W,H)
  clip3(cam, p) {
    const c = xf(cam.view, p);
    const Z = c[2];
    return [(2 * cam.zoom * c[0]) / cam.W, (2 * cam.zoom * c[1]) / cam.H, 0, Z];
  }
  clip2(W, H, p) { return [(p[0] / W) * 2 - 1, (p[1] / H) * 2 - 1, 0, 1]; }

  // ------------------------------------------------------------ assets
  async loadImage(url) {
    if (this.images.has(url)) return this.images.get(url);
    const pr = new Promise((res) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => { this.warn('missing ' + url); res(null); };
      im.src = url;
    });
    this.images.set(url, pr);
    const im = await pr;
    this.images.set(url, im);
    return im;
  }
  // the source picture (still or video frame) of a layer referenced by an effect (1-based index), whether or not it is shown
  layerSourceRef(comp, idx, t) {
    const RL = comp.layers.find((x) => x.i === idx - 1), f = RL && this.footage.get(RL.src_id);
    if (!f || f.source_type === 'SolidSource') return null;
    return f.is_still || !f.duration ? this.assetUrl(f) : this.videoFrameUrl(f, this.localTime(RL, t));
  }
  layerSourceImage(comp, idx, t) {
    const u = this.layerSourceRef(comp, idx, t), im = u && this.images.get(u);
    return im && !(im instanceof Promise) ? im : null;
  }
  // Audio Spectrum: the audio layer it listens to (param 1 = 1-based layer index in the same comp) and its footage
  audSpectSource(comp, e) {
    const idx = findM(e, 'ADBE AudSpect-0001')?.v;
    const AL = comp.layers.find((x) => x.i === idx - 1);
    const f = AL && this.footage.get(AL.src_id);
    return f?.file ? { L: AL, url: '/pcm/' + encodeURIComponent(f.file.split(/[\\/]/).pop()) } : null;
  }
  async loadPcm(src) {
    if (!src) return;
    this.pcm = this.pcm || new Map();
    if (this.pcm.has(src.url)) return this.pcm.get(src.url);
    const pr = fetch(src.url).then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => (b ? new Float32Array(b) : null)).catch(() => null);
    this.pcm.set(src.url, pr);
    const a = await pr; this.pcm.set(src.url, a);
    if (!a) this.warn('missing audio ' + src.url);
    return a;
  }
  async loadModel(f) {
    if (!this.models) this.models = new ModelRenderer(1080, 1920);
    const url = this.assetUrl(f);
    const name = (f.file || '').split(/[\\/]/).pop();
    await this.models.load(url, this.modelOpts?.[name] || {});
    return url;
  }
  // Walk visible layers and preload what will be drawn at time t.
  async prepare(comp, t, depth = 0, opts = {}) {
    if (depth > 12) return;
    if (!opts.tw) for (const L of comp.layers) {
      if (L.adjustment_layer && this.active(L, t) && findM(L, 'ADBE Effect Parade')?.c?.some((e) => e.m === 'S_TimeWarpRGB' && !e.off)) {
        await this.prepare(comp, Math.min(t + 1 / comp.fps, L.out_point - 1e-4), depth, { tw: 1 }); await this.prepare(comp, Math.max(t - 1 / comp.fps, L.in_point), depth, { tw: 1 });
        break;
      }
    }
    // Posterize Time re-renders what is below at the stepped time: preload that time too (else its video frames were missing
    // and footage vanished on every frame where the stepped time differs: Hormozi s09/s10/s11)
    if (!opts.tw) for (const L of comp.layers) {
      const pe = L.adjustment_layer && this.active(L, t) ? findM(L, 'ADBE Effect Parade')?.c?.find((e) => e.m === 'ADBE Posterize Time' && !e.off) : null;
      if (!pe) continue;
      const fr = evalProp(findM(pe, 'ADBE Posterize Time-0001'), t) ?? 12, tq = Math.floor(t * fr + 1e-6) / fr;
      if (Math.abs(tq - t) > 1e-6) await this.prepare(comp, tq, depth, { tw: 1 });
    }
    for (const L of comp.layers) {
      if (!this.active(L, t) && !(L.is_track_matte && t >= L.in_point && t < L.out_point)) continue;
      for (const e of findM(L, 'ADBE Effect Parade')?.c || []) {
        if (e.off) continue;
        if (e.m === 'ADBE AudSpect') await this.loadPcm(this.audSpectSource(comp, e));
        if (e.m === 'ADBE Displacement Map') { const u = this.layerSourceRef(comp, findM(e, 'ADBE Displacement Map-0001')?.v, t); if (u) await this.loadImage(u); }
        if (e.m === 'ADBE Compound Blur') { const u = this.layerSourceRef(comp, findM(e, 'ADBE Compound Blur-0001')?.v, t); if (u) await this.loadImage(u); }
      }
      if (L.src_id == null) continue;
      const lt = this.localTime(L, t);
      const sub = this.comps.get(L.src_id);
      if (sub) { await this.prepare(sub, lt, depth + 1); continue; }
      const f = this.footage.get(L.src_id);
      if (!f || f.source_type === 'SolidSource' || /\.(mp3|wav|aac|m4a|aif+)$/i.test(f.file || f.name)) continue;
      if (/\.glb$/i.test(f.file || '')) { await this.loadModel(f); const e = this.envLight(comp); if (e) await this.models.loadEnv(e.url); continue; }
      if (f.is_still || !f.duration) { const u = this.assetUrl(f); if (u) await this.loadImage(u); }
      else { const u = this.videoFrameUrl(f, lt); if (u) await this.loadImage(u); }
    }
    if (this.textNeeded) await this.textNeeded;
  }

  // ------------------------------------------------------------ layer content → target (+ rect in layer space)
  content(comp, L, t, opts) {
    const g = this.g;
    const lt = this.localTime(L, t);
    if (L.type === 'TextLayer') {
      const anim = textAnimation(L, t, this.ctxFor(comp, L));
      const ss = Math.max(1, Math.min(8, (opts.scaleHint || 1) * this.ss)); // big near-camera words need >4x or they upscale soft
      const r = drawText(anim, ss);
      const tex = g.texFromImage(r.canvas);
      const tg = g.target(r.canvas.width, r.canvas.height);
      g.copy(tex, tg); g.deleteTex(tex);
      return { tg, rect: [-r.ox, -r.oy, -r.ox + r.canvas.width / r.scale, -r.oy + r.canvas.height / r.scale] };   // drawText may lower ss (8000 px cap)
    }
    if (L.type === 'ShapeLayer') return this.shapeContent(comp, L, t, opts);
    if (L.src_id == null) return null;
    const sub = this.comps.get(L.src_id);
    if (sub) {
      const tg = this.renderComp(sub, lt, { ...opts, tc: this.localTime(L, opts.tcL ?? t) });
      return { tg, rect: [0, 0, sub.w, sub.h] };
    }
    const f = this.footage.get(L.src_id);
    if (!f) return null;
    if (L.null_layer) return null;
    if (f.source_type === 'SolidSource') {
      const tg = g.target(Math.min(f.width, 4096), Math.min(f.height, 4096));
      const c = f.color || [0, 0, 0];
      g.clear(tg, [c[0], c[1], c[2], 1]);
      return { tg, rect: [0, 0, f.width, f.height] };
    }
    const url = f.is_still || !f.duration ? this.assetUrl(f) : this.videoFrameUrl(f, lt);
    const im = url && this.images.get(url);
    if (!im || im instanceof Promise) return null;
    const tex = g.texFromImage(im);
    const tg = g.target(im.width, im.height);
    g.copy(tex, tg); g.deleteTex(tex);
    return { tg, rect: [0, 0, f.width || im.width, f.height || im.height] };
  }

  shapeContent(comp, L, t, opts) {
    const root = findM(L, 'ADBE Root Vectors Group');
    if (!root) return null;
    const ctxE = this.ctxFor(comp, L);
    const ev = (p, d) => (p ? evalProp(p, t, ctxE) : d);
    const draws = []; // {path:Path2D in layer coords, fill, stroke, width, m:DOMMatrix}
    const pts = [];
    const walk = (grp, mat, opacity, inTrim = null) => {
      const items = findM(grp, 'ADBE Vectors Group')?.c || grp.c || [];
      const paths = [];
      let localM = mat;
      const vt = findM(grp, 'ADBE Vector Transform Group');
      if (vt) {
        const a = ev(findM(vt, 'ADBE Vector Anchor'), [0, 0]), p = ev(findM(vt, 'ADBE Vector Position'), [0, 0]);
        const s = ev(findM(vt, 'ADBE Vector Scale'), [100, 100]), r = ev(findM(vt, 'ADBE Vector Rotation'), 0);
        opacity *= ev(findM(vt, 'ADBE Vector Group Opacity'), 100) / 100;
        localM = mat.multiply(new DOMMatrix().translate(p[0], p[1]).rotate(r).scale(s[0] / 100, s[1] / 100).translate(-a[0], -a[1]));
      }
      let trim = inTrim; // AE: a Trim Paths also trims the groups above it in its parent
      for (const it of items) if (it.m === 'ADBE Vector Filter - Trim' && !it.off) trim = { s: ev(findM(it, 'ADBE Vector Trim Start'), 0), e: ev(findM(it, 'ADBE Vector Trim End'), 100), o: ev(findM(it, 'ADBE Vector Trim Offset'), 0) };
      for (const it of items) {
        if (it.off) continue; // disabled in AE
        if (it.m === 'ADBE Vector Group') { walk(it, localM, opacity, trim); continue; }
        if (it.m === 'ADBE Vector Shape - Rect') {
          const sz = ev(findM(it, 'ADBE Vector Rect Size'), [100, 100]), ps = ev(findM(it, 'ADBE Vector Rect Position'), [0, 0]);
          const rd = Math.min(ev(findM(it, 'ADBE Vector Rect Roundness'), 0), sz[0] / 2, sz[1] / 2);
          const p = new Path2D(); p.roundRect(ps[0] - sz[0] / 2, ps[1] - sz[1] / 2, sz[0], sz[1], rd);
          paths.push(p); pts.push([localM, ps[0] - sz[0] / 2, ps[1] - sz[1] / 2], [localM, ps[0] + sz[0] / 2, ps[1] + sz[1] / 2]);
        } else if (it.m === 'ADBE Vector Shape - Ellipse') {
          const sz = ev(findM(it, 'ADBE Vector Ellipse Size'), [100, 100]), ps = ev(findM(it, 'ADBE Vector Ellipse Position'), [0, 0]);
          const p = new Path2D(); p.ellipse(ps[0], ps[1], Math.abs(sz[0] / 2), Math.abs(sz[1] / 2), 0, 0, Math.PI * 2);
          paths.push(p); pts.push([localM, ps[0] - sz[0] / 2, ps[1] - sz[1] / 2], [localM, ps[0] + sz[0] / 2, ps[1] + sz[1] / 2]);
        } else if (it.m === 'ADBE Vector Shape - Star') { // polystar: type 1 star (inner+outer), 2 polygon
          const ty = ev(findM(it, 'ADBE Vector Star Type'), 1), n = Math.max(3, Math.round(ev(findM(it, 'ADBE Vector Star Points'), 5)));
          const ps = ev(findM(it, 'ADBE Vector Star Position'), [0, 0]), rot = ev(findM(it, 'ADBE Vector Star Rotation'), 0);
          const ro = ev(findM(it, 'ADBE Vector Star Outer Radius'), 100), ri = ev(findM(it, 'ADBE Vector Star Inner Radius'), 50);
          const p = new Path2D(), k = ty === 2 ? n : 2 * n;
          for (let j = 0; j < k; j++) {
            const r = ty === 2 || j % 2 === 0 ? ro : ri, a = ((rot - 90) * Math.PI) / 180 + (j * 2 * Math.PI) / k;
            const x = ps[0] + r * Math.cos(a), y = ps[1] + r * Math.sin(a);
            if (j) p.lineTo(x, y); else p.moveTo(x, y);
            pts.push([localM, x, y]);
          }
          p.closePath(); paths.push(p);
        } else if (it.m === 'ADBE Vector Shape - Group') {
          const sh = ev(findM(it, 'ADBE Vector Shape'), null);
          if (sh && sh._shape) { const bp = bezPath(sh); bp._len = bezLen(sh); paths.push(bp); sh.vtx.forEach((v, i) => { pts.push([localM, v[0], v[1]]); for (const d of [sh.in?.[i], sh.out?.[i]]) if (d) pts.push([localM, v[0] + d[0], v[1] + d[1]]); }); }   // bounds include the bezier handles (the curve stays inside their hull), or curves bulging past the vertices get clipped
        } else if (it.m === 'ADBE Vector Filter - Merge') {   // Merge Paths: 1 merge, 2 add, 3 subtract, 4 intersect, 5 exclude
          if (paths.length > 1) { const parts = paths.splice(0); paths.push({ merge: ev(findM(it, 'ADBE Vector Merge Type'), 2), parts }); }
        } else if (it.m === 'ADBE Vector Graphic - Fill' || it.m === 'ADBE Vector Graphic - Stroke') {
          const col = ev(findM(it, it.m.endsWith('Fill') ? 'ADBE Vector Fill Color' : 'ADBE Vector Stroke Color'), [1, 1, 1, 1]);
          const o = ev(findM(it, it.m.endsWith('Fill') ? 'ADBE Vector Fill Opacity' : 'ADBE Vector Stroke Opacity'), 100) / 100;
          const w = it.m.endsWith('Stroke') ? ev(findM(it, 'ADBE Vector Stroke Width'), 2) : 0;
          if (it.m.endsWith('Stroke') && w <= 0) continue;   // AE draws nothing; canvas would ignore lineWidth 0 and draw 1px
          for (const p of paths) draws.push({ p, m: localM, col, o: o * opacity, stroke: it.m.endsWith('Stroke'), w, trim, st: comp.fx2 && it });
        } else if (it.m === 'ADBE Vector Graphic - G-Fill' || it.m === 'ADBE Vector Graphic - G-Stroke') {
          const stroke = it.m.endsWith('Stroke');
          const w = stroke ? ev(findM(it, 'ADBE Vector Stroke Width'), 2) : 0;
          if (stroke && w <= 0) continue;
          const g = ev(findM(it, 'ADBE Vector Grad Colors'), null);
          const o = ev(findM(it, stroke ? 'ADBE Vector Stroke Opacity' : 'ADBE Vector Fill Opacity'), 100) / 100;
          const grad = { type: ev(findM(it, 'ADBE Vector Grad Type'), 1), s: ev(findM(it, 'ADBE Vector Grad Start Pt'), [0, 0]),
                         e: ev(findM(it, 'ADBE Vector Grad End Pt'), [100, 0]), stops: gradStops(g) };
          for (const p of paths) draws.push({ p, m: localM, col: [1, 1, 1, 1], o: o * opacity, stroke, w, trim, grad, st: comp.fx2 && it });
        }
      }
    };
    walk(root, new DOMMatrix(), 1);
    if (!draws.length || !pts.length) return null;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [m, x, y] of pts) { const q = m.transformPoint({ x, y }); x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
    const pad = 4 + Math.max(...draws.map((d) => d.w));
    x0 -= pad; y0 -= pad; x1 += pad; y1 += pad;
    const ss = Math.max(1, Math.min(3, (opts.scaleHint || 1) * this.ss));
    const W = Math.min(8192, Math.ceil((x1 - x0) * ss)), H = Math.min(8192, Math.ceil((y1 - y0) * ss));
    if (W < 1 || H < 1) return null;
    const cv = new OffscreenCanvas(W, H), c = cv.getContext('2d');
    for (const d of draws.reverse()) {
      c.save();
      c.setTransform(new DOMMatrix().scale(ss, ss).translate(-x0, -y0).multiply(d.m));
      c.globalAlpha = Math.max(0, Math.min(1, d.o * (d.col[3] ?? 1)));
      let css = `rgb(${d.col.slice(0, 3).map((v) => Math.round(v * 255)).join(',')})`;
      if (d.grad) {   // in layer coords: the transform above is already set
        const { s: a, e: b } = d.grad;
        css = d.grad.type === 2 ? c.createRadialGradient(a[0], a[1], 0, a[0], a[1], Math.hypot(b[0] - a[0], b[1] - a[1]) || 1)
                                : c.createLinearGradient(a[0], a[1], b[0], b[1]);
        for (const [pos, col] of d.grad.stops) css.addColorStop(pos, col);
      }
      if (d.stroke) {
        c.strokeStyle = css; c.lineWidth = d.w; c.lineCap = 'round'; c.lineJoin = 'round';
        if (d.st) { // fx2 comps: the project's own cap, join and miter (older dumps: always round)
          const sv = (m) => findM(d.st, `ADBE Vector Stroke ${m}`)?.v;
          c.lineCap = ['butt', 'round', 'square'][(sv('Line Cap') ?? 1) - 1]; c.lineJoin = ['miter', 'round', 'bevel'][(sv('Line Join') ?? 1) - 1]; c.miterLimit = sv('Miter Limit') ?? 4;
        }
        if (d.trim && (d.trim.s !== 0 || d.trim.e !== 100)) { // approximate trim with dash
          const L = d.p._len || 4000, s = (Math.min(d.trim.s, d.trim.e) / 100) * L, e = (Math.max(d.trim.s, d.trim.e) / 100) * L;
          c.setLineDash([Math.max(0.001, e - s), L * 2]); c.lineDashOffset = -s;
        }
        if (d.p.merge) for (const q of mergedLeaves(d.p)) c.stroke(q); else c.stroke(d.p);
      } else if (d.p.merge) { c.fillStyle = css; fillMerged(c, d.p, W, H); } else { c.fillStyle = css; c.fill(d.p); }
      c.restore();
    }
    const tex = this.g.texFromImage(cv.transferToImageBitmap());
    const tg = this.g.target(W, H);
    this.g.copy(tex, tg); this.g.deleteTex(tex);
    return { tg, rect: [x0, y0, x0 + W / ss, y0 + H / ss] };
  }

  // ------------------------------------------------------------ masks & effects
  // 1-based indices of masks an effect lists in its Compositing Options (AE: those masks limit only the effect)
  effectMaskRefs(e) {
    const mp = findM(findM(e, 'ADBE Effect Built In Params'), 'ADBE Effect Mask Parade');
    return (mp?.c || []).map((r) => findM(r, 'ADBE Effect Path Stream Ref')?.v).filter((v) => v > 0);
  }
  // only = mask indices to draw (an effect's references); otherwise all masks except effect-referenced ones
  maskTarget(L, t, ct, only = null) {
    const mp = findM(L, 'ADBE Mask Parade');
    const skip = new Set(only ? [] : (findM(L, 'ADBE Effect Parade')?.c || []).filter((e) => !e.off).flatMap((e) => this.effectMaskRefs(e)));
    const atoms = (mp?.c || []).filter((m) => m.m === 'ADBE Mask Atom');
    const masks = atoms.filter((m, i) => m.mode !== 6812 && (only ? only.includes(i + 1) : !skip.has(i + 1)));
    if (!masks.length) return null;
    const [rx0, ry0, rx1, ry1] = ct.rect;
    const W = ct.tg.w, H = ct.tg.h, sx = W / (rx1 - rx0), sy = H / (ry1 - ry0);
    const cv = new OffscreenCanvas(W, H), c = cv.getContext('2d');
    let first = true;
    let maxFeather = 0;
    for (const m of masks) {
      const sh = evalProp(findM(m, 'ADBE Mask Shape'), t);
      if (!sh || !sh._shape) continue;
      const op = (evalProp(findM(m, 'ADBE Mask Opacity'), t) ?? 100) / 100;
      const fe = evalProp(findM(m, 'ADBE Mask Feather'), t) ?? [0, 0];
      const ex = evalProp(findM(m, 'ADBE Mask Offset'), t) ?? 0;
      maxFeather = Math.max(maxFeather, fe[0] || 0);
      // large feathers: draw sharp on a padded canvas and blur on the GPU (canvas blur clips at the canvas edge)
      // only when the shape runs past the layer edge (the canvas blur would clip there) and the mask isn't inverted
      const outside = sh.vtx.some((v) => v[0] < rx0 || v[1] < ry0 || v[0] > rx1 || v[1] > ry1);
      const big = fe[0] > 100 && outside && !m.inv, P = big ? Math.ceil(fe[0] * sx * 1.2) : 0;
      let tmp = new OffscreenCanvas(W + 2 * P, H + 2 * P), tc = tmp.getContext('2d');
      tc.setTransform(sx, 0, 0, sy, -rx0 * sx + P, -ry0 * sy + P);
      if (fe[0] > 0.5 && !big) tc.filter = `blur(${(fe[0] * sx) / 2}px)`;
      tc.fillStyle = `rgba(255,255,255,${op})`;
      const mp = bezPath(sh);
      if (ex < 0) { // contract: fill, then erase a stroke band
        tc.fill(mp); tc.globalCompositeOperation = 'destination-out'; tc.lineWidth = -2 * ex; tc.lineJoin = 'round'; tc.strokeStyle = '#fff'; tc.stroke(mp); tc.globalCompositeOperation = 'source-over';
      } else {
        tc.fill(mp);
        if (ex > 0) { tc.lineWidth = 2 * ex; tc.lineJoin = 'round'; tc.strokeStyle = `rgba(255,255,255,${op})`; tc.stroke(mp); }
      }
      if (big) {
        const g = this.g, tex = g.texFromImage(tmp.transferToImageBitmap()), a = g.target(W + 2 * P, H + 2 * P);
        g.copy(tex, a); g.deleteTex(tex);
        const b = g.blur(a, (fe[0] * sx) / 2, (fe[1] * sy) / 2); if (b !== a) g.release(a);
        const o = g.target(W, H); g.clear(o);
        const ex2 = (2 * P) / W, ey2 = (2 * P) / H;
        g.run('copy', o, {}, { uTex: b }, [[-1 - ex2, -1 - ey2, 0, 1], [1 + ex2, -1 - ey2, 0, 1], [-1 - ex2, 1 + ey2, 0, 1], [1 + ex2, 1 + ey2, 0, 1]]);
        g.release(b);
        const px = g.readPixels(o); g.release(o);
        tmp = new OffscreenCanvas(W, H); tc = tmp.getContext('2d');
        tc.putImageData(new ImageData(new Uint8ClampedArray(px.buffer), W, H), 0, 0);
      }
      if (m.inv) { tc.globalCompositeOperation = 'xor'; tc.setTransform(1, 0, 0, 1, 0, 0); tc.filter = 'none'; tc.fillStyle = '#fff'; tc.fillRect(0, 0, W, H); }
      const mode = m.mode || 6813;
      if (first && mode === 6814) { c.fillStyle = '#fff'; c.fillRect(0, 0, W, H); }
      c.globalCompositeOperation = mode === 6814 ? 'destination-out' : mode === 6815 ? 'destination-in' : (first ? 'source-over' : 'source-over');
      c.drawImage(tmp, 0, 0);
      first = false;
    }
    const tex = this.g.texFromImage(cv.transferToImageBitmap());
    return tex;
  }

  // extra pixels needed around layer content so blurs / glows / shadows aren't clipped
  // enabled AE layer styles of L as [{kind, P(name, default)}]
  layerStyles(L, t) {
    const ls = findM(L, 'ADBE Layer Styles');
    if (!ls || ls.off) return [];
    const KIND = { dropShadow: 0, innerShadow: 1, innerGlow: 2, outerGlow: 3 };
    return (ls.c || []).filter((st) => st.m.endsWith('/enabled') && !st.off && st.m.split('/')[0] in KIND).map((st) => {
      const pre = st.m.split('/')[0];
      const P = (name, d) => { const q = (st.c || []).find((x) => x.m === `${pre}/${name}`); const v = q ? evalProp(q, t) : undefined; return v ?? d; };
      return { kind: KIND[pre], P };
    });
  }
  // Photoshop-style layer styles, in layer space after effects (AE order). Approximations: blend modes act inside the
  // layer (shadows/glows behind the layer composite as normal), Spread/Choke scale the blurred alpha, no Range/Jitter.
  applyStyles(L, t, tg, rect, keepInput = false) {
    const styles = this.layerStyles(L, t);
    if (!styles.length) return tg;
    const g = this.g, sx = tg.w / (rect[2] - rect[0]), D2R = Math.PI / 180, SIG = this.styleSigma ?? null;   // style Size -> Gaussian sigma (fit on gen: shadows/outer glow 1.0, inner styles 0.4)
    let cur = tg;
    // AE draws the behind-the-layer styles first, then the inner ones; apply inner styles to the plain layer
    for (const pass of [[1, 2], [0, 3]]) for (const st of styles.filter((x) => pass.includes(x.kind))) {
      const P = st.P, size = P('blur', 5) * sx, dist = (st.kind <= 1 ? P('distance', 5) : 0) * sx;
      const ang = (P('useGlobalAngle', 0) ? 120 : P('localLightingAngle', 120)) * D2R;
      const sg = SIG ?? (st.kind === 0 || st.kind === 3 ? 1.0 : 0.4), B = g.blur(cur, Math.max(0.3, size * sg), Math.max(0.3, size * sg));
      const col = P('color', [0, 0, 0, 1]);
      const o = g.target(cur.w, cur.h);
      g.run('lstyle', o, { uKind: st.kind, uMode: Math.round(P('mode2', 1)), uC: col.slice(0, 3), uOp: P('opacity', 75) / 100, uNoise: P('noise', 0) / 100,
        uSpread: P('chokeMatte', 0) / 100, uOff: [-Math.cos(ang) * dist, Math.sin(ang) * dist] }, { uTex: cur, uB: B });
      g.release(B); if (cur !== tg) g.release(cur); cur = o;
    }
    if (cur !== tg && !keepInput) g.release(tg);
    return cur;
  }
  effectPad(comp, L, t, sx, rect) {
    let pad = 0, big = 0;
    for (const st of this.layerStyles(L, t)) if (st.kind === 0 || st.kind === 3) pad = Math.max(pad, (st.kind === 0 ? st.P('distance', 5) : 0) + st.P('blur', 5) * 3);
    const fx = findM(L, 'ADBE Effect Parade');
    if (!fx?.c?.length) return Math.min(600, Math.ceil(pad * sx));
    for (const e of fx.c) {
      const PM = (suffix, d) => { const p = (e.c || []).find((x) => x.m === `${e.m}-${suffix}`); return p ? evalProp(p, t) : d; };
      if (/Gaussian Blur|Camera Lens Blur/.test(e.m)) pad = Math.max(pad, PM('0001', 0) * 1.5);
      else if (e.m === 'ADBE Box Blur2') pad = Math.max(pad, PM('0001', 0) * 2);
      else if (e.m === 'ADBE Drop Shadow') pad = Math.max(pad, PM('0004', 5) + PM('0005', 0) * 1.2);
      else if (e.m === 'PESS3') pad = Math.max(pad, PM('0004', 200) * (1 + PM('0075', 20) / 50));
      else if (e.m === 'CC RepeTile') big = Math.max(big, PM('0001', 0), PM('0002', 0), PM('0003', 0), PM('0004', 0));
      else if (e.m === 'PEDG' || e.m === 'PEDG2') pad = Math.max(pad, 160);
      else if (e.m === 'S_Rays') pad = Math.max(pad, PM('0051', 0) * 900);   // rays reach past the glyphs
      else if (e.m === 'BCC Cast Shadow') pad = Math.max(pad, 300);
      else if (e.m === 'ADBE Scatter') pad = Math.max(pad, PM('0001', 0) / 5);
      else if (e.m === 'ADBE Wave Warp') pad = Math.max(pad, PM('0002', 10) * 1.2);
      else if (e.m === 'ADBE Tile' && rect) {   // output larger than the layer: brands s02 earth map (320%) left a gap
        const W = rect[2] - rect[0], H = rect[3] - rect[1];
        big = Math.max(big, (PM('0004', 100) / 100 - 1) * W / 2, (PM('0005', 100) / 100 - 1) * H / 2);
      }
    }
    return Math.max(Math.min(600, Math.ceil(pad * sx)), Math.ceil(big * sx));
  }

  applyEffects(comp, L, t, tg, rect, isAdjustment = false) {
    const fx = findM(L, 'ADBE Effect Parade');
    if (!fx?.c?.length || this._noFx === L) return tg;
    const g = this.g;
    const sx = tg.w / (rect[2] - rect[0]);
    let cur = tg;
    const swap = (n) => { if (n !== cur) { g.release(cur); cur = n; } };
    // AE effect points on a shape or text layer are in a comp-sized layer space whose centre is the content origin, but the
    // content rect is in shape/text coords: shift it so every (q - rect[0]) point lands right (Hormozi Fire_Glow BG Flicker
    // radial ramp sat 540/960 px off -> flat background; the 'Ignore' Bezier Warp mesh 0..1080 x 0..1920 missed the glyphs).
    // Width/sx unchanged; the CC Jaws formula is shift-invariant.
    const prect = (L.type === 'ShapeLayer' || L.type === 'TextLayer') && !isAdjustment ? [rect[0] + comp.w / 2, rect[1] + comp.h / 2, rect[2] + comp.w / 2, rect[3] + comp.h / 2] : rect;
    for (const e of fx.c) {
      if (e.off) continue;
      // effect limited to masks (Compositing Options): run it, then keep its result only inside those masks
      const refs = isAdjustment ? [] : this.effectMaskRefs(e);
      const before = refs.length ? g.target(cur.w, cur.h) : null;
      if (before) g.copy(cur, before);
      this._applyEffect(comp, L, t, e, prect, sx, () => cur, (n) => swap(n), isAdjustment);
      if (before) {
        const mask = this.maskTarget(L, t, { tg: { w: cur.w, h: cur.h }, rect }, refs);
        const o = g.target(cur.w, cur.h);
        const k = (evalProp(findM(findM(e, 'ADBE Effect Built In Params'), 'ADBE Effect Mask Opacity'), t) ?? 100) / 100;
        g.run('mix', o, { uK: k, uHasMask: mask ? 1 : 0 }, { uTex: cur, uDst: before, uMask: mask || g.blank });
        if (mask) g.deleteTex(mask);
        g.release(before); swap(o);
      }
    }
    return cur;
  }

  _applyEffect(comp, L, t, e, rect, sx, getCur, swap, isAdjustment) {
    const g = this.g;
    let cur = getCur();
    const swap0 = swap; swap = (n) => { swap0(n); cur = getCur(); };
    {
      const P = (name, d) => { const p = (e.c || []).find((x) => x.n === name && !x.c); return p ? evalProp(p, t, this.ctxFor(comp, L)) : d; };
      const PM = (suffix, d) => { const p = (e.c || []).find((x) => x.m === `${e.m}-${suffix}`); return p ? evalProp(p, t, this.ctxFor(comp, L)) : d; };
      switch (e.m) {
        case 'ADBE Fill': swap(g.color(cur, 1, { uA: P('Color', [1, 0, 0, 1]), uK: (P('Opacity', 1) > 1 ? P('Opacity', 100) / 100 : P('Opacity', 1)) })); break;
        case 'ADBE Tint': swap(g.color(cur, 2, { uA: PM('0001', [0, 0, 0, 1]), uB: PM('0002', [1, 1, 1, 1]), uK: PM('0003', 100) / 100 })); break;
        case 'ADBE Exposure2': swap(g.color(cur, 3, { uA: [PM('0003', 0), PM('0004', 0), PM('0005', 1), 0] })); break;
        case 'ADBE Invert': swap(g.color(cur, 6)); break;
        case 'S_QuadTone': { const c0 = PM('0053', [0, 0, 0, 1]), c1 = PM('0052', [0.33, 0.33, 0.33, 1]), c2 = PM('0051', [0.66, 0.66, 0.66, 1]), c3 = PM('0050', [1, 1, 1, 1]);
          swap(g.color(cur, 22, { uA: [c0[0], c0[1], c0[2], c3[0]], uB: [c1[0], c1[1], c1[2], c3[1]], uC: [c2[0], c2[1], c2[2], c3[2]], uD: [PM('0060', 0.33), PM('0059', 0.66), 0, 0] })); break; }
        case 'ADBE Tritone': swap(g.color(cur, 20, { uA: PM('0001', [1, 1, 1, 1]), uB: PM('0002', [0.5, 0.5, 0.5, 1]), uC: PM('0003', [0, 0, 0, 1]), uK: 1 - PM('0004', 0) / 100 })); break;
        case 'ADBE Venetian Blinds': swap(g.color(cur, 21, { uA: [0, 0, PM('0002', 0), 0], uK: PM('0001', 0) / 100, uB: [Math.max(PM('0003', 10), 1) * sx, PM('0004', 0) * sx, 0, 0] })); break;
        case 'CC Threshold': swap(g.color(cur, 5, { uK: PM('0001', 0.5) > 1 ? PM('0001', 127) / 255 : PM('0001', 0.5) })); break;
        case 'ADBE Gaussian Blur 2': case 'ADBE Gaussian Blur': case 'ADBE Fast Blur': { // Fast Blur (Legacy): same Blurriness/Dimensions slots
          // fx2 comps: on a source wider than the comp the blur reads in comp px (joker chains, 2160 px precomp; one data point, re-check on the next set)
          const over = comp.fx2 && !isAdjustment && L.src_id != null ? Math.max(1, this.sourceSize(L)[0] / comp.w) : 1;
          const b = PM('0001', 0) * sx * BLUR_K / over, dim = PM('0002', 1);
          if (b > 0.3) swap(g.blur(cur, dim === 3 ? 0 : b, dim === 2 ? 0 : b));
          break;
        }
        case 'ADBE Box Blur2': {
          const r = PM('0001', 0) * sx * (e.fx2 ? Math.sqrt(PM('0002', 3) / 3) : 0.6), dim = PM('0003', 1);
          if (r > 0.3) swap(g.blur(cur, dim === 3 ? 0 : r, dim === 2 ? 0 : r));
          break;
        }
        case 'ADBE Camera Lens Blur': { const r = PM('0001', 0) * sx * 0.5; if (r > 0.3) swap(g.blur(cur, r, r)); break; }
        case 'BCC Cast Shadow': {   // built-in light + shadow plane: the silhouette projected from the light onto the plane, softened, behind the layer
          const lp = PM('5287', [540, -900]), lz = PM('5288', 1000) || 1000, pz = PM('5251', 0);
          const k = 1 - pz / lz;                                 // ray from the light through z=0 continued to the plane
          const L0 = [(lp[0] - rect[0]) * sx, (lp[1] - rect[1]) * sx], ik = 1 / Math.max(k, 0.05);
          const pr = g.target(cur.w, cur.h); g.clear(pr);
          g.run('transform', pr, { uM: [ik, 0, 0, 0, ik, 0, L0[0] * (1 - ik), L0[1] * (1 - ik), 1], uK: 1, uClamp: 0 }, { uTex: cur });
          const soft = PM('5262', 50) * 0.4 * sx, bl = g.blur(pr, soft + 0.01, soft * PM('5263', 1) + 0.01); g.release(pr);
          const out = g.target(cur.w, cur.h);
          g.run('shadow', out, { uOff: [0, 0], uA: PM('5266', [0, 0, 0, 1]), uK: PM('5267', 100) / 100, uOnly: 0 }, { uTex: bl, uDst: cur });
          g.release(bl); swap(out);
          break;
        }
        case 'ADBE Drop Shadow': {
          const col = PM('0001', [0, 0, 0, 1]), op = PM('0002', 127.5) / 255, dir = PM('0003', 135), dist = PM('0004', 5) * sx, soft = PM('0005', 0) * sx, only = PM('0006', 0);
          const bl = g.blur(cur, soft / 2.5 + 0.01, soft / 2.5 + 0.01);
          const out = g.target(cur.w, cur.h);
          g.run('shadow', out, { uOff: [dist * Math.sin(dir * D2R), -dist * Math.cos(dir * D2R)], uA: col, uK: op, uOnly: only ? 1 : 0 }, { uTex: bl, uDst: cur });
          g.release(bl); swap(out);
          break;
        }
        case 'PEDG': case 'PEDG2': { // Deep Glow (1 and 2, same Radius/Exposure names) approximation, gamma-correct like the plug-in's default:
          // to linear light, add Glow Iterations blurs from Radius halving down to 1 comp px (each at Exposure * K), back to display gamma
          const exp = P('Exposure', 0.5), R = P('Radius', 100), rad = R * sx, n = Math.max(5, Math.round(P('Glow Iterations', 8))), K = globalThis.__DGK ?? 0.6;
          const lin = g.target(cur.w, cur.h); g.run('gam', lin, { uK: 2.2 }, { uTex: cur });
          let acc = g.target(cur.w, cur.h); g.clear(acc);
          for (let k = 0; k < n; k++) {
            if (R / 3 / Math.pow(2, k) < 1) break;   // levels under 1 comp px add nothing but stacked copies of the source
            const b = g.blur(lin, Math.max(1, rad / 3 / Math.pow(2, k)));
            const o = g.target(cur.w, cur.h);
            g.run('add', o, { uK: exp * K }, { uTex: b, uDst: acc });
            g.release(b); g.release(acc); acc = o;
          }
          const fa = g.target(cur.w, cur.h); g.run('efade', fa, { uP: Math.min(cur.w, cur.h) * 0.12 }, { uTex: acc }); g.release(acc);
          const sum = g.target(cur.w, cur.h); g.run('add', sum, { uK: 1 }, { uTex: fa, uDst: lin }); g.release(fa); g.release(lin);
          const o = g.target(cur.w, cur.h); g.run('gam', o, { uK: 1 / 2.2 }, { uTex: sum }); g.release(sum);
          swap(o);
          break;
        }
        case 'ADBE Minimax': {
          const op = PM('0001', 2), rad = PM('0002', 0) * sx, dir = PM('0004', 1);
          const dirs = dir === 2 ? [[1, 0]] : dir === 3 ? [[0, 1]] : [[1, 0], [0, 1]];
          if (rad >= 1) {
            if (op === 1 || op === 2) swap(g.minimax(cur, rad, dirs, op === 1));
            else { const a = g.minimax(cur, rad, dirs, op === 4); swap(a); swap(g.minimax(cur, rad, dirs, op !== 4)); }
          }
          break;
        }
        case 'S_Gradient': {
          const a = P('Start XY', [0, 0]), b = P('End XY', [0, rect[3]]);
          const toPx = (p) => [(p[0] - rect[0]) * sx, (p[1] - rect[1]) * sx];
          // Sapphire Gradient, Combine 2 = multiply by a ramp from Start Color (at Start XY) to End Color (at End XY);
          // colours are greys in our projects, so their luma is used (was: fixed black->white at 60%, i.e. reversed)
          const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
          let c0 = lum(P('Start Color', [1, 1, 1, 1])), c1 = lum(P('End Color', [0, 0, 0, 1]));
          if (P('Swap Colors', 0)) [c0, c1] = [c1, c0];
          swap(g.color(cur, 7, { uA: [...toPx(a), c0, c1], uB: [...toPx(b), 0, 0], uK: 1 }));
          break;
        }
        case 'ADBE Linear Wipe': {
          const src = this.footage.get(L.src_id) || this.comps.get(L.src_id);
          const bw = src ? (src.width ?? src.w) : rect[2] - rect[0], bh = src ? (src.height ?? src.h) : rect[3] - rect[1];
          const bx = src ? 0 : rect[0], by = src ? 0 : rect[1];
          const an = PM('0002', 90), r = (an * Math.PI) / 180;
          const half = (Math.abs(bw * Math.sin(r)) + Math.abs(bh * Math.cos(r))) / 2;
          swap(g.color(cur, 12, { uA: [(bx + bw / 2 - rect[0]) * sx, (by + bh / 2 - rect[1]) * sx, an, half * sx], uK: PM('0001', 0) / 100, uB: [PM('0003', 0) * sx, 0, 0, 0] }));
          break;
        }
        case 'ADBE Color Balance (HLS)': swap(g.color(cur, 13, { uA: [PM('0001', 0), PM('0002', 0), PM('0003', 0), 0] })); break;
        case 'MB LookSuite3': { // Magic Bullet Looks: per-layer 3D LUT fitted from reel/engine pairs (luts.json)
          const key = `${comp.id}|${L.i}`, lut = this.luts?.[key];
          if (!lut) break;
          this._lutTex = this._lutTex || new Map();
          if (!this._lutTex.has(key)) this._lutTex.set(key, g.lut3dTex(lut.data, lut.n));
          if (lut.vig) swap(g.color(cur, 23, { uA: [lut.vig[0], lut.vig[1], lut.vig[2], 0] }));   // optional per-entry Lens Vignette (biz only); absent -> unchanged
          const o = g.target(cur.w, cur.h);
          g.run('lut3d', o, { uN: lut.n, uK: 1 }, { uTex: cur, uLut: this._lutTex.get(key) });
          swap(o);
          break;
        }
        case 'CS Vignette': { // CC Vignette: cos^4 falloff, circular in px; focal = half width / tan(AoV/2) x 1.1 (fitted on Hormozi s08
          // paper: 0.84 at the side edge, 0.50 at the top, 0.41 in the corner; the old UV-elliptical 0.6-corner look was far too weak vertically)
          const c = PM('0003', [comp.w / 2, comp.h / 2]), aov = Math.max(1, Math.min(179, PM('0002', 45))) * Math.PI / 360;
          const f = ((rect[2] - rect[0]) / 2) / Math.tan(aov) * 1.1 * sx;
          swap(g.color(cur, 8, { uA: [(c[0] - rect[0]) * sx, (c[1] - rect[1]) * sx, f, Math.max(0, PM('0001', 100)) / 100] })); break;
        }
        case 'ADBE CurvesCustom': {
          const cv = (e.c || []).find((x) => x.v && x.v._curves);
          if (cv) { const lut = g.lutTex(curvesLut(cv.v.channels)); swap(g.color(cur, 4, {}, lut)); g.deleteTex(lut); }
          break;
        }
        case 'ADBE Geometry2': {
          const [w, h] = [rect[2] - rect[0], rect[3] - rect[1]];
          const an = P('Anchor Point', [w / 2, h / 2]), ps = P('Position', [w / 2, h / 2]);
          const sh = P('Scale Height', 100), sw = P('Scale Width', sh), uni = P('Uniform Scale', 1);
          const rot = P('Rotation', 0), op = P('Opacity', 100) / 100;
          const scx = (uni ? sh : sw) / 100, scy = sh / 100;
          // inverse map: dst px → src px
          const m = new DOMMatrix().translate((ps[0] - rect[0]) * sx, (ps[1] - rect[1]) * sx).rotate(rot).scale(scx, scy).translate(-(an[0] - rect[0]) * sx, -(an[1] - rect[1]) * sx).inverse();
          const o = g.target(cur.w, cur.h);
          // on an adjustment layer AE transforms the layers below including what lies past the frame edge (Stop s17's
          // 166% background shrinks with no border); we only have the frame, so repeat its edge pixels
          g.run('transform', o, { uM: [m.a, m.b, 0, m.c, m.d, 0, m.e, m.f, 1], uK: op, uClamp: isAdjustment ? 1 : 0 }, { uTex: cur });
          swap(o);
          break;
        }
        case 'BCC Halftone': case 'X Halftone': {
          // BCC Color Scheme 2 = colour inks: at HT Scale 5 the dots average back to the source colour (noupfront reel:
          // "BIG" stays solid red/green), so only the B&W scheme gets the grey ink/paper screen
          if (PM('0852', 1) === 2) break;
          const cell = P('Cell', 3.7) * sx; // BCC default scale 5 ~ 3.7 px cells in layer space (measured on the reel brain)
          swap(g.color(cur, 9, { uK: Math.max(2, cell), uA: P('Ink', [0.11, 0.11, 0.11, 1]), uB: P('Paper', [0.86, 0.86, 0.86, 1]) }));
          break;
        }
        case 'APC Shatter': {   // glass pieces blown out from Force 1; held still before the layer's in-point
          const tau = Math.max(0, t - L.in_point), org = PM('0014', [cur.w / sx / 2, cur.h / sx / 2]);
          const W = (rect[2] - rect[0]), reps = Math.max(PM('0010', 10), 1), visc = Math.max(PM('0046', 0.5), 0.05);
          const go = (1 - Math.exp(-tau * 6 * visc)) / visc;   // velocity decays with viscosity
          const o = g.target(cur.w, cur.h);
          g.run('shatter', o, { uO: [(org[0] - rect[0]) * sx, (org[1] - rect[1]) * sx], uRing: W / reps * sx, uSec: Math.round(reps * 1.7),
            uR: PM('0028', 0.4) * W * 2 * sx, uAmt: 0.06 * PM('0030', 5) * go, uShrink: Math.min(0.35, 0.05 * PM('0030', 5) * go) }, { uTex: cur });
          swap(o);
          break;
        }
        case 'CC Light Sweep': {
          const c = P('Center', [(rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2]), dir = P('Direction', 30), w = P('Width', 80);
          const col = P('Light Color', [1, 1, 1, 1]), inten = P('Sweep Intensity', 50) / 100, edge = P('Edge Intensity', 100) / 100;
          const thick = PM('0007', 1) * sx * 2, shape = PM('0003', 1);
          const er = thick >= 1 && edge > 0 ? g.minimax(cur, thick, [[1, 0], [0, 1]], false) : null;
          const o = g.target(cur.w, cur.h);
          // AE's direction is clockwise from vertical; the band runs along that direction
          g.run('sweep', o, { uA: [(c[0] - rect[0]) * sx, (c[1] - rect[1]) * sx, dir, 0], uB: [col[0], col[1], col[2], 1], uK: w * sx, uSweep: inten, uEdge: er ? edge : 0, uShape: shape }, { uTex: cur, uE: er || cur });
          if (er) g.release(er);
          swap(o);
          break;
        }
        case 'ADBE Wave Warp': {
          const o = g.target(cur.w, cur.h), sp = PM('0005', 1);
          g.run('wavewarp', o, { uH: PM('0002', 10) * sx, uW: PM('0003', 40) * sx, uDir: PM('0004', 90), uPh: -2 * Math.PI * sp * t }, { uTex: cur });
          swap(o);
          break;
        }
        case 'PEQCAGL': { // Quick Chromatic Aberration: radial R/B scale; edge fringe ~1.7 px per unit (fit to the reel's ~5 px at 3.0)
          const amt = PM('0002', 0), half = Math.hypot(cur.w, cur.h) / 2;
          if (amt > 0) { const o = g.target(cur.w, cur.h); g.run('radialca', o, { uK: (amt * 1.7 * sx) / half }, { uTex: cur }); swap(o); }
          break;
        }
        case 'S_ScanLines': { // fine diagonal lines: period 2.7 px at 1080 wide, +-3 levels
          const o = g.target(cur.w, cur.h);
          g.run('scanlines', o, { uK: 3 / 255, uP: 2.7 * sx, uAng: PM('0052', 35) + 90 }, { uTex: cur });
          swap(o);
          break;
        }
        case 'S_TimeWarpRGB': if (isAdjustment && this._adj?.L === L) { // temporal: R from t+1 frame, B from t-1 frame
          const { comp: ac } = this._adj, dt = 1 / ac.fps, saveT = this._t, saveAdj = this._adj;
          this._adj = null;
          // clamp to the layer's own span: on its first/last frame there is no neighbour (was: blue from before the comp = 0 -> a yellow frame, noupfront s05 f108)
          const tA = Math.min(t + dt, L.out_point - 1e-4), tB = Math.max(t - dt, L.in_point);
          const A = this.renderComp(ac, tA, { tc: tA, onlyBelow: L.i }), B = this.renderComp(ac, tB, { tc: tB, onlyBelow: L.i });
          this._adj = saveAdj; this._t = saveT;
          const o = g.target(cur.w, cur.h);
          g.run('rgbtime', o, {}, { uTex: cur, uA: A, uB: B });
          g.release(A); g.release(B); swap(o);
          break;
        } // falls through to the spatial approximation
        case 'X RGB Split': {
          const o = g.target(cur.w, cur.h);
          g.run('rgbsplit', o, { uOff: [P('Amount', 8) * sx, 0] }, { uTex: cur });
          swap(o);
          break;
        }
        case 'ADBE Extract': { // key on Channel (1 luma, 2 R, 3 G, 4 B, 5 alpha): outside black..white -> transparent (softness ramps)
          const bp = PM('0003', 0) / 255, wp = PM('0004', 255) / 255, bs = PM('0005', 0) / 255, ws = PM('0006', 0) / 255;
          swap(g.color(cur, 11, { uA: [bp, wp, Math.max(bs, 1e-3), Math.max(ws, 1e-3)], uB: [PM('0002', 1), 0, 0, 0] }));
          break;
        }
        case 'ADBE Simple Choker': {
          // + chokes (erode), - spreads (dilate). Not pixels: AE moves the edge "in small increments" — calibrated on the gen
          // reel (pc + Jordan stickers, both -70): pixels drew rings ~2x too wide, value/8 too thin; value / 4 px fits
          const c = PM('0002', 0) / 4 * sx;
          if (Math.abs(c) >= 0.5) swap(g.minimax(cur, Math.abs(c), [[1, 0], [0, 1]], c < 0));
          break;
        }
        case 'ADBE Tile': { // Motion Tile: output size %, mirror edges
          // tiles repeat across the output area (Output Width/Height % of the layer, centred on it); effectPad grew the canvas for it
          const r0 = this._rect0 || rect, W = r0[2] - r0[0], H = r0[3] - r0[1];
          const c = PM('0001', [r0[0] + W / 2, r0[1] + H / 2]);
          const o = g.target(cur.w, cur.h);
          g.run('mtile', o, { uK: PM('0006', 0) ? 1 : 0, uOff: [W * PM('0004', 100) / 100, H * PM('0005', 100) / 100],
            uA: r0, uB: rect, uC: [c[0], c[1], W * PM('0002', 100) / 100, H * PM('0003', 100) / 100] }, { uTex: cur });
          swap(o);
          break;
        }
        case 'VIDEOCOPILOT OpticalFlares': {
          const pos = PM('0001', [rect[2] / 2, rect[3] / 2]), br = PM('0003', 100) / 100, sc = PM('0004', 100) / 100;
          const fl = PM('0050', 0) ? 1 : 0, spd = PM('0051', 40), amt = PM('0052', 60) / 100;
          // flicker: stepped random brightness every ~8-12 frames (measured on the reel)
          const step = Math.floor((this._t || t) * 30 / 10), rnd = Math.abs(Math.sin(step * 12.9898) * 43758.5453) % 1;
          const k = br * (1 - amt * 0.5 + amt * 0.5 * rnd);
          const o = g.target(cur.w, cur.h); g.clear(o);
          g.run('flare', o, { uPos: [(pos[0] - rect[0]) * sx, (pos[1] - rect[1]) * sx], uK: k * 1.6, uS: sc }, {});
          swap(o);
          break;
        }

        // --- added for the Sells project (Route A step 2); approximations are marked ---
        case 'ADBE Ramp': {
          const L2 = (q) => [(q[0] - rect[0]) * sx, (q[1] - rect[1]) * sx];
          const o = g.target(cur.w, cur.h);
          g.run('ramp', o, { uS: L2(PM('0001', [0, 0])), uE: L2(PM('0003', [0, 100])), uA: PM('0002', [0, 0, 0, 1]), uB: PM('0004', [1, 1, 1, 1]),
            uRad: PM('0005', 1) === 2 ? 1 : 0, uBlend: PM('0007', 0) / 100 }, { uTex: cur });
          swap(o); break;
        }
        case 'ADBE Fractal Noise': { // value-noise fbm stand-in for AE's noise; contrast/brightness/scale/complexity/evolution honoured
          const o = g.target(cur.w, cur.h), sc = PM('0010', 100), off = PM('0013', [0, 0]);
          g.run('fractal', o, { uOff: [(off[0] - rect[0]) * sx, (off[1] - rect[1]) * sx], uScale: Math.max(0.5, sc * sx), uContrast: PM('0004', 100) / 100,
            uBright: PM('0005', 0) / 100, uEvo: PM('0023', 0) / 360, uOp: PM('0029', 100) / 100, uOct: Math.min(8, Math.max(1, Math.round(PM('0015', 6)))),
            uTurb: PM('0001', 1) === 2 ? 1 : 0, uInv: PM('0003', 0) ? 1 : 0 }, { uTex: cur });
          swap(o); break;
        }
        case 'ADBE Find Edges': { const o = g.target(cur.w, cur.h); g.run('findedges', o, { uInv: PM('0001', 0), uBlend: PM('0002', 0) / 100 }, { uTex: cur }); swap(o); break; }
        case 'CC Spotlight': {   // From/To in layer px, Cone Angle x3 (fit by eye to noupfront f610/f640: AE's spot is ~3x wider than the raw angle), Edge Softness 0..1, Intensity %; the Gel layer is not used
          const F = PM('0001', [0, 0]), T = PM('0002', [540, 960]), o = g.target(cur.w, cur.h);
          g.run('spot', o, { uF: [(F[0] - rect[0]) * sx, (F[1] - rect[1]) * sx], uT: [(T[0] - rect[0]) * sx, (T[1] - rect[1]) * sx], uCone: PM('0004', 20) * 3,
            uSoft: Math.min(1, PM('0005', 0.5)), uI: PM('0007', 100) / 100 * 1.6, uAmb: 0.18, uCol: PM('0006', [1, 1, 1, 1]) }, { uTex: cur });
          swap(o); break;
        }
        case 'BCC Cross Glitch': {   // biz: on 3-5 frame adjustment layers; params unreadable (py_aep gives defaults), so a fixed block/RGB glitch while the layer is on
          const o = g.target(cur.w, cur.h); g.run('xglitch', o, { uPh: Math.floor(t * comp.fps), uAmt: 1 }, { uTex: cur }); swap(o);
          break;
        }
        case 'BCC3Twirl': case 'BCC Twirl': {   // Radius read as % of half the comp width, strength ~4x the Angle in degrees (fit by eye to noupfront f176-188)
          const R = PM('3615', 0) / 100 * (comp.w / 2) * sx;
          if (R > 0.5) { const c = PM('3612', [comp.w / 2, comp.h / 2]), o = g.target(cur.w, cur.h);
            g.run('twirl', o, { uC: [(c[0] - rect[0]) * sx, (c[1] - rect[1]) * sx], uR: R, uA: PM('3617', 0) * 4 * D2R, uSoft: PM('3620', 0) / 100 }, { uTex: cur }); swap(o); }
          break;
        }
        case 'S_Rays': {   // light rays: zoom-blur streaks from Center XY, added over the source (Rays Length 0 = no rays)
          const len = PM('0051', 0), c = PM('0050', [540, 960]);
          if (len > 0.001) {
            const zb = g.target(cur.w, cur.h);
            g.run('spinblur', zb, { uC: [(c[0] - rect[0]) * sx, (c[1] - rect[1]) * sx], uAng: 0, uZoom: len, uN: 48 }, { uTex: cur });
            const col = PM('0053', [1, 1, 1, 1]), tint = g.color(zb, 1, { uA: col, uK: PM('0070', 1) ? 0 : 1 }); g.release(zb);
            const o = g.target(cur.w, cur.h); g.run('add', o, { uK: PM('0052', 1) * 0.35 }, { uTex: tint, uDst: cur }); g.release(tint); swap(o);
          }
          break;
        }
        case 'ADBE Radial Blur': { // Type 1 = spin (amount in degrees), 2 = zoom
          const amt = PM('0001', 0), c = PM('0002', [540, 960]), zoom = PM('0003', 1) === 2;
          if (amt > 0) { const o = g.target(cur.w, cur.h); g.run('spinblur', o, { uC: [(c[0] - rect[0]) * sx, (c[1] - rect[1]) * sx], uAng: zoom ? 0 : amt * Math.PI / 180, uZoom: zoom ? amt / 100 : 0, uN: Math.max(8, Math.min(64, Math.round(PM('0004', 24)))) }, { uTex: cur }); swap(o); }
          break;
        }
        case 'ADBE Motion Blur': { // Directional Blur: 0001 direction (deg), 0002 length (px at comp scale)
          const ang = PM('0001', 0) * Math.PI / 180, len = PM('0002', 10) * sx;
          if (len > 0.5) { const o = g.target(cur.w, cur.h); g.run('dirblur', o, { uDir: [Math.cos(ang) * len, -Math.sin(ang) * len], uN: Math.max(8, Math.min(64, Math.round(len / 2))) }, { uTex: cur }); swap(o); }
          break;
        }
        case 'ADBE Roughen Edges': { // approx: noisy threshold of the blurred alpha
          const bd = PM('0002', 8) * sx, B = g.blur(cur, Math.max(0.5, bd * 0.5), Math.max(0.5, bd * 0.5)), off = PM('0007', [0, 0]);
          const o = g.target(cur.w, cur.h);
          g.run('roughen', o, { uScale: Math.max(1, PM('0005', 100) * sx * 0.25), uSharp: Math.max(0.2, PM('0003', 1)), uEvo: PM('0009', 0) / 360, uStr: comp.fx2 ? PM('0006', 0) / 100 : 0, uOff: [off[0] * sx, off[1] * sx] }, { uTex: cur, uBlur: B });
          g.release(B); swap(o); break;
        }
        case 'ADBE Turbulent Displace': {
          const o = g.target(cur.w, cur.h), off = PM('0004', [0, 0]);
          g.run('turbdisp', o, { uAmt: PM('0002', 50) * sx * 0.6 * (comp.fx2 ? Math.min(1, PM('0003', 100) / 50) : 1), uSize: Math.max(1, PM('0003', 100) * sx), uEvo: PM('0006', 0) / 360, uOct: Math.max(1, Math.round(PM('0005', 1))),
            uOff: [(off[0] - rect[0]) * sx, (off[1] - rect[1]) * sx] }, { uTex: cur });
          swap(o); break;
        }
        case 'ADBE Noise HLS2': case 'ADBE Noise HLS': case 'ADBE Noise HLS Auto2': {   // Auto = new grain every frame
          const o = g.target(cur.w, cur.h), auto = e.m === 'ADBE Noise HLS Auto2' || (e.m === 'ADBE Noise HLS2' && PM('0006', 0) === 0);
          g.run('noisehls', o, { uL: PM('0003', 0) / 100, uPh: auto ? Math.floor(t * comp.fps) : PM('0006', 0), uGrain: Math.max(1, PM('0005', 1) * sx) }, { uTex: cur });
          swap(o); break;
        }
        case 'ADBE Glo2': { // AE Glow, approx: threshold (%), blur by radius, add back * intensity (params 0002 threshold, 0003 radius, 0004 intensity)
          const bt = g.target(cur.w, cur.h); g.run('bright', bt, { uT: PM('0002', 60) > 100 ? PM('0002', 60) / 255 : PM('0002', 60) / 100 }, { uTex: cur });   // threshold is 0-255 in the dump (183 = 72 %)
          const w = Math.max(1, PM('0003', 10) * sx * 0.5), bl = g.blur(bt, w, w); g.release(bt);
          const o = g.target(cur.w, cur.h); g.run('add', o, { uK: PM('0004', 1) }, { uTex: bl, uDst: cur });
          g.release(bl); swap(o); break;
        }
        case 'ADBE Lumetri': { // subset (approx): Exposure (stops), Saturation (100 = neutral), Vibrance as half-strength extra
          // saturation; curves/wheels/creative/HSL are not decoded (the Hormozi use sets only these three)
          const ex = PM('0011', 0), sat = (PM('0020', 100) - 100) + PM('0030', 0) * 0.5;
          if (Math.abs(ex) > 1e-3) swap(g.color(cur, 3, { uA: [ex, 0, 1, 0] }));
          if (Math.abs(sat) > 1e-3) swap(g.color(cur, 13, { uA: [0, 0, sat, 0] }));
          break;
        }
        case 'ADBE Unsharp Mask2': case 'ADBE Sharpen': { // approx: cur + amount x (cur - gaussian); Sharpen = 1 px radius
          const amt = (e.m === 'ADBE Sharpen' ? PM('0001', 0) : PM('0001', 50)) / 100, sig = Math.max(0.5, (e.m === 'ADBE Sharpen' ? 1 : PM('0002', 1) * 0.5) * sx);
          if (amt > 1e-3) { const bl = g.blur(cur, sig, sig), o = g.target(cur.w, cur.h); g.run('mix', o, { uK: 1 + amt, uHasMask: 0 }, { uTex: cur, uDst: bl, uMask: g.blank }); g.release(bl); swap(o); }
          break;
        }
        case 'ADBE Brightness & Contrast 2': {
          if (PM('0003', 0)) { // Use Legacy: brightness adds b/255, contrast scales about mid grey (exposure op: rgb*2^x + y)
            const b = PM('0001', 0) / 255, k = Math.max(0.01, 1 + PM('0002', 0) / 100);
            swap(g.color(cur, 3, { uA: [Math.log2(k), 0.5 - 0.5 * k + b, 1, 0] })); break;
          }
          // modern (default) B&C keeps black and white fixed (the legacy add lifted Hormozi s09's blacks 1 -> 9). Approx curve:
          // brightness = midtone gamma (+-150 -> exponent 1/1.5..1/0.5; b/100 lifted s09's median 52 -> 92 vs the reel's 44, b/300 -> 67:
          // still too bright, AE's real curve is milder or something later darkens), contrast = blend toward a smoothstep S-curve
          const b = PM('0001', 0) / 300, c = PM('0002', 0) / 100, ch = new Float32Array(256);
          for (let i = 0; i < 256; i++) {
            let x = Math.pow(i / 255, 1 / Math.max(0.05, 1 + b));
            x = Math.min(1, Math.max(0, x + c * (x * x * (3 - 2 * x) - x)));
            ch[i] = Math.round(x * 255);
          }
          const lut = g.lutTex([ch, ch, ch]); swap(g.color(cur, 4, {}, lut)); g.deleteTex(lut); break;
        }
        case 'S_Glow': { // approx: threshold, blur by glow width, add back * brightness
          const bt = g.target(cur.w, cur.h); g.run('bright', bt, { uT: PM('0052', 0.6) }, { uTex: cur });
          const w = PM('0054', 96) * sx * 0.25, bl = g.blur(bt, w, w); g.release(bt);
          const o = g.target(cur.w, cur.h); g.run('add', o, { uK: PM('0050', 1) * 0.5 }, { uTex: bl, uDst: cur });
          g.release(bl); swap(o); break;
        }
        case 'ADBE Compound Blur': { // blur map = the referenced layer's source (used even when that layer is hidden, as AE
          // does), stretched to the layer; white = Maximum Blur, black = sharp. Variable radius approximated by a mix.
          const r = PM('0002', 20) * sx * 0.5, bl = g.blur(cur, r, r), o = g.target(cur.w, cur.h);
          const map = this.layerSourceImage(comp, PM('0001', 0), t);
          if (map) {
            const tex = g.texFromImage(map);
            g.run('mapmix', o, { uInv: PM('0004', 0) ? 1 : 0 }, { uTex: cur, uB: bl, uMap: tex }); g.deleteTex(tex);
          } else g.run('lumamix', o, {}, { uTex: cur, uB: bl });   // no map layer: the layer's own luma
          g.release(bl); swap(o); break;
        }
        case 'ADBE 4ColorGradient': {
          const L2 = (q) => [(q[0] - rect[0]) * sx, (q[1] - rect[1]) * sx];
          const o = g.target(cur.w, cur.h);
          g.run('fourcolor', o, { uP0: L2(PM('0001', [0, 0])), uP1: L2(PM('0003', [rect[2], 0])), uP2: L2(PM('0005', [0, rect[3]])), uP3: L2(PM('0007', [rect[2], rect[3]])),
            uC0: PM('0002', [1, 1, 0, 1]), uC1: PM('0004', [0, 1, 0, 1]), uC2: PM('0006', [1, 0, 1, 1]), uC3: PM('0008', [0, 0, 1, 1]),
            uPow: 1 + 2 * (PM('0009', 100) / 100), uK: PM('0013', 100) / 100 }, { uTex: cur });
          swap(o); break;
        }
        case 'ADBE Optics Compensation': { // reverse off only (the case in our projects); FOV measured across the layer's width or height
          if (PM('0002', 0)) { this.warn('Optics Compensation reverse not implemented'); break; }
          const fov = PM('0001', 0), c = PM('0004', [rect[2] / 2, rect[3] / 2]);
          if (fov <= 0) break;
          const half = (PM('0003', 1) === 2 ? (rect[3] - rect[1]) : (rect[2] - rect[0])) / 2 * sx;
          const o = g.target(cur.w, cur.h);
          g.run('optics', o, { uC: [(c[0] - rect[0]) * sx, (c[1] - rect[1]) * sx], uR: half, uTh: Math.min(fov, 170) / 2 * Math.PI / 180 }, { uTex: cur });
          swap(o); break;
        }
        case 'ADBE Grid': { // Size From 2/3 (width / width & height sliders); Corner Point mode uses |corner - anchor|
          const a = PM('0001', [0, 0]), from = PM('0002', 2), wv = PM('0004', 100), hv = PM('0005', 100), cn = PM('0003', [a[0] + 100, a[1] + 100]);
          const cell = from === 1 ? [Math.abs(cn[0] - a[0]), Math.abs(cn[1] - a[1])] : from === 2 ? [wv, wv] : [wv, hv];
          const o = g.target(cur.w, cur.h);
          g.run('grid', o, { uA: [(a[0] - rect[0]) * sx, (a[1] - rect[1]) * sx], uCell: [Math.max(1, cell[0] * sx), Math.max(1, cell[1] * sx)], uB: Math.max(0.5, PM('0006', 1) * sx),
            uCol: PM('0012', [1, 1, 1, 1]), uK: PM('0013', 100) / 100, uOnly: PM('0014', 2) === 1 ? 1 : 0 }, { uTex: cur });
          swap(o); break;
        }
        case 'APC Colorama': { // custom Output Cycle palettes aren't decodable from the .aep: use a LUT measured from the reel
          // (luts.json key colorama|<comp id>|<layer i>, input = what reaches Colorama); without one, pass through
          const key = `colorama|${comp.id}|${L.i}`, lut = this.luts?.[key];
          if (!lut) break;
          this._lutTex = this._lutTex || new Map();
          if (!this._lutTex.has(key)) this._lutTex.set(key, g.lut3dTex(lut.data, lut.n));
          const o = g.target(cur.w, cur.h);
          g.run('lut3d', o, { uN: lut.n, uK: 1 }, { uTex: cur, uLut: this._lutTex.get(key) });
          swap(o); break;
        }
        // Echo at the ~1 ms echo time used here is invisible; CC Glass bevel lighting not implemented yet: both pass through
        case 'CC Radial Blur': {   // brands s01 sun rays: fading zoom of the cloud plate towards a centre above the frame
          const c = PM('0004', [rect[0] + (rect[2] - rect[0]) / 2, rect[1] + (rect[3] - rect[1]) / 2]);
          const o = g.target(cur.w, cur.h);
          g.run('radialblur', o, { uC: [(c[0] - rect[0]) * sx, (c[1] - rect[1]) * sx], uK: Math.min(1, PM('0002', 10) / 100), uType: Math.round(PM('0001', 1)) }, { uTex: cur });
          swap(o); break;
        }
        case 'CC Vector Blur': {   // Natural type only: smear along the lightness contours (brands s01 fractal caustics / seabed)
          const soft = PM('0007', 0) * sx, B = soft > 0.5 ? g.blur(cur, soft / 3, soft / 3) : cur;
          const o = g.target(cur.w, cur.h);
          g.run('vecblur', o, { uK: PM('0002', 10) * sx, uAng: PM('0003', 0) }, { uTex: cur, uB: B });
          if (B !== cur) g.release(B);
          if (PM('0001', 1) !== 1) this.warn('CC Vector Blur: only the Natural type is implemented');
          swap(o); break;
        }
        case 'CC Ball Action': {   // approximation: the layer becomes a grid of shaded dots (spacing, ball size %), scattered at random,
          // drifting with Scatter Motion, the grid tilted by Rotation about X; white dots shaded by Shading (brands s01 sea specks)
          const sp = Math.max(4, PM('0006', 10)), bs = PM('0007', 50) / 100, sc = PM('0001', 0), mo = PM('0008', 0), rot = PM('0003', 0) * Math.PI / 180;
          const shade = PM('0010', 0) / 100, W = rect[2] - rect[0], H = rect[3] - rect[1];
          const col = [1, 1, 1];   // a later Fill/Tint colours the dots (brands: Fill cyan)
          const cv = new OffscreenCanvas(cur.w, cur.h), c = cv.getContext('2d');
          const rnd = (k) => { const x = Math.sin(k * 127.1) * 43758.5453; return x - Math.floor(x); };
          const cy = H / 2, cr = Math.cos(rot);
          let k = 0;
          for (let y = sp / 2; y < H; y += sp) for (let x = sp / 2; x < W; x += sp, k++) {
            const a = rnd(k) * 6.2832, r = rnd(k + 0.37) * sc * 0.5 + mo, z = (rnd(k + 0.71) - 0.5) * sc;
            const bx = x + Math.cos(a) * r, by = cy + (y - cy) * cr + Math.sin(a) * r;
            const persp = 1 / Math.max(0.3, 1 + z / 1500), R = 0.5 * sp * bs * persp * sx;
            const X = bx * sx, Y = by * sx;
            const gr = c.createRadialGradient(X - R * 0.3, Y - R * 0.3, 0, X, Y, R);
            const lit = `rgba(${col.map((v) => Math.round(v * 255)).join(',')},1)`, dark = `rgba(${col.map((v) => Math.round(v * 255 * (1 - Math.abs(shade)))).join(',')},1)`;
            gr.addColorStop(0, shade < 0 ? lit : dark); gr.addColorStop(1, shade < 0 ? dark : lit);
            c.fillStyle = gr; c.beginPath(); c.arc(X, Y, R, 0, 6.2832); c.fill();
          }
          const tex = g.texFromImage(cv.transferToImageBitmap()), o = g.target(cur.w, cur.h);
          g.copy(tex, o); g.deleteTex(tex); swap(o); break;
        }
        case 'CC Slant': {   // brands s02 "people won't" reflection and astro shadow: shear about the floor point
          const F = PM('0004', [rect[0] + (rect[2] - rect[0]) / 2, rect[3]]), o = g.target(cur.w, cur.h);
          g.run('slant', o, { uF: [(F[0] - rect[0]) * sx, (F[1] - rect[1]) * sx], uK: PM('0001', 0) / 100, uH: PM('0003', 100) / 100,
            uSet: PM('0005', 0) ? 1 : 0, uA: PM('0006', [0, 0, 0, 1]) }, { uTex: cur });
          swap(o); break;
        }
        case 'CC Glass': {   // surface displacement by its own lightness (Bump Map = layer itself); lighting not implemented
          const soft = Math.max(1, PM('0004', 10) * sx), B = g.blur(cur, soft, soft), o = g.target(cur.w, cur.h);
          g.run('glass', o, { uK: (PM('0006', 100) / 100) * (PM('0005', 50) / 50) * 60 * sx, uS: soft }, { uTex: cur, uB: B });
          g.release(B); swap(o); break;
        }
        case 'ADBE Echo': break;
        case 'ADBE AudSpect': { // Digital display (bars) along Start->End; Side 1 = A (left of the line), 2 = B (right), 3 = both
          const src = this.audSpectSource(comp, e), pcm = src && this.pcm?.get(src.url);
          const SR = 22050, N = Math.max(1, Math.round(PM('0008', 64))), f0 = PM('0006', 20), f1 = PM('0007', 2000);
          const maxH = PM('0009', 1000), win = Math.max(8, Math.round((PM('0010', 90) / 1000) * SR)), side = PM('0021', 3);
          // the analysed window is centred one window length after the frame (best fit on the Stop reel: 0.14 s at 140 ms)
          const at = src ? (t - (src.L.start_time || 0)) + PM('0011', 0) / 1000 + win / SR : 0;
          const S = PM('0002', [0, 0]), E = PM('0003', [100, 0]), col = PM('0015', [1, 1, 1, 1]);
          const cv = new OffscreenCanvas(cur.w, cur.h), c = cv.getContext('2d');
          if (pcm) {
            const i0 = Math.round(at * SR - win / 2);
            const toPx = (q) => [(q[0] - rect[0]) * sx, (q[1] - rect[1]) * sx];
            const [ax, ay] = toPx(S), [bx, by] = toPx(E), len = Math.hypot(bx - ax, by - ay) || 1;
            const nx = -(by - ay) / len, ny = (bx - ax) / len;   // right-hand normal (down for a left->right line)
            c.strokeStyle = `rgba(${col[0] * 255},${col[1] * 255},${col[2] * 255},1)`; c.lineWidth = Math.max(1, PM('0012', 3) * sx); c.lineCap = 'butt';
            if (PM('0013', 0) > 0) c.filter = `blur(${PM('0013', 0) * sx}px)`;
            c.beginPath();
            for (let k = 0; k < N; k++) {
              const fq = N > 1 ? f0 + ((f1 - f0) * k) / (N - 1) : f0, w = (2 * Math.PI * fq) / SR;
              let re = 0, im = 0, ws = 0;   // Hann-windowed DFT at the band frequency, amplitude-normalised
              for (let j = 0; j < win; j++) { const x = pcm[i0 + j] || 0, h = 0.5 - 0.5 * Math.cos((2 * Math.PI * j) / (win - 1)); re += x * h * Math.cos(w * j); im -= x * h * Math.sin(w * j); ws += h; }
              // AE's band magnitude isn't documented: fitted on the Stop reel (78 bars x 51 frames, log-corr 0.74) as
              // maxH * 0.0404 * amplitude^0.5; a zero bar still draws a dot of the line thickness (the reel's dotted baseline)
              const hgt = Math.max(PM('0012', 3), maxH * 0.0404 * Math.sqrt((2 * Math.hypot(re, im)) / ws)) * sx;
              const px = ax + ((bx - ax) * (k + 0.5)) / N, py = ay + ((by - ay) * (k + 0.5)) / N;
              if (side !== 1) { c.moveTo(px, py); c.lineTo(px + nx * hgt, py + ny * hgt); }
              if (side !== 2) { c.moveTo(px, py); c.lineTo(px - nx * hgt, py - ny * hgt); }
            }
            c.stroke();
          }
          const tex = g.texFromImage(cv.transferToImageBitmap()), o = g.target(cur.w, cur.h);
          g.copy(tex, o); g.deleteTex(tex);
          if (PM('0023', 0)) this.warn('Audio Spectrum: Composite On Original not implemented');
          swap(o); break;
        }
        case 'CC Cylinder': {
          const D = Math.PI / 180, rx = PM('0009', 0) * D, ry = PM('0010', 0) * D, rz = PM('0011', 0) * D;
          const cx = Math.cos(rx), sxr = Math.sin(rx), cy = Math.cos(ry), sy = Math.sin(ry), cz = Math.cos(rz), sz = Math.sin(rz);
          // R = Rz*Ry*Rx (column-major for GLSL mat3)
          const m = [cy * cz, cy * sz, -sy, sxr * sy * cz - cx * sz, sxr * sy * sz + cx * cz, sxr * cy, cx * sy * cz + sxr * sz, cx * sy * sz - sxr * cz, cx * cy];
          const o = g.target(cur.w, cur.h);
          g.run('cylinder', o, { uR: m, uRad: (PM('0002', 100) / 100) * cur.w / (2 * Math.PI), uSize: [cur.w, cur.h] }, { uTex: cur });
          swap(o); break;
        }
        case 'CC Page Turn': { // approx: flat fold (no curl radius / lighting)
          const a = (PM('0002', 0) - 90) * Math.PI / 180, o = g.target(cur.w, cur.h), ctl = PM('0008', 1);
          let f = PM('0001', [0, 0]), N = [-Math.cos(a), -Math.sin(a)];
          if (comp.fx2 && ctl >= 3) { // Controls 3-6 = top left / top right / bottom left / bottom right corner: Fold Position is where that corner is dragged, the fold is halfway
            const r = this._rect0 || rect, C = [ctl % 2 ? r[0] : r[2], ctl > 4 ? r[3] : r[1]], v = [C[0] - f[0], C[1] - f[1]], l = Math.hypot(...v);
            if (l < 0.5) { g.release(o); break; }
            f = [(C[0] + f[0]) / 2, (C[1] + f[1]) / 2]; N = [v[0] / l, v[1] / l];
          }
          // the layer's own picture on the back (Back Page = this layer, the default) shows mirrored through the fold
          g.run('pageturn', o, { uF: [(f[0] - rect[0]) * sx, (f[1] - rect[1]) * sx], uN: N, uPaper: PM('0006', [1, 1, 1, 1]), uBackOp: PM('0009', 100) / 100, uSelf: comp.fx2 && PM('0005', 0) === L.i + 1 ? 1 : 0 }, { uTex: cur });
          swap(o); break;
        }
        case 'ADBE BEZMESH': { // approx: corner vertices only (tangents ignored), bilinear
          const L2 = (q) => [(q[0] - rect[0]) * sx, (q[1] - rect[1]) * sx];
          const tl = PM('0001', [0, 0]), tr = PM('0004', [100, 0]), br = PM('0007', [100, 100]), bl = PM('0010', [0, 100]);
          const src0 = L2([0, 0]), src1 = L2([tr[0], bl[1]]);
          const o = g.target(cur.w, cur.h);
          g.run('bezwarp', o, { uP0: L2(tl), uP1: L2(tr), uP2: L2(br), uP3: L2(bl), uQ0: src0, uQs: [src1[0] - src0[0], src1[1] - src0[1]] }, { uTex: cur });
          swap(o); break;
        }
        case 'ADBE Posterize Time': if (isAdjustment && this._adj?.L === L) { // re-render what's below at the stepped time
          const fr = PM('0001', 12), tq = Math.floor(t * fr + 1e-6) / fr;
          if (Math.abs(tq - t) > 1e-6) {
            const { comp: ac } = this._adj, saveT = this._t, saveAdj = this._adj; this._adj = null;
            const A = this.renderComp(ac, tq, { tc: tq, onlyBelow: L.i }); this._adj = saveAdj; this._t = saveT; swap(A);
          }
        } break;
        case 'ADBE Twirl': { // angle falls off as (1-d/r)^2; radius is % of the larger layer side (AE docs; matches gen reel f628 spiral)
          const ang = PM('0001', 0) * Math.PI / 180, c = PM('0003', [540, 960]);
          if (Math.abs(ang) > 1e-4) { const o = g.target(cur.w, cur.h); g.run('twirl', o, { uC: [(c[0] - rect[0]) * sx, (c[1] - rect[1]) * sx], uAng: ang, uR: Math.max(1, PM('0002', 50) / 100 * Math.max(...this.sourceSize(L).map((v, i) => v || (i ? comp.h : comp.w))) * sx) }, { uTex: cur }); swap(o); }
          break;
        }
        case 'CC Radial Fast Blur': { // zoom blur; Amount 100 ~ a 33 % streak (fit to gen reel f321, the Amount 60 peak)
          const amt = PM('0002', 0), c = PM('0001', [540, 960]);
          if (amt > 0.1) { const o = g.target(cur.w, cur.h); g.run('spinblur', o, { uC: [(c[0] - rect[0]) * sx, (c[1] - rect[1]) * sx], uAng: 0, uZoom: amt / 300 }, { uTex: cur }); swap(o); }
          break;
        }
        case 'ADBE Scatter': { // approx: random displacement up to +-Amount/5 px (reach fitted on Hormozi scene 6: Amount 500 spreads the
          // glow ellipse edge ~100 px; +-Amount/2 dissolved it over the frame); Grain 1 both, 2 horizontal, 3 vertical; Randomize Every Frame
          const amt = PM('0001', 0) * 0.4 * sx, gr = PM('0002', 1);
          if (amt > 0.5) { const o = g.target(cur.w, cur.h); g.run('scatter', o, { uAmt: amt, uPh: PM('0003', 0) ? Math.floor(t * comp.fps) : 0, uAx: [gr === 3 ? 0 : 1, gr === 2 ? 0 : 1] }, { uTex: cur }); swap(o); }
          break;
        }
        case 'ADBE Noise2': { // Amount %, Use Color Noise, Clip; new pattern every frame
          const o = g.target(cur.w, cur.h);
          g.run('noisergb', o, { uAmt: PM('0001', 0) / 100, uPh: Math.floor(t * comp.fps), uColor: PM('0002', 1), uClip: PM('0003', 1) }, { uTex: cur });
          swap(o); break;
        }
        case 'Universe_Distort_Heatwave': { // approx: drifting fbm displacement (intensity ~1.5 px/unit) + light blur
          const amt = PM('0002', 3) * 1.5 * sx, dir = (PM('0003', 90) - 90) * Math.PI / 180, sp = PM('0004', 30) * t * sx, size = Math.max(4, PM('0007', 95) * 1.5 * sx);
          const o = g.target(cur.w, cur.h);
          g.run('turbdisp', o, { uAmt: amt, uSize: size, uEvo: t * 0.3, uOct: 2, uOff: [Math.sin(dir) * sp, -Math.cos(dir) * sp] }, { uTex: cur });
          swap(o); const r = PM('0005', 25) / 25 * 0.6 * sx; if (r > 0.3) swap(g.blur(cur, r, r));
          break;
        }
        case 'CC Jaws': { // halves slide apart along the normal; Height = tooth depth (fraction of the layer), Width = tooth count
          const [lw, lh] = this.sourceSize(L).map((v, i) => v || (i ? comp.h : comp.w)), a = PM('0003', 0) * Math.PI / 180, c = PM('0002', [lw / 2, lh / 2]);
          const amp = PM('0004', 0) * lh * 0.5 * sx, span = Math.abs(Math.cos(a)) * lh + Math.abs(Math.sin(a)) * lw;
          const o = g.target(cur.w, cur.h);
          // Center is measured from the top-left of the layer's content; a shape layer drawn around its anchor has rect [-w/2-pad .. w/2+pad], so shift by (rect centre - half the layer size). Hormozi scene 3: the opening sat in the corner
          g.run('jaws', o, { uC: [(c[0] + (rect[0] + rect[2]) / 2 - lw / 2 - rect[0]) * sx, (c[1] + (rect[1] + rect[3]) / 2 - lh / 2 - rect[1]) * sx], uN: [-Math.sin(a), Math.cos(a)], uT: [Math.cos(a), Math.sin(a)],
            uS: PM('0001', 0) * (span * 0.5 * sx + amp), uAmp: amp, uPer: Math.max(2, (Math.abs(Math.cos(a)) * lw + Math.abs(Math.sin(a)) * lh) * sx / Math.max(1, PM('0005', 10))), uSharp: PM('0006', 1) === 1 ? 1 : 0 }, { uTex: cur });
          swap(o); break;
        }
        case 'Keylight 906': { // approx: colour-difference matte against the screen colour + despill
          const sc = P('Screen Colour', [0, 1, 0, 1]), pi = sc.slice(0, 3).indexOf(Math.max(...sc.slice(0, 3)));
          const o = g.target(cur.w, cur.h); g.run('keylight', o, { uSc: sc.slice(0, 3), uP: pi, uAvg: e.fx2 ? 1 : 0 }, { uTex: cur }); swap(o); break;
        }
        case 'ADBE Corner Pin': { // perspective map of the layer rect onto the 4 points
          const [lw, lh] = this.sourceSize(L), L2 = (q) => [(q[0] - rect[0]) * sx, (q[1] - rect[1]) * sx];
          const Hi = invHomography(L2(PM('0001', [0, 0])), L2(PM('0002', [lw, 0])), L2(PM('0004', [lw, lh])), L2(PM('0003', [0, lh])));
          if (Hi) { const o = g.target(cur.w, cur.h); g.run('cornerpin', o, { uH: Hi, uSz: [lw * sx, lh * sx], uOff: L2([0, 0]) }, { uTex: cur }); swap(o); }
          break;
        }
        case 'BCC4LED': { // approx: LED grid (cell ~ LED size + gap at 4 px/unit), brightness, mix with original
          const sz = P('LED Size X', 1), gap = P('LED Gap X', 0.2), cell = Math.max(2, (sz + gap) * 4 * sx), o = g.target(cur.w, cur.h);
          g.run('led', o, { uCell: [cell, cell], uGap: Math.min(0.8, gap / (sz + gap)), uBr: P('Brightness', 100) / 100, uMix: P('Mix with Original', 0) / 100 }, { uTex: cur });
          swap(o); break;
        }
        case 'Magic_Bullet_Suite_Magic_Bullet': { // Magic Bullet Film: fitted LUT if one exists (luts.json), else exposure + grain only
          const key = `${comp.id}|${L.i}`, lut = this.luts?.[key];
          if (lut) {
            this._lutTex = this._lutTex || new Map();
            if (!this._lutTex.has(key)) this._lutTex.set(key, g.lut3dTex(lut.data, lut.n));
            const o = g.target(cur.w, cur.h); g.run('lut3d', o, { uN: lut.n, uK: 1 }, { uTex: cur, uLut: this._lutTex.get(key) }); swap(o);
          } else {
            const ex = P('Exposure', 0); if (ex) swap(g.color(cur, 3, { uA: [ex, 0, 1, 0] }));
            const gr = P('Grain', 0); if (gr > 0) { const o = g.target(cur.w, cur.h); g.run('noisehls', o, { uL: gr / 100 * 0.06, uPh: Math.floor(t * comp.fps), uGrain: Math.max(1, 1.5 * sx) }, { uTex: cur }); swap(o); }
          }
          break;
        }
        // S_TimeSlice with Frame Offset 0, Noise Alpha with Amount 0, Optics Compensation at FOV 12 (<5 px at the corners): no visible change
        case 'S_TimeSlice': if (isAdjustment && this._adj?.L === L) { // approx: Slice Number 1 = one cut through the centre;
          // the start side of Slice Direction shows the frame (Frame Offset + 1) earlier (gen reel f594: top half still the bubble).
          // The earlier input is kept from the previous rendered frame (frames render in order): re-rendering an earlier time
          // here would miss video frames that were only preloaded for the current time (gen f354 showed hidden layers).
          const back = (P('Frame Offset', 0) + 1) / comp.fps, ang = P('Slice Direction', 90) * Math.PI / 180;
          this._tsPrev = this._tsPrev || new Map();
          const prev = this._tsPrev.get(L), keep = g.target(cur.w, cur.h); g.copy(cur, keep);
          if (prev && prev.tex.w === cur.w && prev.tex.h === cur.h && Math.abs(t - back - prev.t) < 0.25 / comp.fps) {
            const o = g.target(cur.w, cur.h); g.run('tslice', o, { uDir: [Math.cos(ang), Math.sin(ang)], uSoft: Math.max(0.5, P('Blur Mask', 12) * sx) }, { uTex: cur, uB: prev.tex }); swap(o);
          }
          if (prev) g.release(prev.tex);
          this._tsPrev.set(L, { t, tex: keep });
        } break;
        case 'ADBE Noise Alpha2': case 'ADBE Optics Compensation': break;
        // identity at the values these projects use, or a <=5 px shift: deliberately a no-op
        case 'ADBE Easy Levels2': { // e.levels = the Histogram arb: 5 groups (RGB, R, G, B, A) x (in black, in white, gamma, out black, out white), 0..1
          const lv = e.levels; if (!lv || lv.length < 25) break;
          const G = (i) => lv.slice(i * 5, i * 5 + 5), id = (q) => q[0] === 0 && q[1] === 1 && q[2] === 1 && q[3] === 0 && q[4] === 1;
          const pass = (r, gg, b, al) => swap(g.color(cur, 14, { uA: [r[0], gg[0], b[0], al[0]], uB: [r[1], gg[1], b[1], al[1]], uC: [r[2], gg[2], b[2], al[2]], uD: [r[3], gg[3], b[3], al[3]], uE: [r[4], gg[4], b[4], al[4]] }));
          const I = [0, 1, 1, 0, 1], M = G(0);
          if (!id(M)) pass(M, M, M, I);
          if (![1, 2, 3, 4].every((i) => id(G(i)))) pass(G(1), G(2), G(3), G(4));
          break;
        }
        case 'ADBE Displacement Map': { // map = the referenced layer's source picture stretched to this layer (luminance, 0.5 = no shift);
          // Max Horizontal/Vertical Displacement are in px; with no map layer it stays a no-op (older projects)
          const map = this.layerSourceImage(comp, PM('0001', 0), t);
          if (map) {
            const tex = g.texFromImage(map), o = g.target(cur.w, cur.h);
            g.run('dispmap', o, { uAmt: [PM('0003', 5) * sx, PM('0005', 5) * sx] }, { uTex: cur, uMap: tex }); g.deleteTex(tex); swap(o);
          } break;
        }
        case 'ADBE Pro Levels2': { // AE Levels (all channels): 0003 input black, 0004 input white, 0005 gamma, 0006 output black, 0007 output white (0..255)
          const ib = PM('0003', 0), iw = PM('0004', 255), ga = Math.max(0.1, PM('0005', 1)), ob = PM('0006', 0), ow = PM('0007', 255);
          const ch = new Uint8Array(256);
          for (let i = 0; i < 256; i++) { const x = Math.min(1, Math.max(0, (i - ib) / ((iw - ib) || 1))); ch[i] = Math.max(0, Math.min(255, Math.round(ob + (ow - ob) * Math.pow(x, 1 / ga)))); }
          const lut = g.lutTex([ch, ch, ch]); swap(g.color(cur, 4, {}, lut)); g.deleteTex(lut); break;
        }
        case 'PESS3': { // Shadow Studio 3, directional light (Light Type 1), approx; the other light types are not implemented
          if (PM('0001', 1) !== 1) { this.warn('Shadow Studio 3 light type not implemented'); break; }
          // the shadow is soft: sweep it on a copy of at most 900 px (the source stills are up to 17 MP), composite at full size
          const q = Math.min(1, 900 / Math.max(cur.w, cur.h)), lo = g.target(Math.ceil(cur.w * q), Math.ceil(cur.h * q)); g.copy(cur, lo);
          const len = PM('0004', 200) * sx * q, dir = PM('0002', 135) * D2R, soft = Math.max(0.3, (len * PM('0075', 20)) / 200), bl = g.blur(lo, soft, soft), sh = g.target(lo.w, lo.h), o = g.target(cur.w, cur.h);
          g.run('ss3', sh, { uOff: [len * Math.sin(dir), -len * Math.cos(dir)], uK: PM('0086', 100) / 100, uE: PM('0087', 0) / 100 }, { uTex: lo, uB1: bl });
          g.run('shadow', o, { uOff: [0, 0], uA: PM('0006', [0, 0, 0, 1]), uK: 1, uOnly: 0 }, { uTex: sh, uDst: cur });
          for (const x of [lo, bl, sh]) g.release(x);
          swap(o); break;
        }
        case 'CC Lens': {
          const c = PM('0001', [rect[2] / 2, rect[3] / 2]), o = g.target(cur.w, cur.h);
          g.run('cclens', o, { uC: [(c[0] - rect[0]) * sx, (c[1] - rect[1]) * sx], uR: (PM('0002', 50) / 100) * (rect[2] - rect[0]) / 2 * sx, uK: PM('0003', 100) / 100 }, { uTex: cur });
          swap(o); break;
        }
        case 'CC RepeTile': {
          const o = g.target(cur.w, cur.h);
          g.run('repetile', o, { uK: PM('0005', 1) - 1, uA: this._rect0 || rect, uB: rect, uC: [PM('0002', 0), PM('0004', 0), PM('0001', 0), PM('0003', 0)] }, { uTex: cur });
          swap(o); break;
        }
        case 'CC Twister': {
          const k = PM('0002', 0), c = PM('0004', [rect[2] / 2, rect[3] / 2]); if (k <= 0) break;
          const o = g.target(cur.w, cur.h);
          g.run('twister', o, { uC: [(c[0] - rect[0]) * sx, (c[1] - rect[1]) * sx], uK: k > 1 ? k / 100 : k, uS: PM('0003', 1) ? 1 : 0 }, { uTex: cur });
          swap(o); break;
        }
        case 'ADBE Solid Composite': {
          const c = PM('0002', [0, 0, 0, 1]), k = PM('0003', 100) / 100, o = g.target(cur.w, cur.h);
          g.clear(o, [c[0] * k, c[1] * k, c[2] * k, k]); g.run('copy', o, {}, { uTex: cur }, null, [g.gl.ONE, g.gl.ONE_MINUS_SRC_ALPHA]);
          swap(o); break;
        }
        // generator that replaces the layer's pixels with particles: not implemented, but never show the source solid
        // (it drew a full blue slab over Hormozi scene 6); the particles themselves are missing
        case 'CC Particle Systems II': { this.warn('effect not implemented (layer cleared): ' + e.m); const o = g.target(cur.w, cur.h); g.clear(o); swap(o); break; }
        case 'ADBE Slider Control': case 'ADBE Checkbox Control': case 'ADBE Layer Control': case 'ADBE Color Control': case 'ADBE Point Control': case 'ADBE Angle Control': break;
        default: if (!e.m.startsWith('Pseudo/')) this.warn('effect not implemented: ' + e.m + ' (' + e.n + ')'); // Pseudo/ = control-only presets
      }
    }
    return cur;
  }

  // ------------------------------------------------------------ comp rendering
  // Returns a pooled target with the comp rendered at time t (no motion blur here).
  // ts = sub-frame time (motion-blur sample), opts.tc = the frame's own time in this comp.
  // AE semantics: visibility follows the frame time; only layers with their motion-blur switch on
  // (in a comp with motion blur enabled) move with the sub-frame time, others stay at the frame time.
  renderComp(comp, ts, opts = {}) {
    const g = this.g;
    const tc = opts.tc ?? ts;
    this._t = tc;
    const out = g.target(comp.w, comp.h);
    g.clear(out);
    const cacheS = new Map(), cacheC = ts === tc ? cacheS : new Map();
    const camS = this.cameraOf(comp, ts, cacheS), camC = ts === tc ? camS : this.cameraOf(comp, tc, cacheC);
    const layers = [...comp.layers].sort((a, b) => b.i - a.i);
    const items = [];
    for (const L of layers) {
      if (opts.onlyBelow != null && L.i <= opts.onlyBelow) continue;
      if (!this.active(L, tc)) continue;
      if (L.type === 'CameraLayer' || L.type === 'LightLayer' || L.guide_layer) continue;
      if (L.null_layer) continue;
      const f = L.src_id != null ? this.footage.get(L.src_id) : null;
      if (f && (f.has_video === false || /\.(mp3|wav|aac|m4a|aif+)$/i.test(f.file || f.name))) continue;
      const mb = !!(comp.motion_blur && L.motion_blur);
      items.push({ L, t: mb ? ts : tc, cache: mb ? cacheS : cacheC, cam: mb ? camS : camC });
    }
    // depth sort runs of 3D layers (AE sorts 3D layers among themselves between 2D layers)
    let i = 0;
    const ordered = [];
    while (i < items.length) {
      if (!items[i].L.three_d_layer) { ordered.push(items[i++]); continue; }
      const run = [];
      while (i < items.length && items[i].L.three_d_layer) run.push(...(comp.fx2 && this.collapsedKids(comp, items[i], tc) || [items[i]])), i++;
      run.forEach((it, k) => {
        it.k = k;
        const w = it.kid ? { m: mm(it.kid.base, this.worldOf(it.kid.sub, it.L, it.t, it.cache).m) } : this.worldOf(comp, it.L, it.t, it.cache);
        const [sw, sh] = it.L.type === 'TextLayer' || it.L.type === 'ShapeLayer' || it.L.type === 'ThreeDModelLayer' ? [0, 0] : this.sourceSize(it.L);
        const c = xf(it.cam.view, xf(w.m, [sw / 2, sh / 2, 0, 1])), q = xf(it.cam.view, xf(w.m, [sw / 2, sh / 2, 1, 1]));
        it.z = c[2]; it.p = c.slice(0, 3);
        const n = [q[0] - c[0], q[1] - c[1], q[2] - c[2]], ln = Math.hypot(...n) || 1; it.n = n.map((v) => v / ln);
      });
      // Parallel layers (text floating on a tilted card): order by offset along the shared normal, not by centre depth;
      // coplanar ones keep layer order (AE). Other pairs: centre depth, far first.
      const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
      const cmp = (a, b) => {
        if (Math.abs(dot(a.n, b.n)) > 0.999) {
          const n = dot(a.n, a.p) > 0 ? a.n.map((v) => -v) : a.n;   // a's normal pointing at the camera (view origin)
          const s = dot(n, [b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]]);
          return Math.abs(s) < 2 ? 0 : -Math.sign(s);
        }
        return Math.abs(b.z - a.z) > 2 ? b.z - a.z : 0;
      };
      run.sort((a, b) => cmp(a, b) || a.k - b.k);
      ordered.push(...run);
    }
    // onlyBelow is for this comp's layer list only: passed into precomps it hid their layers (Posterize Time over a precomp)
    for (const it of ordered) if (it.kid) { this._t = it.t; this.drawLayer(it.kid.sub, it.L, it.t, out, it.cam, it.cache, { ...opts, onlyBelow: undefined, tcL: it.kid.tc }, it.kid.base, it.kid.op); this._t = tc; }
    else this.drawLayer(comp, it.L, it.t, out, it.cam, it.cache, { ...opts, onlyBelow: undefined, tcL: tc });
    return out;
  }

  // fx2 comps: a collapsed 3D precomp without effects, styles or masks shares the parent's 3D space, so AE depth-sorts its 3D
  // layers together with the parent's (joker s03: five overlapping copies of one wallpaper precomp). Null = draw it as one group.
  collapsedKids(comp, it, tc) {
    const L = it.L, sub = L.src_id != null && this.comps.get(L.src_id);
    if (!sub || !L.collapse_transformation || L.motion_blur || findM(L, 'ADBE Mask Parade')?.c?.length || findM(L, 'ADBE Effect Parade')?.c?.some((e) => !e.off) || this.layerStyles(L, it.t).length) return null;
    const t = this.localTime(L, it.t), cache = new Map(), w = this.worldOf(comp, L, it.t, it.cache);
    const kids = sub.layers.filter((K) => this.active(K, t) && K.type !== 'CameraLayer' && !K.null_layer && !K.guide_layer);
    if (kids.some((K) => !K.three_d_layer || K.adjustment_layer)) return null;
    return kids.sort((a, b) => b.i - a.i).map((K) => ({ L: K, t, cache, cam: it.cam, kid: { sub, base: w.m, op: w.op, tc: t } }));
  }

  drawLayer(comp, L, t, out, cam, cache, opts, parentM = null, parentOp = 1) {
    const g = this.g;
    const w = this.worldOf(comp, L, t, cache);
    const op = w.op * parentOp;
    if (op <= 0.001) return;
    const sub = L.src_id != null ? this.comps.get(L.src_id) : null;
    // collapsed 3D precomp: draw its layers into this comp with combined transforms and our camera
    if (sub && L.collapse_transformation && !findM(L, 'ADBE Mask Parade')?.c?.length) {
      // with effects, AE renders the collapsed layers through our camera first and applies the effects in comp space
      const hasFx = !!findM(L, 'ADBE Effect Parade')?.c?.some((e) => !e.off) || this.layerStyles(L, t).length > 0;
      const realOut = out;
      if (hasFx) { out = g.target(realOut.w, realOut.h); g.clear(out); }
      const lt = this.localTime(L, t), ltc = this.localTime(L, opts.tcL ?? t);
      const subCache = new Map();
      const base = parentM ? mm(parentM, w.m) : w.m;
      const kids = [...sub.layers].sort((a, b) => b.i - a.i).filter((K) => this.active(K, ltc) && K.type !== 'CameraLayer' && !K.null_layer && !K.guide_layer);
      // depth-sort children by projected depth
      const third = (K) => { const kw = this.worldOf(sub, K, lt, subCache); return xf(cam.view, xf(mm(base, kw.m), [0, 0, 0, 1]))[2]; };
      const sorted = kids.map((K) => [K, K.three_d_layer || L.three_d_layer ? third(K) : 0]);
      if (L.three_d_layer) sorted.sort((a, b) => b[1] - a[1] || b[0].i - a[0].i);
      const saveT = this._t;
      const subCacheC = new Map();
      for (const [K] of sorted) {
        const mbK = !!(K.motion_blur && L.motion_blur);
        this._t = mbK ? lt : ltc;
        this.drawLayer(sub, K, mbK ? lt : ltc, out, cam, mbK ? subCache : subCacheC, { ...opts, tcL: ltc }, base, op);
      }
      this._t = saveT;
      if (hasFx) {
        const fx0 = this.applyEffects(comp, L, t, out, [0, 0, comp.w, comp.h]);
        const fx = this.applyStyles(L, t, fx0, [0, 0, comp.w, comp.h], true);
        const quad = [[0, 0], [comp.w, 0], [0, comp.h], [comp.w, comp.h]].map(([x, y]) => this.clip2(comp.w, comp.h, [x, y, 0, 1]));
        g.run('layer', realOut, { uOpacity: 1, uMode: 10, uMatteMode: 0, uHasMask: 0 }, { uTex: fx, uDst: g.blank, uMatte: null, uMask: null }, quad, [g.gl.ONE, g.gl.ONE_MINUS_SRC_ALPHA]);
        if (fx !== fx0) g.release(fx);
        g.release(fx0);
      }
      return;
    }
    const m = parentM ? mm(parentM, w.m) : w.m;
    const is3D = w.is3D || !!parentM;
    if (L.adjustment_layer) { this.drawAdjustment(comp, L, t, out, op, cam, cache, opts, parentM, parentOp); return; }
    if (L.type === 'ThreeDModelLayer') { this.drawModel(comp, L, t, out, cam, m, op); return; }
    if (L.type === 'TextLayer' && is3D && this.pathTextMask(L)) { this.drawPathText3D(comp, L, t, out, cam, m, op); return; }
    // scale hint for rasterisation of vectors/text
    let scaleHint = 1;
    if (is3D) {
      const a = xf(cam.view, xf(m, [0, 0, 0, 1])), b = xf(cam.view, xf(m, [100, 0, 0, 1]));
      const pa = [a[0] / a[2], a[1] / a[2]], pb = [b[0] / b[2], b[1] / b[2]];
      scaleHint = (Math.hypot(pb[0] - pa[0], pb[1] - pa[1]) * cam.zoom) / 100;
    } else scaleHint = Math.hypot(m[0], m[1]);
    const ct = this.content(comp, L, t, { ...opts, scaleHint: Math.min(8, Math.max(0.25, scaleHint)) });
    if (!ct) return;
    let tg = ct.tg;
    const mask = this.maskTarget(L, t, ct);
    if (mask) {
      const o = g.target(tg.w, tg.h);
      g.run('mix', o, { uK: 1, uHasMask: 1 }, { uTex: tg, uDst: g.blank, uMask: mask });
      g.deleteTex(mask); g.release(tg); tg = o;
    }
    // per-depth depth of field: camera DOF on -> blur radius (comp px) from the layer's distance to the focus plane (study/v6.md)
    const dofR = is3D ? this.dofRadius(cam, m, t) : 0;
    const pad = Math.min(Math.max(0, (8192 - Math.max(tg.w, tg.h)) >> 1),   // never past a GL texture limit (zero-size FBO = black frame)
      Math.max(this.effectPad(comp, L, t, tg.w / (ct.rect[2] - ct.rect[0]), ct.rect), Math.ceil(dofR * 3 * (tg.w / (ct.rect[2] - ct.rect[0])))));
    const rect0 = ct.rect;
    if (pad > 0) {
      const sx = tg.w / (ct.rect[2] - ct.rect[0]);
      const big = g.target(tg.w + 2 * pad, tg.h + 2 * pad); g.clear(big);
      g.run('copy', big, {}, { uTex: tg }, [[-1 + (2 * pad) / big.w, -1 + (2 * pad) / big.h, 0, 1], [1 - (2 * pad) / big.w, -1 + (2 * pad) / big.h, 0, 1], [-1 + (2 * pad) / big.w, 1 - (2 * pad) / big.h, 0, 1], [1 - (2 * pad) / big.w, 1 - (2 * pad) / big.h, 0, 1]]);
      g.release(tg); tg = big;
      ct.rect = [ct.rect[0] - pad / sx, ct.rect[1] - pad / sx, ct.rect[2] + pad / sx, ct.rect[3] + pad / sx];
    }
    this._rect0 = rect0; tg = this.applyEffects(comp, L, t, tg, ct.rect); this._rect0 = null;
    if (dofR > 0.15) { const sxD = tg.w / (ct.rect[2] - ct.rect[0]), bl = g.blur(tg, dofR * sxD, dofR * sxD); g.release(tg); tg = bl; }
    tg = this.applyStyles(L, t, tg, ct.rect);
    // quad corners in layer space → clip
    const [x0, y0, x1, y1] = ct.rect;
    const corners = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]];
    let quad;
    if (is3D) {
      quad = corners.map(([x, y]) => this.clip3(cam, xf(m, [x, y, 0, 1])));
      if (comp.fx2 || L.near_clip ? quad.every((q) => q[3] <= 10) : quad.some((q) => q[3] <= 10)) { g.release(tg); return; } // behind / at the camera: AE near-clips (brands s01 'Products': 7.7 px culled in the reel, 119 px drawn). fx2 dumps: only when every corner is there, else the GPU clips the part behind (joker f0: card partly behind the camera)
    } else quad = corners.map(([x, y]) => this.clip2(out.w, out.h, xf(m, [x, y, 0, 1])));
    // track matte
    let matte = null, matteMode = 0;
    if (L.has_track_matte && L.matte_layer != null) {
      const ML = comp.layers.find((x) => x.i === L.matte_layer);
      if (ML) {
        matte = g.target(out.w, out.h); g.clear(matte);
        const saved = ML.is_track_matte; ML.is_track_matte = false;
        const savedEn = ML.enabled; ML.enabled = true;
        this.drawLayer(comp, ML, t, matte, cam, cache, opts, parentM, 1);
        ML.is_track_matte = saved; ML.enabled = savedEn;
        matteMode = { 5013: 1, 5014: 2, 5015: 3, 5016: 4 }[L.track_matte_type] || 1;
      }
    }
    const mode = BLEND[L.blending_mode] ?? 0;
    if (L.blending_mode === 5240 || L.blending_mode === 5242) {
      const gl = g.gl, tmp = g.target(out.w, out.h); g.clear(tmp);
      g.run('layer', tmp, { uOpacity: op, uMode: 10, uMatteMode: matteMode, uHasMask: 0 }, { uTex: tg, uDst: g.blank, uMatte: matte, uMask: null }, quad, [gl.ONE, gl.ONE_MINUS_SRC_ALPHA]);
      const dst = g.target(out.w, out.h); g.copy(out, dst);
      g.run('stencil', out, { uMode: L.blending_mode === 5240 ? 9 : 11 }, { uTex: tmp, uDst: dst });
      g.release(tmp); g.release(dst); g.release(tg); if (matte) g.release(matte);
      return;
    }
    if (mode === 0) {
      const gl = g.gl;
      g.run('layer', out, { uOpacity: op, uMode: 10, uMatteMode: matteMode, uHasMask: 0 }, { uTex: tg, uDst: g.blank, uMatte: matte, uMask: null }, quad, [gl.ONE, gl.ONE_MINUS_SRC_ALPHA]);
    } else {
      const dst = g.target(out.w, out.h);
      g.copy(out, dst);
      g.run('layer', out, { uOpacity: op, uMode: mode, uMatteMode: matteMode, uHasMask: 0 }, { uTex: tg, uDst: dst, uMatte: matte, uMask: null }, quad);
      g.release(dst);
    }
    g.release(tg); if (matte) g.release(matte);
  }

  // DOF blur sigma in LAYER px for a 3D layer at world matrix m (screen sigma = DOF_K*aperture*|d-focus|/d*blurLevel; 0 when DOF is off)
  dofRadius(cam, m, t) {
    const co = cam.dof; if (!co) return 0;
    const on = findM(co, 'ADBE Camera Depth of Field'); if (!on || !evalProp(on, t)) return 0;
    const pv = (mn, d) => { const p = findM(co, mn); return p ? evalProp(p, t) : d; };
    const focus = pv('ADBE Camera Focus Distance', cam.zoom), ap = pv('ADBE Camera Aperture', 185), lvl = pv('ADBE Camera Blur Level', 100) / 100;
    const d = xf(cam.view, xf(m, [0, 0, 0, 1]))[2];
    if (d <= 1) return 0;
    // AE's circle of confusion is in SCREEN px; the blur runs on the layer texture before projection, so divide by the
    // layer's on-screen magnification (zoom / d * world scale), else near layers blur far too much and far ones too little
    const sc = Math.hypot(...xf(m, [1, 0, 0, 0]).slice(0, 3)) || 1;
    // capped: a layer brushing past the camera (d -> 0) would ask for a blur buffer larger than any GL texture and black the frame
    // AE's blur grows far less than linearly with Aperture: brands s03 (ap 21) fits as-is, s08 (ap 161) needs ~1/4; capping the
    // effective aperture at 40 fits both (2026-12-11, two scenes; re-fit when a third DOF reel is checked)
    return Math.min(DOF_MAX, DOF_K * Math.min(ap, 40) * Math.abs(d - focus) / d * lvl * (cam.zoom / Math.max(1, focus))) * d / (cam.zoom * sc);
  }

  // the mask used by "Path Options > Path" (1-based mask index), or null
  pathTextMask(L) {
    const po = findM(findM(L, 'ADBE Text Properties'), 'ADBE Text Path Options');
    const idx = po ? evalProp(findM(po, 'ADBE Text Path'), 0) : 0;
    if (!idx) return null;
    const masks = (findM(L, 'ADBE Mask Parade')?.c || []).filter((x) => x.m === 'ADBE Mask Atom');
    return masks[idx - 1] || null;
  }

  // Text on a mask path with per-character 3D: each glyph is its own quad, placed at its arc length along the path,
  // turned to the path tangent, then rotated by the animators' X/Y/Z character rotations (anchor = baseline centre).
  drawPathText3D(comp, L, t, out, cam, m, op) {
    const g = this.g, gl = g.gl;
    const anim = textAnimation(L, t, this.ctxFor(comp, L));
    const sh = evalProp(findM(this.pathTextMask(L), 'ADBE Mask Shape'), t);
    if (!sh?._shape) return;
    const po = findM(findM(L, 'ADBE Text Properties'), 'ADBE Text Path Options');
    const pv = (mn, d) => { const p = findM(po, mn); return p ? evalProp(p, t) : d; };
    const first = pv('ADBE Text First Margin', 0), rev = pv('ADBE Text Reverse Path', 0), perp = pv('ADBE Text Perpendicular To Path', 1);
    // sample the bezier path
    const n = sh.vtx.length, segs = sh.closed ? n : n - 1, P = [];
    for (let i = 0; i < segs; i++) {
      const a = sh.vtx[i], b = sh.vtx[(i + 1) % n], c1 = [a[0] + sh.out[i][0], a[1] + sh.out[i][1]], c2 = [b[0] + sh.in[(i + 1) % n][0], b[1] + sh.in[(i + 1) % n][1]];
      for (let k = 0; k < 64; k++) {
        const u = k / 64, v = 1 - u;
        P.push([v * v * v * a[0] + 3 * v * v * u * c1[0] + 3 * v * u * u * c2[0] + u * u * u * b[0], v * v * v * a[1] + 3 * v * v * u * c1[1] + 3 * v * u * u * c2[1] + u * u * u * b[1]]);
      }
    }
    P.push(sh.closed ? P[0] : sh.vtx[n - 1]);
    if (rev) P.reverse();
    const cum = [0];
    for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const total = cum[cum.length - 1];
    const at = (sArc) => {
      let s0 = sh.closed ? ((sArc % total) + total) % total : Math.min(total, Math.max(0, sArc));
      let lo = 0, hi = cum.length - 1;
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (cum[mid] <= s0) lo = mid; else hi = mid; }
      const f = (s0 - cum[lo]) / Math.max(1e-6, cum[hi] - cum[lo]);
      const p = [P[lo][0] + (P[hi][0] - P[lo][0]) * f, P[lo][1] + (P[hi][1] - P[lo][1]) * f];
      return { p, ang: (Math.atan2(P[hi][1] - P[lo][1], P[hi][0] - P[lo][0]) * 180) / Math.PI };
    };
    // horizontal layout (AE's cached advances + tracking)
    const ln = anim.lines?.[0], text = anim.text;
    const glyphs = [];
    let x = 0;
    for (let i = 0; i < text.length; i++) {
      const w = ln ? (ln.adv[i] ?? 0) - (i ? ln.adv[i - 1] : 0) : glyphAdvance(text[i], anim.font, anim.size);
      const c = anim.chars[i];
      if (c && c.op > 0.002 && !/\s/.test(text[i])) glyphs.push({ i, ch: text[i], cx: x + w / 2, c });
      x += w + (anim.tracking / 1000) * anim.size;
    }
    // no cached AE advances: honour the paragraph justification about the path start (AE: centre/right on margin 0)
    const just = L.text?.justification;
    if (!ln && (just === 7415 || just === 7414)) { const sh0 = just === 7415 ? (total - x) / 2 : total - x; for (const gg of glyphs) gg.cx += sh0; }
    const ss = Math.max(1, Math.min(4, this.ss * 2));
    const items = [];
    for (const gph of glyphs) {
      const { p, ang } = at(first + gph.cx + gph.c.dx);
      let M = mm(m, T(p[0], p[1], gph.c.dz || 0));
      if (perp) M = mm(M, RZ(ang));
      M = mm(M, mm(RX(gph.c.rx || 0), mm(RY(gph.c.ry || 0), RZ(gph.c.rot || 0))));
      M = mm(M, T(0, gph.c.dy, 0));
      const z = xf(cam.view, xf(M, [0, 0, 0, 1]))[2];
      // depth split (ours): draw only the glyphs behind / in front of a world point, so a separate copy of the layer
      // can sit on the other side of a 3D model in the stack (the text then wraps round the model)
      if (L.depth_split) { const rz = xf(cam.view, [...L.depth_split.pt, 1])[2]; if ((L.depth_split.keep === 'far') !== (z > rz)) continue; }
      items.push({ gph, M, z });
    }
    items.sort((a, b) => b.z - a.z);
    for (const { gph, M } of items) {
      const col = gph.c.fill && gph.c.fillAmt ? anim.fill.map((v, k) => v + (gph.c.fill[k] - v) * gph.c.fillAmt) : anim.fill;
      const sp = glyphSprite(gph.ch, anim.font, anim.size, col, ss);
      const quad = [[-sp.ax, -sp.ay], [sp.w - sp.ax, -sp.ay], [-sp.ax, sp.h - sp.ay], [sp.w - sp.ax, sp.h - sp.ay]].map(([qx, qy]) => this.clip3(cam, xf(M, [qx, qy, 0, 1])));
      if (quad.some((q) => q[3] <= 1)) continue;
      const tex = g.texFromImage(sp.canvas), tg = g.target(sp.canvas.width, sp.canvas.height);
      g.copy(tex, tg); g.deleteTex(tex);
      g.run('layer', out, { uOpacity: op * Math.min(1, gph.c.op), uMode: 10, uMatteMode: 0, uHasMask: 0 }, { uTex: tg, uDst: g.blank, uMatte: null, uMask: null }, quad, [gl.ONE, gl.ONE_MINUS_SRC_ALPHA]);
      g.release(tg);
    }
  }

  // An enabled Environment Light lights 3D models with its source image: the comp's (usually disabled) .hdr layer.
  envLight(comp) {
    if (comp._env !== undefined) return comp._env;
    const light = comp.layers.find((x) => x.type === 'LightLayer' && x.enabled !== false && /environment/i.test(x.name));
    const src = light && comp.layers.find((x) => /\.(hdr|exr)$/i.test(this.footage.get(x.src_id)?.file || ''));
    if (!src) return (comp._env = null);
    const lo = light.props?.find((p) => p.m === 'ADBE Light Options Group')?.c || [], tr = light.props?.find((p) => p.m === 'ADBE Transform Group')?.c || [];
    const v = (arr, m, d) => arr.find((p) => p.m === m)?.v ?? d, rad = Math.PI / 180;
    return (comp._env = { url: this.assetUrl(this.footage.get(src.src_id)), intensity: v(lo, 'ADBE Light Intensity', 100) / 100,
      rot: [-v(tr, 'ADBE Rotate X', 0) * rad, -v(tr, 'ADBE Rotate Y', 0) * rad, 0] });
  }

  drawModel(comp, L, t, out, cam, m, op) {
    const g = this.g;
    const f = this.footage.get(L.src_id);
    if (!f || !this.models) return;
    if (this.models.w !== comp.w || this.models.h !== comp.h) { this.models.canvas.width = comp.w; this.models.canvas.height = comp.h; this.models.r.setSize(comp.w, comp.h, false); this.models.w = comp.w; this.models.h = comp.h; }
    // the model renderer always looks from AE's default camera; re-express the layer in the active camera's frame
    // (default camera = T(W/2, H/2, -zoom)) so models follow camera moves like every other 3D layer
    const mc = mm(T(comp.w / 2, comp.h / 2, -cam.zoom), mm(cam.view, m));
    const e = this.envLight(comp), eTex = e && this.models.envs.get(e.url);
    const cv = this.models.render(this.assetUrl(f), mc, cam.zoom, comp.w, comp.h, L.model_env ?? this.modelOpts?.[`comp:${comp.name}`]?.env ?? (eTex ? ENV_K * e.intensity : 2.2), t - (L.start_time || 0), this.modelOpts?.[`comp:${comp.name}`]?.scale ?? 1, eTex, eTex ? e.rot : null);  // model_env: per-layer light level
    if (!cv) return;
    const tex = g.texFromImage(cv);
    let tg = g.target(comp.w, comp.h); g.copy(tex, tg); g.deleteTex(tex);
    tg = this.applyEffects(comp, L, t, tg, [0, 0, comp.w, comp.h]);
    const quad = [[0, 0], [comp.w, 0], [0, comp.h], [comp.w, comp.h]].map(([x, y]) => this.clip2(out.w, out.h, [x, y, 0, 1]));
    const gl = g.gl;
    g.run('layer', out, { uOpacity: op, uMode: 10, uMatteMode: 0, uHasMask: 0 }, { uTex: tg, uDst: g.blank, uMatte: null, uMask: null }, quad, [gl.ONE, gl.ONE_MINUS_SRC_ALPHA]);
    g.release(tg);
  }

  drawAdjustment(comp, L, t, out, op, cam, cache, opts, parentM, parentOp) {
    const g = this.g;
    const below = g.target(out.w, out.h); g.copy(out, below);
    this._adj = { comp, L };
    const fx = this.applyEffects(comp, L, t, below, [0, 0, comp.w, comp.h], true);
    this._adj = null;
    // shape/text adjustment layers apply their effects only inside their own drawn alpha (AE): draw the layer without
    // its effects (masks, transform and opacity included) and mix through that
    let shapeA = null;
    if (L.type === 'ShapeLayer' || L.type === 'TextLayer') {
      const Lc = { ...L, adjustment_layer: false, props: (L.props || []).filter((p) => p.m !== 'ADBE Effect Parade') };
      shapeA = g.target(out.w, out.h); g.clear(shapeA);
      this.drawLayer(comp, Lc, t, shapeA, cam, cache, opts, parentM, parentOp);
    }
    const mp = findM(L, 'ADBE Mask Parade');
    let mask = null;
    if (!shapeA && mp?.c?.length) mask = this.maskTarget(L, t, { tg: { w: out.w, h: out.h }, rect: [0, 0, comp.w, comp.h] });
    const dst = g.target(out.w, out.h); g.copy(out, dst);
    g.run('mix', out, { uK: shapeA ? 1 : op, uHasMask: mask || shapeA ? 1 : 0 }, { uTex: fx, uDst: dst, uMask: shapeA || mask });
    if (shapeA) g.release(shapeA);
    if (mask) g.deleteTex(mask);
    if (fx !== below) g.release(fx);
    g.release(below); g.release(dst);
  }

  // Does an active layer with its motion-blur switch on (nested comps included) move more than `px` comp px while the shutter is open?
  blurMoves(comp, t, a, b, px = 8) {
    return comp.layers.some((L) => {
      if (!this.active(L, t)) return false;
      if (comp.motion_blur && L.motion_blur) {
        const [w, h] = L.src_id != null ? this.sourceSize(L) : [comp.w, comp.h];
        const at = (ts) => { const cache = new Map(), cam = this.cameraOf(comp, ts, cache), wo = this.worldOf(comp, L, ts, cache);
          return [[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => { const p = xf(wo.m, [x, y, 0, 1]); if (!wo.is3D) return p; const c = this.clip3(cam, p); return [(c[0] / c[3]) * comp.w / 2, (c[1] / c[3]) * comp.h / 2]; }); };
        const p = at(t + a), q = at(t + b);
        if (p.some((v, i) => Math.hypot(v[0] - q[i][0], v[1] - q[i][1]) > px)) return true;
      }
      const sub = this.comps.get(L.src_id);
      return !!sub && this.blurMoves(sub, this.localTime(L, t), a, b, px);
    });
  }

  // Render a frame of comp at time t with comp motion blur (shutter angle/phase) into the canvas.
  async frame(comp, t) {
    const g = this.g;
    const T = 1 / comp.fps;
    const mb = comp.motion_blur;
    const ang = (comp.shutter_angle ?? 180) / 360, ph = (comp.shutter_phase ?? -90) / 360;
    // one-sample renders (540p, proxies) of fx2 comps: 8 samples on just the frames where a motion-blurred layer visibly moves
    const moves = (px) => this.blurMoves(comp, t, T * ph, T * (ph + ang), px);
    let n = !mb ? 1 : this.mbSamples === 1 && comp.fx2 && moves(8) ? 8 : this.mbSamples;
    if (this.mbSamples === 1 && n === 8 && comp.mb_fit && !moves(36)) n = moves(18) ? 5 : 3;   // opt-in (comp.mb_fit): small moves need fewer samples
    const acc = g.target(comp.w, comp.h); g.clear(acc);
    await this.prepare(comp, t);
    for (let i = 0; i < n; i++) {
      const ts = mb ? t + T * ph + T * ang * ((i + 0.5) / n) : t;
      await this.prepare(comp, ts);
      const f = this.renderComp(comp, ts, { tc: t });
      const dst = g.target(comp.w, comp.h); g.copy(acc, dst);
      g.run('add', acc, { uK: 1 / n }, { uTex: f, uDst: dst });
      g.release(dst); g.release(f);
    }
    return acc;
  }
}

// arc length of a bezier shape (sampled), used to place trim-path dashes
function bezLen(sh) {
  const n = sh.vtx.length, segs = sh.closed ? n : n - 1;
  let L = 0;
  for (let i = 0; i < segs; i++) {
    const a = sh.vtx[i], b = sh.vtx[(i + 1) % n], c1 = [a[0] + sh.out[i][0], a[1] + sh.out[i][1]], c2 = [b[0] + sh.in[(i + 1) % n][0], b[1] + sh.in[(i + 1) % n][1]];
    let px = a[0], py = a[1];
    for (let k = 1; k <= 32; k++) {
      const u = k / 32, v = 1 - u;
      const x = v * v * v * a[0] + 3 * v * v * u * c1[0] + 3 * v * u * u * c2[0] + u * u * u * b[0], y = v * v * v * a[1] + 3 * v * v * u * c1[1] + 3 * v * u * u * c2[1] + u * u * u * b[1];
      L += Math.hypot(x - px, y - py); px = x; py = y;
    }
  }
  return L;
}

// AE gradient stops {colors:[[pos, mid, r, g, b]...], alphas:[[pos, mid, a]...]} -> [[pos, css]] (midpoints taken as 0.5)
// Merge Paths fill on a 2D canvas whose transform and fillStyle are set: union modes fill every part; intersect clips the
// first part by the others; subtract/exclude go through a scratch canvas so other shapes already drawn are untouched
// A part can itself be a merge result (a second Merge Paths in the same group): fill recurses, clip uses its outline union.
const fillPart = (c, q, W, H) => (q.parts ? fillMerged(c, q, W, H) : c.fill(q));
function mergedLeaves(q) { return q.parts ? q.parts.flatMap(mergedLeaves) : [q]; }
function unionPath(q) { if (!q.parts) return q; const u = new Path2D(); for (const l of mergedLeaves(q)) u.addPath(l); return u; }
function fillMerged(c, m, W, H) {
  const [first, ...rest] = m.parts;
  if (m.merge === 4) { c.save(); for (const q of rest) c.clip(unionPath(q)); fillPart(c, first, W, H); c.restore(); return; }
  if (m.merge !== 3 && m.merge !== 5) { for (const q of m.parts) fillPart(c, q, W, H); return; }
  const t = new OffscreenCanvas(W, H).getContext('2d');
  t.setTransform(c.getTransform()); t.fillStyle = c.fillStyle; fillPart(t, first, W, H);
  t.globalCompositeOperation = m.merge === 3 ? 'destination-out' : 'xor';
  for (const q of rest) fillPart(t, q, W, H);
  c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(t.canvas, 0, 0); c.restore();
}
function gradStops(g) {
  if (!g || !g.colors || !g.colors.length) return [[0, 'rgba(255,255,255,1)'], [1, 'rgba(0,0,0,1)']];
  const cs = [...g.colors].sort((x, y) => x[0] - y[0]), as = g.alphas && g.alphas.length ? [...g.alphas].sort((x, y) => x[0] - y[0]) : [[0, 0.5, 1]];
  const at = (arr, pos, n) => {
    if (pos <= arr[0][0]) return arr[0].slice(2, 2 + n);
    for (let i = 1; i < arr.length; i++) if (pos <= arr[i][0]) {
      const f = (pos - arr[i - 1][0]) / ((arr[i][0] - arr[i - 1][0]) || 1);
      return arr[i].slice(2, 2 + n).map((v, k) => arr[i - 1][2 + k] + (v - arr[i - 1][2 + k]) * f);
    }
    return arr[arr.length - 1].slice(2, 2 + n);
  };
  const ps = [...new Set([...cs.map((x) => x[0]), ...as.map((x) => x[0])])].map((v) => Math.min(1, Math.max(0, v))).sort((x, y) => x - y);
  return ps.map((p) => { const [r, gg, b] = at(cs, p, 3), [a] = at(as, p, 1); return [p, `rgba(${Math.round(r * 255)},${Math.round(gg * 255)},${Math.round(b * 255)},${a})`]; });
}
function bezPath(sh) {
  const p = new Path2D(), v = sh.vtx, ti = sh.in, to = sh.out, n = v.length;
  if (!n) return p;
  p.moveTo(v[0][0], v[0][1]);
  const seg = (a, b) => p.bezierCurveTo(v[a][0] + to[a][0], v[a][1] + to[a][1], v[b][0] + ti[b][0], v[b][1] + ti[b][1], v[b][0], v[b][1]);
  for (let i = 0; i < n - 1; i++) seg(i, i + 1);
  if (sh.closed) { seg(n - 1, 0); p.closePath(); }
  return p;
}

// AE Curves: monotone cubic through control points (0..255) per channel.
function curvesLut(ch) {
  const mk = (pts) => {
    const out = new Uint8Array(256);
    if (!pts || pts.length < 2) { for (let i = 0; i < 256; i++) out[i] = i; return out; }
    const P = [...pts].sort((a, b) => a[0] - b[0]);
    for (let i = 0; i < 256; i++) {
      let k = 0;
      while (k < P.length - 2 && i > P[k + 1][0]) k++;
      const [x0, y0] = P[k], [x1, y1] = P[k + 1];
      const f = Math.min(1, Math.max(0, (i - x0) / (x1 - x0 || 1)));
      const s = f * f * (3 - 2 * f) * 0.35 + f * 0.65;
      out[i] = Math.max(0, Math.min(255, Math.round(y0 + (y1 - y0) * s)));
    }
    return out;
  };
  const rgb = mk(ch.rgb);
  const app = (c) => { const m = mk(ch[c]); return Uint8Array.from(rgb, (v) => m[v]); };
  return [app('red'), app('green'), app('blue')];
}
