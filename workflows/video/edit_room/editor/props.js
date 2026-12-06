// Properties panel: layer fields (name, enabled, blend) above a collapsible tree of the layer's props. Plain DOM; every
// edit goes out as an op through onOp (the caller feeds History.do, which merges a scrub's setAt ops into one undo).
// The panel never mutates the project. Displayed values are read at render and then tracked locally while editing.
//   renderProps(container, project, path{comp, layer}, t, onOp, opts?)
//   opts.valueAt(prop, t) -> the prop's value at t (the caller has the engine; see pick.js valueAt). Without it a keyed
//   prop shows the key at t, else the nearest key's value (no interpolation).
import { resolve } from './ops.js';

// builder/ae.py BLEND
export const BLEND = { normal: 5212, multiply: 5216, screen: 5222, overlay: 5226, soft_light: 5227, add: 5220, difference: 5233, exclusion: 5235, stencil_alpha: 5240 };
// font families named in engine/engine.js init()
export const FONTS = ['Inter Variable', 'Inter Tight Variable', 'Anton', 'Tinos', 'Patrick Hand', 'League Gothic', 'Archivo Narrow', 'Bodoni Moda', 'Arimo', 'Coolvetica Compressed', 'Coolvetica Condensed', 'Coolvetica Crammed', 'Coolvetica', 'Helvetica Real', 'Kokila Real', 'GFS Didot', 'Montserrat', 'Barlow Condensed', 'Space Grotesk', 'Bitcount Prop Single'];

const KEY_TOL = 1e-3;

// Scrub: v + dx per px; the x10 modifier (Shift or a second finger; the `fine` flag) gives v + 10*dx. Vectors move per component.
export function scrubValue(v, dxPx, fine) {
  const d = fine ? dxPx * 10 : dxPx;
  return Array.isArray(v) ? v.map((c) => c + d) : v + d;
}
export const hasKeyAt = (prop, t) => !!(prop.k && prop.k.some((k) => Math.abs(k.t - t) < KEY_TOL));
// Incremental scrub: the value moves by the pointer's step since the last event, x10 while the modifier is on, so
// toggling the modifier mid-drag never jumps the value.
export const scrubStep = (cur, stepPx, fine) => scrubValue(cur, stepPx, fine);
export const isColorProp = (p) => {
  const c = p.v ?? p.k?.[0]?.v;
  return /Color/.test(p.m || '') && Array.isArray(c) && [3, 4].includes(c.length) && c.every((x) => typeof x === 'number' && x >= 0 && x <= 1);
};
export const isTextDoc = (v) => !!v && typeof v === 'object' && !Array.isArray(v) && typeof v.text === 'string';
export const rgbToHex = (c) => '#' + [0, 1, 2].map((i) => Math.round(Math.min(1, Math.max(0, c[i])) * 255).toString(16).padStart(2, '0')).join('');
export const hexToRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

function staticValue(p, t) {
  if (!p.k) return p.v;
  let best = p.k[0];
  for (const k of p.k) if (Math.abs(k.t - t) < Math.abs(best.t - t)) best = k;
  return best.v;
}
const round = (n) => Math.round(n * 1000) / 1000;

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

// A scrubby number: label drags (1 unit/px, x10 with Shift or two fingers), tapping the label focuses the numeric input.
function numberField(label, value, onChange) {
  const wrap = el('div', 'pp-num');
  const lab = el('span', 'pp-lab', label);
  const inp = el('input', 'pp-in');
  inp.type = 'text'; inp.inputMode = 'decimal'; inp.value = String(round(value));
  let cur = value;
  const set = (v) => { cur = v; inp.value = String(round(v)); onChange(v); };
  const fingers = new Set();
  let drag = null;
  lab.addEventListener('pointerdown', (e) => {
    fingers.add(e.pointerId);
    lab.setPointerCapture(e.pointerId);
    if (!drag) drag = { id: e.pointerId, x0: e.clientX, last: e.clientX, moved: false };
    e.preventDefault();
  });
  lab.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0;
    if (Math.abs(dx) > 3) drag.moved = true;
    if (drag.moved) { set(scrubStep(cur, e.clientX - drag.last, e.shiftKey || fingers.size > 1)); drag.last = e.clientX; }
  });
  const end = (e) => {
    fingers.delete(e.pointerId);
    if (drag && e.pointerId === drag.id) { const tap = !drag.moved && e.type === 'pointerup'; drag = null; if (tap) { inp.focus(); inp.select(); } }
  };
  lab.addEventListener('pointerup', end);
  lab.addEventListener('pointercancel', end);
  inp.addEventListener('change', () => { const n = parseFloat(inp.value); if (Number.isFinite(n)) set(n); else inp.value = String(round(cur)); });
  wrap.append(lab, inp);
  return wrap;
}

function leaf(prop, path, t, onOp, valueAt) {
  const row = el('div', 'pp-row');
  const head = el('div', 'pp-head');
  const key = el('span', 'pp-key', '◆');
  key.hidden = !hasKeyAt(prop, t);
  head.append(key, el('span', 'pp-name', prop.n || prop.m));
  row.append(head);
  const v0 = valueAt ? valueAt(prop, t) : staticValue(prop, t);
  const send = (v) => onOp({ op: 'setAt', path, t, v });
  const body = el('div', 'pp-body');
  if (isTextDoc(v0)) {
    let doc = v0;
    const upd = (patch) => { doc = { ...doc, ...patch }; send(doc); };
    const ta = el('textarea', 'pp-text'); ta.value = doc.text;
    ta.addEventListener('input', () => upd({ text: ta.value }));
    const sel = el('select', 'pp-in');
    for (const f of FONTS.includes(doc.font) ? FONTS : [doc.font, ...FONTS]) { const o = el('option', null, f); o.value = f; sel.append(o); }
    sel.value = doc.font;
    sel.addEventListener('change', () => upd({ font: sel.value }));
    body.append(ta, sel, numberField('size', doc.font_size ?? 0, (v) => upd({ font_size: v })), numberField('tracking', doc.tracking ?? 0, (v) => upd({ tracking: v })));
  } else if (isColorProp(prop)) {
    const inp = el('input', 'pp-color'); inp.type = 'color'; inp.value = rgbToHex(v0);
    inp.addEventListener('input', () => send([...hexToRgb(inp.value), ...v0.slice(3)]));
    body.append(inp);
  } else if (Array.isArray(v0) && v0.every((c) => typeof c === 'number')) {
    let cur = v0.slice();
    v0.forEach((c, i) => body.append(numberField('xyzw'[i] || String(i), c, (v) => { cur = cur.slice(); cur[i] = v; send(cur); })));
  } else if (typeof v0 === 'number') {
    body.append(numberField('', v0, send));
  } else {
    return null;
  }
  row.append(body);
  if (typeof prop.x === 'string') {
    const ta = el('textarea', 'pp-expr'); ta.value = prop.x; ta.spellcheck = false;
    ta.addEventListener('change', () => onOp({ op: 'setExpr', path, x: ta.value }));
    row.append(ta);
  }
  return row;
}

function tree(props, basePath, t, onOp, valueAt) {
  const out = [];
  for (const p of props || []) {
    const path = { ...basePath, prop: [...(basePath.prop || []), p.m] };
    if (p.c && !('v' in p) && !p.k) {
      const kids = tree(p.c, path, t, onOp, valueAt);
      if (!kids.length) continue;
      const d = el('details', 'pp-group');
      d.append(el('summary', 'pp-sum', p.n || p.m), ...kids);
      out.push(d);
    } else {
      const r = leaf(p, path, t, onOp, valueAt);
      if (r) out.push(r);
    }
  }
  return out;
}

export function renderProps(container, project, path, t, onOp, opts = {}) {
  const { layer } = resolve(project, { comp: path.comp, layer: path.layer });
  const lp = { comp: path.comp, layer: path.layer };
  const setField = (field, v) => onOp({ op: 'setField', path: lp, field, v });
  container.replaceChildren();
  container.classList.add('pp');
  const f = el('div', 'pp-layer');
  const name = el('input', 'pp-in'); name.type = 'text'; name.value = layer.name || '';
  name.addEventListener('change', () => setField('name', name.value));
  const en = el('input', 'pp-check'); en.type = 'checkbox'; en.checked = layer.enabled !== false;
  en.addEventListener('change', () => setField('enabled', en.checked));
  const enL = el('label', 'pp-en'); enL.append(en, el('span', null, 'enabled'));
  const bl = el('select', 'pp-in');
  for (const [n, code] of Object.entries(BLEND)) { const o = el('option', null, n); o.value = String(code); bl.append(o); }
  if (!Object.values(BLEND).includes(layer.blending_mode ?? BLEND.normal)) { const o = el('option', null, String(layer.blending_mode)); o.value = String(layer.blending_mode); bl.append(o); }
  bl.value = String(layer.blending_mode ?? BLEND.normal);
  bl.addEventListener('change', () => setField('blending_mode', Number(bl.value)));
  f.append(name, enL, bl);
  container.append(f, ...tree(layer.props, lp, t, onOp, opts.valueAt));
  return container;
}
