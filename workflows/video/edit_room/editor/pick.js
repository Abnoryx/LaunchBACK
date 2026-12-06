// Layer hit-testing and on-canvas transform for the editor, in comp pixels with y down (the canvas as viewer.js shows it).
// Geometry mirrors engine/engine.js: renderComp's layer selection and 3D depth sort, drawLayer's 2D (world matrix) and
// 3D (camera) projection. The engine instance is passed in, so this file does not depend on where the engine is published.
// Not pickable: cameras, lights, guides, nulls, audio-only and adjustment layers. 3D model layers are left out too (the
// engine draws them as a full-comp image, which would swallow every tap). A collapsed precomp counts as its comp rect.

const TG = 'ADBE Transform Group';
const findM = (node, m) => (node?.c || node?.props || []).find((c) => c.m === m);
const xf = (m, p) => [0, 1, 2, 3].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r] * (p[3] ?? 1));
const I4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

// A x = v for the linear (upper 3x3) part of a column-major 4x4
function solve3(m, v) {
  const [a, b, c, d, e, f, g, h, i] = [m[0], m[4], m[8], m[1], m[5], m[9], m[2], m[6], m[10]];
  const A = e * i - f * h, B = f * g - d * i, C = d * h - e * g, det = a * A + b * B + c * C;
  const inv = [A, c * h - b * i, b * f - c * e, B, a * i - c * g, c * d - a * f, C, b * g - a * h, a * e - b * d];
  return [0, 1, 2].map((r) => (inv[r * 3] * v[0] + inv[r * 3 + 1] * v[1] + inv[r * 3 + 2] * v[2]) / det);
}
// same for the upper 2x2 (a 2D layer's position moves its drawn quad through the parent's x/y block only)
function solve2(m, v) {
  const det = m[0] * m[5] - m[4] * m[1];
  return [(m[5] * v[0] - m[4] * v[1]) / det, (m[0] * v[1] - m[1] * v[0]) / det, 0];
}

// renderComp's draw order (bottom first): its layer filter, then runs of 3D layers depth-sorted the same way.
// Mirrors engine/engine.js renderComp (~lines 1070-1107: layer filter, 3D run z/normal and cmp); keep in step with it.
function drawOrder(engine, comp, t, cache, cam) {
  const items = [];
  for (const L of [...comp.layers].sort((a, b) => b.i - a.i)) {
    if (!engine.active(L, t)) continue;
    if (L.type === 'CameraLayer' || L.type === 'LightLayer' || L.guide_layer || L.null_layer) continue;
    const f = L.src_id != null ? engine.footage.get(L.src_id) : null;
    if (f && (f.has_video === false || /\.(mp3|wav|aac|m4a|aif+)$/i.test(f.file || f.name))) continue;
    items.push({ L });
  }
  const dot = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const cmp = (a, b) => {
    if (Math.abs(dot(a.n, b.n)) > 0.999) {
      const n = dot(a.n, a.p) > 0 ? a.n.map((v) => -v) : a.n;
      const s = dot(n, [b.p[0] - a.p[0], b.p[1] - a.p[1], b.p[2] - a.p[2]]);
      return Math.abs(s) < 2 ? 0 : -Math.sign(s);
    }
    return Math.abs(b.z - a.z) > 2 ? b.z - a.z : 0;
  };
  const ordered = [];
  let i = 0;
  while (i < items.length) {
    if (!items[i].L.three_d_layer) { ordered.push(items[i++]); continue; }
    const run = [];
    while (i < items.length && items[i].L.three_d_layer) run.push(items[i++]);
    run.forEach((it) => {
      const w = engine.worldOf(comp, it.L, t, cache);
      const [sw, sh] = it.L.type === 'TextLayer' || it.L.type === 'ShapeLayer' || it.L.type === 'ThreeDModelLayer' ? [0, 0] : engine.sourceSize(it.L);
      const c = xf(cam.view, xf(w.m, [sw / 2, sh / 2, 0, 1])), q = xf(cam.view, xf(w.m, [sw / 2, sh / 2, 1, 1]));
      it.z = c[2]; it.p = c.slice(0, 3);
      const n = [q[0] - c[0], q[1] - c[1], q[2] - c[2]], ln = Math.hypot(...n) || 1; it.n = n.map((v) => v / ln);
    });
    run.sort((a, b) => cmp(a, b) || b.L.i - a.L.i);
    ordered.push(...run);
  }
  return ordered.map((it) => it.L);
}

// layer-space rect drawn by drawLayer: text/shape bounds from the engine's own content() (needs engine.init), else the source
function rectOf(engine, comp, L, t) {
  if (L.type === 'TextLayer' || L.type === 'ShapeLayer') {
    const saveT = engine._t; engine._t = t;
    try {
      const ct = engine.content(comp, L, t, { scaleHint: 1 });
      if (!ct) return null;
      engine.g.release(ct.tg);
      return ct.rect;
    } finally { engine._t = saveT; }
  }
  const [w, h] = engine.sourceSize(L);
  return w && h ? [0, 0, w, h] : null;
}

// [{i, quad: [[x, y] x 4]}] for the active pickable layers of comp at t, topmost first
export function layerQuads(engine, comp, t) {
  const cache = new Map(), cam = engine.cameraOf(comp, t, cache), out = [];
  for (const L of drawOrder(engine, comp, t, cache, cam).reverse()) {
    if (L.adjustment_layer || L.type === 'ThreeDModelLayer') continue;
    const r = rectOf(engine, comp, L, t);
    if (!r) continue;
    const w = engine.worldOf(comp, L, t, cache);
    if (w.op <= 0.001) continue;   // drawLayer skips fully faded layers
    const corners = [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
    if (w.is3D) {
      const cs = corners.map(([x, y]) => xf(cam.view, xf(w.m, [x, y, 0, 1])));
      if (cs.some((c) => c[2] <= 1)) continue;   // behind the camera: drawLayer skips it
      out.push({ i: L.i, quad: cs.map((c) => [cam.W / 2 + (cam.zoom * c[0]) / c[2], cam.H / 2 + (cam.zoom * c[1]) / c[2]]) });
    } else out.push({ i: L.i, quad: corners.map(([x, y]) => xf(w.m, [x, y, 0, 1]).slice(0, 2)) });
  }
  return out;
}

function inQuad(q, x, y) {
  let s = 0;
  for (let k = 0; k < 4; k++) {
    const a = q[k], b = q[(k + 1) % 4];
    const c = Math.sign((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]));
    if (c && s && c !== s) return false;
    if (c) s = c;
  }
  return true;
}

// the topmost layer under (x, y), or null
export function pick(quads, x, y) {
  for (const { i, quad } of quads) if (inQuad(quad, x, y)) return i;
  return null;
}

// A prop's keyframed value at t without its expression (the value an edit changes). The match name m is kept: keyValue
// uses it for spatial (Position) paths and Orientation slerp. Uses the engine's interpolation,
// reached through its expression context (effectValue evaluates a prop at engine._t) so this file imports no engine code.
export function valueAt(engine, comp, L, p, t) {
  if (!p.k) return p.v;
  const saveT = engine._t; engine._t = t;
  try { return engine.ctxFor(comp, { ...L, props: [{ m: 'ADBE Effect Parade', c: [{ n: 'v', c: [{ m: p.m, k: p.k, v: p.v }] }] }] }).effectValue('v'); }
  finally { engine._t = saveT; }
}

// gesture {kind, dx, dy, scale, rot} in comp pixels -> setAt ops at t. The screen delta goes through the camera (3D) and
// the inverse of the parent's world matrix, so the layer moves under the finger. Pinch: Scale x/y times scale, Z
// Rotation plus rot degrees (a mirrored parent would turn it the other way). Transform props the layer lacks are skipped.
export function dragToOps(engine, comp, L, t, g) {
  const tg = findM(L, TG);
  if (!tg) return [];
  const at = (p, v) => ({ op: 'setAt', path: { comp: comp.id, layer: L.i, prop: [TG, p.m] }, t, v });
  const ops = [];
  if (g.dx || g.dy) {
    const cache = new Map(), is3D = !!L.three_d_layer;
    const P = L.parent != null ? comp.layers.find((x) => x.i === L.parent) : null;
    const pm = P ? engine.worldOf(comp, P, t, cache).m : I4;
    const sep = ['ADBE Position_0', 'ADBE Position_1', 'ADBE Position_2'].map((m) => findM(tg, m));
    const useSep = sep.some((p) => p && p.k);   // as transformOf: separated dimensions win when any is keyed
    const comb = findM(tg, 'ADBE Position');
    const P0 = comb ? valueAt(engine, comp, L, comb, t) : [comp.w / 2, comp.h / 2, 0];
    const pos = useSep ? sep.map((p, k) => (p ? valueAt(engine, comp, L, p, t) : P0[k] || 0)) : P0;
    let d;
    if (is3D) {
      const cam = engine.cameraOf(comp, t, cache);
      const k = xf(cam.view, xf(pm, [pos[0], pos[1], pos[2] || 0, 1]))[2] / cam.zoom;   // px -> camera units at the layer's depth
      d = solve3(pm, solve3(cam.view, [g.dx * k, g.dy * k, 0]));
    } else d = solve2(pm, [g.dx, g.dy]);
    if (useSep) sep.forEach((p, k) => { if (p && (k < 2 || is3D)) ops.push(at(p, pos[k] + d[k])); });
    else if (comb) ops.push(at(comb, P0.map((v, k) => v + (d[k] || 0))));
  }
  const sc = findM(tg, 'ADBE Scale');
  if (sc && g.scale !== 1) ops.push(at(sc, valueAt(engine, comp, L, sc, t).map((v, k) => (k < 2 ? v * g.scale : v))));
  const rz = findM(tg, 'ADBE Rotate Z');
  if (rz && g.rot) ops.push(at(rz, valueAt(engine, comp, L, rz, t) + g.rot));
  return ops;
}
