// Edit mode shell for the Edit Lab: a full-screen editor over the lab page. Wires the viewer (engine on a canvas), pick +
// gestures (tap select, drag/pinch the selected layer, two fingers on empty space zoom the view), the props panel, undo
// history saved to the artifact db doc edit/ops, and Send to Claude.
//   openEditor({run, comp}) -> shows the editor (built once, kept for re-opens). Files are read relative to this module:
//   ../project.json, ../pack/{manifest,config}.json, ../engine/engine.js (build_editor.py lays them out).
// Rendering: draft while a finger is down or playing; 'full' 250 ms after the last interaction. ?fps=1 shows a readout.
// window.__editor = {ready, history, idle()} is for the page test.
import { History } from './history.js';
import { createViewer } from './viewer.js';
import { layerQuads, pick, dragToOps, valueAt } from './pick.js';
import { attachGestures } from './gestures.js';
import { renderProps } from './props.js';

const ROOT = new URL('../', import.meta.url).href;
const FULL_AFTER_MS = 250;
const STALE_MSG = 'Not saving: choose Discard or Keep';
const ZOOM_STEP = 1.5, ZOOM_MAX = 8;
const P = {
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  undo: '<path d="M9 14L4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  redo: '<path d="M15 14l5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
  send: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  back: '<path d="M6 6v12M18 6l-9 6 9 6z"/>',
  fwd: '<path d="M18 6v12M6 6l9 6-9 6z"/>',
  play: '<path d="M8 5v14l11-7z" fill="currentColor"/>',
  pause: '<path d="M8 5v14M16 5v14" stroke-width="3"/>',
  key: '<path d="M12 3l9 9-9 9-9-9z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  TextLayer: '<path d="M5 7V4h14v3M12 4v16M9 20h6"/>',
  ShapeLayer: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.6l-5.4 2.9 1.2-6-4.5-4.2 6.1-.7z"/>',
  CameraLayer: '<path d="M3 7h12v10H3zM15 10l6-3v10l-6-3z"/>',
  ThreeDModelLayer: '<path d="M12 2l9 5v10l-9 5-9-5V7zM3 7l9 5 9-5M12 12v10"/>',
  comp: '<path d="M12 3l9 5-9 5-9-5zM3 13l9 5 9-5"/>',
  AVLayer: '<rect x="4" y="4" width="16" height="16" rx="2"/>',
};
const icon = (n) => `<svg viewBox="0 0 24 24" aria-hidden="true">${P[n] || P.AVLayer}</svg>`;
const sha1 = async (buf) => [...new Uint8Array(await crypto.subtle.digest('SHA-1', buf))].map((b) => b.toString(16).padStart(2, '0')).join('');
const getJSON = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); });

const SHELL = `
<header class="ed-top">
  <button class="ed-ib" id="edClose" type="button" aria-label="Back to the lab">${icon('close')}</button>
  <button class="ed-ib" id="edUndo" type="button" aria-label="Undo" disabled>${icon('undo')}</button>
  <button class="ed-ib" id="edRedo" type="button" aria-label="Redo" disabled>${icon('redo')}</button>
  <span class="ed-meta"><b id="edBuild"></b><small id="edSync">loading…</small></span>
  <button class="ed-send" id="edSend" type="button" disabled>Send${icon('send')}</button>
</header>
<div class="ed-banner" id="edBanner" role="alert" hidden><span>Edits from an older build</span><button type="button" id="edDiscard">Discard</button><button type="button" id="edKeep">Keep for Claude</button></div>
<div class="ed-stage" id="edStage">
  <div class="ed-box" id="edBox"><canvas id="edCanvas"></canvas><svg class="ed-sel" id="edSel" preserveAspectRatio="none"></svg></div>
  <div class="ed-touch" id="edTouch"></div>
  <div class="ed-ld" id="edLd"><i></i><span id="edLdT">Loading the reel…</span></div>
  <div class="ed-zoom"><button class="ed-ib" id="edZoomIn" type="button" aria-label="Zoom in">${icon('plus')}</button><button class="ed-ib" id="edZoomOut" type="button" aria-label="Zoom out" disabled>${icon('minus')}</button><button class="ed-ib" id="edFit" type="button" aria-label="Fit the view" hidden>${icon('fit')}</button></div>
  <span class="ed-fps" id="edFps" hidden></span>
</div>
<div class="ed-tp">
  <input class="ed-scrub" id="edScrub" type="range" min="0" max="1" step="1" value="0" aria-label="Time">
  <div class="ed-tr">
    <button class="ed-ib" id="edBack" type="button" aria-label="Back one frame">${icon('back')}</button>
    <button class="ed-ib ed-play" id="edPlay" type="button" aria-label="Play">${icon('play')}</button>
    <button class="ed-ib" id="edFwd" type="button" aria-label="Forward one frame">${icon('fwd')}</button>
    <button class="ed-tc" id="edTc" type="button" aria-label="Time: tap to type">00:00:00</button>
    <input class="ed-tc ed-tcin" id="edTcIn" type="text" inputmode="decimal" aria-label="Go to time (s, ss:ff or mm:ss:ff)" hidden>
    <button class="ed-ib" id="edKey" type="button" aria-label="Add keyframe (coming with the Timeline)" disabled>${icon('key')}</button>
  </div>
</div>
<section class="ed-sheet" id="edSheet">
  <button class="ed-grab" id="edGrab" type="button" aria-label="Resize the panel"><i></i></button>
  <div class="ed-tabs" role="tablist">
    <button type="button" role="tab" data-tab="layers" aria-selected="true">Layers</button>
    <button type="button" role="tab" data-tab="props" aria-selected="false">Props</button>
    <button type="button" role="tab" data-tab="timeline" aria-selected="false" disabled>Timeline<small>soon</small></button>
    <button type="button" role="tab" data-tab="graph" aria-selected="false" disabled>Graph<small>soon</small></button>
  </div>
  <div class="ed-pane" id="edLayers" role="listbox" aria-label="Layers"></div>
  <div class="ed-pane" id="edProps" hidden></div>
</section>`;

let editor = null;
export async function openEditor(opts) {
  if (!editor) {
    await new Promise((res) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = ROOT + 'editor/editor.css'; l.onload = l.onerror = res; document.head.append(l); });
    editor = buildEditor(opts);
  }
  editor.show();
}

function buildEditor({ run = 'lab', comp: compName } = {}) {
  const root = document.createElement('div');
  root.id = 'ed'; root.className = 'ed'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Edit mode');
  root.innerHTML = SHELL;
  document.body.append(root);
  const $ = (id) => root.querySelector('#' + id);
  const ld = $('edLd'), stage = $('edStage'), touchEl = $('edTouch'), box = $('edBox'), canvas = $('edCanvas'), selSvg = $('edSel'), sheet = $('edSheet');
  const layersEl = $('edLayers'), propsEl = $('edProps'), scrub = $('edScrub'), sync = $('edSync');
  $('edBuild').textContent = ((document.getElementById('sub') || {}).textContent || '').match(/build \d+/)?.[0] || 'Edit mode';
  const me = Math.random().toString(36).slice(2, 10);
  const phone = matchMedia('(max-width:900px)');
  const showFps = new URLSearchParams(location.search).get('fps') === '1';

  let project, base, viewer, comp, h = null, db = null, cm = null;
  let t = 0, playing = false, raf = 0, sel = null, quads = null, tab = 'layers';
  let busy = 0, fullT = null, interacting = false, dirty = false, lastSave = Promise.resolve(), staleOpen = false, keptStale = 0;
  let view = { s: 1, x: 0, y: 0 }, frames = 0, lastMs = 0;
  const api = { ready: false, history: null, idle: () => new Promise((res) => { const chk = () => (!busy && !fullT ? res() : setTimeout(chk, 40)); chk(); }) };
  window.__editor = api;

  const setSync = (s) => { sync.textContent = s; };
  const layerOf = (i) => comp.layers.find((L) => L.i === i);
  const frame = () => 1 / viewer.fps;
  // undo steps (gestures) up to a saved doc's op cursor; a doc without usable sizes counts ops
  const gestures = (d) => {
    const cur = d.cursor ?? d.ops.length, sz = Array.isArray(d.sizes) && d.sizes.reduce((a, b) => a + b, 0) === d.ops.length ? d.sizes : d.ops.map(() => 1);
    let n = 0, at = 0;
    for (const x of sz) { if (at + x > cur) break; at += x; n++; }
    return n;
  };

  /* ---- rendering ---- */
  function draw(quality) {
    busy++;
    const t0 = performance.now();
    return viewer.renderAt(t, quality).then(() => { lastMs = Math.round(performance.now() - t0); frames++; if (ld.classList.contains('err')) ld.classList.remove('on', 'err'); }, (e) => fail(e))
      .finally(() => { if (--busy === 0) afterFrame(); });
  }
  // after any change: a draft now, the full frame once things settle
  function touch() {
    draw('draft');
    clearTimeout(fullT);
    fullT = setTimeout(() => { fullT = null; if (!playing && !interacting) draw('full'); }, FULL_AFTER_MS);
  }
  function afterFrame() {
    if (playing) { selSvg.replaceChildren(); return; }
    try { quads = layerQuads(viewer.engine, comp, t); } catch (e) { quads = []; }
    paintSel();
  }
  function paintSel() {
    const q = sel != null && quads && quads.find((x) => x.i === sel);
    if (!q) { selSvg.replaceChildren(); return; }
    const r = (7 * comp.w) / (box.clientWidth * view.s);
    selSvg.innerHTML = `<polygon points="${q.quad.map((p) => p.join(',')).join(' ')}"/>` + q.quad.map(([x, y]) => `<rect x="${x - r}" y="${y - r}" width="${2 * r}" height="${2 * r}" rx="${r / 3}"/>`).join('');
  }
  function fail(e) { console.warn('editor', e); ld.classList.add('on', 'err'); $('edLdT').textContent = 'Could not draw this frame: ' + (e && e.message || e); }

  /* ---- time ---- */
  const tc = (x) => { const f = Math.round(x * viewer.fps), fps = Math.round(viewer.fps), s = Math.floor(f / fps); return [Math.floor(s / 60), s % 60, f % fps].map((n) => String(n).padStart(2, '0')).join(':'); };
  function setT(x) {
    t = Math.round(Math.min(Math.max(0, x), viewer.dur - frame()) * viewer.fps) / viewer.fps;   // frame-aligned
    scrub.value = String(Math.round(t * viewer.fps));
    $('edTc').textContent = tc(t);
    quads = null; selSvg.replaceChildren();
    if (!playing) refreshProps();
    touch();
  }
  function setPlaying(on) {
    playing = on;
    $('edPlay').innerHTML = icon(on ? 'pause' : 'play');
    $('edPlay').setAttribute('aria-label', on ? 'Pause' : 'Play');
    cancelAnimationFrame(raf);
    if (on) {
      let last = performance.now();
      const step = (now) => {
        if (!playing) return;
        let nt = t + (now - last) / 1000; last = now;
        if (nt >= viewer.dur - frame()) nt = 0;
        t = nt; scrub.value = String(Math.round(t * viewer.fps)); $('edTc').textContent = tc(t);
        if (!busy) draw('draft');
        raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    } else setT(t);
  }
  function parseTc(s) {
    const n = s.trim().split(':').map(Number);
    if (n.some((x) => !Number.isFinite(x))) return null;
    if (n.length === 1) return n[0];
    const [m, sec, f] = n.length === 3 ? n : [0, ...n];
    return m * 60 + sec + f / viewer.fps;
  }

  /* ---- edits ---- */
  const save = (snap) => {
    if (staleOpen) { setSync(STALE_MSG); return lastSave; }
    if (!db) return lastSave;
    dirty = false; setSync('saving…');
    const body = { by: me, base, ops: JSON.parse(JSON.stringify(snap.ops)), cursor: snap.cursor, sizes: snap.sizes, at: new Date().toISOString() };
    lastSave = db.doc('edit/ops').set(body).then(() => setSync('saved'), () => setSync('not saved, retrying on the next edit'));
    return lastSave;
  };
  const flush = () => (dirty && h ? save(h.snapshot()) : lastSave);
  function changed() {
    dirty = true; quads = null;
    paintHistory(); touch();
  }
  function doOp(op) { h.do(op); changed(); if (op.op === 'setField') renderLayers(); }
  function undoRedo(which) {
    if (!(which === 'undo' ? h.undo() : h.redo())) return;
    changed(); renderLayers(); refreshProps();
  }
  function paintHistory() {
    $('edUndo').disabled = !h.canUndo; $('edRedo').disabled = !h.canRedo;
    $('edSend').disabled = staleOpen || !cm || cm.state !== 'available' || (h.cursor === 0 && !keptStale);
  }

  /* ---- selection, layers, props ---- */
  function select(i) {
    sel = i;
    paintSel(); renderLayers(); refreshProps();
  }
  function renderLayers() {
    layersEl.replaceChildren(...[...comp.layers].sort((a, b) => a.i - b.i).map((L) => {
      const row = document.createElement('div');
      row.className = 'ed-row' + (L.enabled === false ? ' off' : '');
      row.setAttribute('role', 'option'); row.setAttribute('aria-selected', String(L.i === sel));
      const eye = document.createElement('button');
      eye.type = 'button'; eye.className = 'ed-ib ed-eye';
      eye.setAttribute('aria-label', (L.enabled === false ? 'Show ' : 'Hide ') + (L.name || 'layer'));
      eye.setAttribute('aria-pressed', String(L.enabled !== false));
      eye.innerHTML = icon(L.enabled === false ? 'eyeOff' : 'eye');
      eye.onclick = () => doOp({ op: 'setField', path: { comp: comp.id, layer: L.i }, field: 'enabled', v: L.enabled === false });
      const name = document.createElement('button');
      name.type = 'button'; name.className = 'ed-lname';
      const isComp = L.src_id != null && project.comps.some((c) => c.id === L.src_id);
      name.innerHTML = icon(isComp ? 'comp' : L.type);
      name.append(Object.assign(document.createElement('span'), { textContent: L.name || 'Layer ' + L.i }));
      name.onclick = () => select(L.i === sel ? null : L.i);
      row.append(eye, name);
      return row;
    }));
  }
  // props are rebuilt on time/selection/history changes, but never under a finger or a focused field (that would end a
  // scrub or steal the caret); a deferred rebuild runs on pointerup / focusout. Open groups survive a rebuild.
  let propsDirty = false, propsDown = false, openSet = new Map();
  const propsBusy = () => propsDown || (propsEl.contains(document.activeElement) && document.activeElement.matches('input,textarea,select'));
  const groupKey = (d) => { const k = []; for (let e = d; e && e !== propsEl; e = e.parentElement) if (e.tagName === 'DETAILS') k.unshift(e.querySelector(':scope>summary').textContent); return k.join('/'); };
  function refreshProps() {
    if (tab !== 'props' || propsBusy()) { propsDirty = true; return; }
    propsDirty = false;
    if (sel == null || !layerOf(sel)) { propsEl.innerHTML = '<p class="ed-empty">Tap a layer on the canvas or in Layers to see its properties.</p>'; return; }
    if (propsEl.dataset.layer === String(sel)) openSet.set(sel, [...propsEl.querySelectorAll('details[open]')].map(groupKey));
    const L = layerOf(sel), keep = openSet.get(sel) || ['Transform'], top = propsEl.scrollTop;
    renderProps(propsEl, project, { comp: comp.id, layer: sel }, t, doOp, { valueAt: (p, at) => valueAt(viewer.engine, comp, L, p, at) });
    propsEl.querySelectorAll('details').forEach((d) => { if (keep.includes(groupKey(d))) d.open = true; });
    propsEl.dataset.layer = String(sel); propsEl.scrollTop = top;
  }
  propsEl.addEventListener('pointerdown', () => { propsDown = true; }, true);
  const propsUp = () => { if (!propsDown) return; propsDown = false; setTimeout(() => propsDirty && refreshProps(), 0); };
  window.addEventListener('pointerup', propsUp, true); window.addEventListener('pointercancel', propsUp, true);
  propsEl.addEventListener('focusout', () => setTimeout(() => propsDirty && refreshProps(), 0));

  /* ---- canvas gestures ---- */
  // gestures live on a transparent layer covering the stage (the zoom buttons sit above it, so pointer capture never
  // swallows their clicks)
  const pointers = new Map();   // for the view pinch centre
  touchEl.addEventListener('pointerdown', (e) => pointers.set(e.pointerId, e));
  touchEl.addEventListener('pointermove', (e) => pointers.has(e.pointerId) && pointers.set(e.pointerId, e));
  ['pointerup', 'pointercancel'].forEach((k) => touchEl.addEventListener(k, (e) => pointers.delete(e.pointerId)));
  const k = () => comp.w / box.getBoundingClientRect().width;   // CSS px -> comp px (view zoom included)
  const toComp = (p) => { const s = stage.getBoundingClientRect(), b = box.getBoundingClientRect(); return [(p.x + s.left - b.left) * k(), (p.y + s.top - b.top) * k()]; };
  attachGestures(touchEl, {
    hit: (p) => { if (sel == null || !quads || playing) return false; const [x, y] = toComp(p); return pick(quads.filter((q) => q.i === sel), x, y) != null; },
    tap: (p) => {
      if (playing) setPlaying(false);
      if (!quads) return;
      const [x, y] = toComp(p);
      select(pick(quads, x, y));
    },
    dragStart: () => { interacting = true; h.begin(); },   // one undo entry per gesture
    drag: (g, step) => {
      const L = layerOf(sel); if (!L) return;
      const s = k();
      for (const op of dragToOps(viewer.engine, comp, L, t, { ...step, dx: step.dx * s, dy: step.dy * s })) h.do(op);
      changed();
    },
    dragEnd: () => { interacting = false; h.end(); touch(); refreshProps(); },
    viewPinch: (g, step) => {
      const pts = [...pointers.values()], s = stage.getBoundingClientRect();
      const mx = pts.reduce((a, e) => a + e.clientX, 0) / (pts.length || 1) - s.left, my = pts.reduce((a, e) => a + e.clientY, 0) / (pts.length || 1) - s.top;
      const ns = Math.min(ZOOM_MAX, Math.max(1, view.s * step.scale)), f = ns / view.s;
      const cx = s.width / 2, cy = s.height / 2;   // the box scales about the stage centre
      view = { s: ns, x: (view.x - (mx - cx)) * f + (mx - cx) + step.dx, y: (view.y - (my - cy)) * f + (my - cy) + step.dy };
      if (ns <= 1.01) view = { s: 1, x: 0, y: 0 };
      paintView();
    },
  });
  function paintView() {
    box.style.transform = view.s === 1 ? '' : `translate(${view.x}px,${view.y}px) scale(${view.s})`;
    $('edFit').hidden = view.s === 1;
    $('edZoomOut').disabled = view.s === 1; $('edZoomIn').disabled = view.s >= ZOOM_MAX;
    paintSel();
  }
  $('edFit').onclick = () => { view = { s: 1, x: 0, y: 0 }; paintView(); };
  const zoomBy = (f) => {   // tap alternative to the pinch: zoom about the stage centre
    const ns = Math.min(ZOOM_MAX, Math.max(1, view.s * f));
    view = ns <= 1.01 ? { s: 1, x: 0, y: 0 } : { s: ns, x: view.x * (ns / view.s), y: view.y * (ns / view.s) };
    paintView();
  };
  $('edZoomIn').onclick = () => zoomBy(ZOOM_STEP);
  $('edZoomOut').onclick = () => zoomBy(1 / ZOOM_STEP);
  function fit() {
    if (!comp) return;
    const w = stage.clientWidth - 16, hh = stage.clientHeight - 16, sc = Math.min(w / comp.w, hh / comp.h);
    box.style.width = Math.max(0, Math.floor(comp.w * sc)) + 'px'; box.style.height = Math.max(0, Math.floor(comp.h * sc)) + 'px';
  }
  new ResizeObserver(() => { fit(); paintSel(); }).observe(stage);

  /* ---- bottom sheet (phone): peek / half / full, drag the grab bar or tap it ---- */
  let snapAt = 'peek';
  const heights = () => {
    const H = root.clientHeight, used = root.querySelector('.ed-top').offsetHeight + root.querySelector('.ed-tp').offsetHeight;
    const peek = $('edGrab').offsetHeight + root.querySelector('.ed-tabs').offsetHeight;
    return { peek, half: Math.max(peek, Math.round(H * 0.45)), full: Math.max(peek, H - used - 120) };
  };
  function setSheet(name) { snapAt = name; sheet.dataset.snap = name; root.style.setProperty('--sh', heights()[name] + 'px'); }
  {
    const grab = $('edGrab'); let g = null;
    grab.addEventListener('pointerdown', (e) => { grab.setPointerCapture(e.pointerId); g = { y: e.clientY, h: sheet.offsetHeight, moved: false, t: e.timeStamp, v: 0, ly: e.clientY, lt: e.timeStamp }; });
    grab.addEventListener('pointermove', (e) => {
      if (!g) return;
      if (Math.abs(e.clientY - g.y) > 6) g.moved = true;
      if (!g.moved) return;
      const hs = heights();
      g.v = (g.ly - e.clientY) / Math.max(1, e.timeStamp - g.lt); g.ly = e.clientY; g.lt = e.timeStamp;
      sheet.classList.add('drag');
      root.style.setProperty('--sh', Math.min(hs.full, Math.max(hs.peek, g.h + g.y - e.clientY)) + 'px');
    });
    const end = () => {
      if (!g) return;
      sheet.classList.remove('drag');
      const order = ['peek', 'half', 'full'], hs = heights();
      if (!g.moved) setSheet(order[(order.indexOf(snapAt) + 1) % 3]);
      else if (Math.abs(g.v) > 0.5) setSheet(order[Math.min(2, Math.max(0, order.indexOf(snapAt) + Math.sign(g.v)))]);
      else { const cur = sheet.offsetHeight; setSheet(order.reduce((a, b) => (Math.abs(hs[b] - cur) < Math.abs(hs[a] - cur) ? b : a))); }
      g = null;
    };
    grab.addEventListener('pointerup', end); grab.addEventListener('pointercancel', end);
  }
  root.querySelectorAll('[role=tab]').forEach((b) => b.addEventListener('click', () => {
    if (b.disabled) return;
    tab = b.dataset.tab;
    root.querySelectorAll('[role=tab]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
    layersEl.hidden = tab !== 'layers'; propsEl.hidden = tab !== 'props';
    if (phone.matches && snapAt === 'peek') setSheet('half');
    if (tab === 'props') refreshProps();
  }));
  phone.addEventListener('change', () => setSheet(snapAt));

  /* ---- transport + top bar ---- */
  $('edPlay').onclick = () => setPlaying(!playing);
  $('edBack').onclick = () => { setPlaying(false); setT(t - frame()); };
  $('edFwd').onclick = () => { setPlaying(false); setT(t + frame()); };
  scrub.addEventListener('pointerdown', () => { interacting = true; if (playing) setPlaying(false); });
  scrub.addEventListener('input', () => setT(+scrub.value / viewer.fps));
  const scrubEnd = () => { if (!interacting) return; interacting = false; touch(); };
  scrub.addEventListener('pointerup', scrubEnd); scrub.addEventListener('pointercancel', scrubEnd); scrub.addEventListener('change', scrubEnd);
  const tcIn = $('edTcIn'), tcBtn = $('edTc');
  tcBtn.onclick = () => { setPlaying(false); tcIn.value = tc(t); tcBtn.hidden = true; tcIn.hidden = false; tcIn.focus(); tcIn.select(); };
  const tcDone = (commit) => { if (tcIn.hidden) return; const v = parseTc(tcIn.value); tcIn.hidden = true; tcBtn.hidden = false; if (commit && v != null) setT(v); };
  tcIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') tcDone(true); else if (e.key === 'Escape') tcDone(false); });
  tcIn.addEventListener('blur', () => tcDone(true));
  $('edUndo').onclick = () => undoRedo('undo');
  $('edRedo').onclick = () => undoRedo('redo');
  $('edClose').onclick = () => hide();
  const sendBtn = $('edSend');
  sendBtn.onclick = async () => {
    if (sendBtn.disabled) return;
    sendBtn.classList.add('busy');
    try {
      await flush(); await lastSave;
      const n = h.cursor, extra = keptStale ? `, plus ${keptStale} older edit${keptStale === 1 ? '' : 's'} kept in edit/stale` : '';
      const anchor = cm.anchorFor ? await cm.anchorFor(sendBtn) : undefined;
      await cm.sendToClaude({ anchor, text: `Apply my edits (${run}): ${n} change${n === 1 ? '' : 's'} in Edit mode${extra}. Read edit/ops, replay it with edit_room/apply_edits.mjs, render, and republish.` });
      sendBtn.classList.add('sent'); setSync('sent to Claude');
      setTimeout(() => sendBtn.classList.remove('sent'), 3000);
    } catch (e) { setSync(e && e.code === 'consent_required' ? 'not sent: allow comments, then retry' : 'could not send: tell Claude "apply my edits"'); }
    sendBtn.classList.remove('busy');
  };
  $('edDiscard').onclick = () => { staleOpen = false; $('edBanner').hidden = true; dirty = true; flush(); paintHistory(); };
  $('edKeep').onclick = async () => {
    try { await db.doc('edit/stale').set(api.stale); keptStale = gestures(api.stale); } catch (e) { setSync('could not keep the old edits'); return; }
    staleOpen = false; $('edBanner').hidden = true; dirty = true; flush(); paintHistory();
  };

  /* ---- keys (while open, the lab's own shortcuts are held back) ---- */
  window.addEventListener('keydown', (e) => {
    if (root.hidden || (e.target.matches && e.target.matches('input,textarea,select'))) return;
    if (!api.ready) { e.stopPropagation(); return; }
    const mod = e.metaKey || e.ctrlKey, key = e.key.toLowerCase();
    if (mod && key === 'z') undoRedo(e.shiftKey ? 'redo' : 'undo');
    else if (mod && key === 'y') undoRedo('redo');
    else if (e.key === ' ') setPlaying(!playing);
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { setPlaying(false); setT(t + (e.key === 'ArrowLeft' ? -1 : 1) * (e.shiftKey ? 1 : frame())); }
    else if (e.key === 'Escape') select(null);
    else { e.stopPropagation(); return; }
    e.preventDefault(); e.stopPropagation();
  }, true);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
  window.addEventListener('pagehide', () => flush());

  /* ---- boot ---- */
  function show() {
    root.hidden = false; document.documentElement.classList.add('ed-open');
    setSheet(snapAt); fit();
    if (api.ready) touch();
  }
  function hide() { setPlaying(false); flush(); root.hidden = true; document.documentElement.classList.remove('ed-open'); }
  (async () => {
    ld.classList.add('on');
    try {
      const firstSnap = (async () => {
        try { db = await window.claude.use('db'); } catch (e) { db = null; }
        if (!db) return undefined;
        return new Promise((res) => {
          let done = false; const fin = (v) => { if (!done) { done = true; res(v); } };
          setTimeout(() => { if (!done) { db = null; fin(undefined); } }, 8000);   // no answer: edit without saving, never overwrite unseen ops
          try { db.collection('edit').onSnapshot((s) => { const d = s.docs.find((x) => x.id === 'ops' && x.exists); fin(d ? d.data() : null); }, () => fin(undefined)); } catch (e) { fin(undefined); }
        });
      })();
      (async () => { try { cm = await window.claude.use('comments'); cm.state = cm && cm.sendToClaude ? await cm.canSendToClaude() : 'none'; } catch (e) { cm = null; } if (h) paintHistory(); })();
      const [buf, manifest, config, eng] = await Promise.all([fetch(ROOT + 'project.json').then((r) => r.arrayBuffer()), getJSON(ROOT + 'pack/manifest.json'), getJSON(ROOT + 'pack/config.json'), import(ROOT + 'engine/engine.js')]);
      base = await sha1(buf);
      project = JSON.parse(new TextDecoder().decode(buf));
      viewer = await createViewer(canvas, project, manifest, ROOT + 'pack/', { Engine: eng.Engine, setBlurK: eng.setBlurK, comp: compName, config });
      comp = viewer.comp;
      selSvg.setAttribute('viewBox', `0 0 ${comp.w} ${comp.h}`);
      const saved = await firstSnap;
      if (saved && saved.ops && saved.ops.length) {
        const r = History.restore(project, saved, base, save);
        if (r.stale) { h = new History(project, base, save); api.stale = saved; staleOpen = true; $('edBanner').hidden = false; } else h = r;
      } else h = new History(project, base, save);
      api.history = h;
      setSync(staleOpen ? STALE_MSG : db ? (saved && saved.ops.length ? 'edits restored' : 'edits save by themselves') : 'not saving: no connection to saved edits');
      scrub.max = String(Math.max(0, Math.round(viewer.dur * viewer.fps) - 1));
      fit(); renderLayers(); refreshProps(); paintHistory();
      await draw('full');
      setT(0);
      ld.classList.remove('on');
      api.ready = true;
      if (showFps) {
        const fpsEl = $('edFps'); fpsEl.hidden = false;
        setInterval(() => { fpsEl.textContent = `${frames} fps · ${lastMs} ms`; frames = 0; }, 1000);
      }
    } catch (e) { fail(e); }
  })();
  return { show };
}
