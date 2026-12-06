import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { Engine } from '../../../engine/engine.js';
import { layerQuads, pick, dragToOps } from '../../editor/pick.js';
import { applyOp } from '../../editor/ops.js';

const here = dirname(fileURLToPath(import.meta.url));
const VIDEO = join(here, '../../..');
const TG = 'ADBE Transform Group';
const prop = (n, m, v) => ({ n, m, v });

// The fixture, staged so the geometry means something: the red solid (layer 0) is scaled to 50 % and turned 30°, so a
// child's drag must go through a non-trivial parent matrix (Review Focus 1); the text (layer 1, parented to red) is keyed
// at a spot inside red; the cube (3D, layer 3) sits 1500 px behind the comp plane, so the camera shows it at half size.
// The comp corners are then empty. Real dumps (builder/ae.py) carry the full transform group; the fixture's minimal
// one gets Scale/Rotation added where a test pinches.
function staged() {
  const p = JSON.parse(readFileSync(join(here, '../fixtures/mini_project.json'), 'utf8'));
  const L = p.comps[0].layers;
  L[0].props[0].c.push(prop('Scale', 'ADBE Scale', [50, 50, 100]), prop('Z Rotation', 'ADBE Rotate Z', 30));
  const tk = L[1].props.find((g) => g.m === TG).c[0].k;
  tk[0].v = [200, 300, 0]; tk[1].v = [300, 300, 0];
  L[3].props[0].c[0].v = [540, 960, 1500];
  return p;
}
const centre = (q) => [q.reduce((s, c) => s + c[0], 0) / 4, q.reduce((s, c) => s + c[1], 0) / 4];
const quadOf = (qs, i) => qs.find((q) => q.i === i).quad;
const near = (a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`);

// node can run the engine's transforms; text bounds need a canvas, so text layers are covered in the browser test below
function nodeStage() { const p = staged(); p.comps[0].layers[1].enabled = false; p.comps[0].layers[2].parent = 0; return p; }

test('pick: point in a convex quad, first (topmost) hit wins, empty space is null', () => {
  const qs = [{ i: 5, quad: [[0, 0], [10, 0], [10, 10], [0, 10]] }, { i: 7, quad: [[5, 5], [20, 5], [20, 20], [5, 20]] }];
  assert.equal(pick(qs, 7, 7), 5);
  assert.equal(pick(qs, 15, 15), 7);
  assert.equal(pick(qs, 30, 2), null);
  // winding does not matter
  assert.equal(pick([{ i: 1, quad: [[0, 0], [0, 10], [10, 10], [10, 0]] }], 3, 3), 1);
});

test('layerQuads: active pickable layers only, topmost first, 3D projected through the camera', () => {
  const p = nodeStage(), comp = p.comps[0], eng = new Engine(p);
  const qs = layerQuads(eng, comp, 0.5);
  // engine draws comp.layers from the highest i down, so i = 0 is on top; disabled text and the camera are left out
  assert.deepEqual(qs.map((q) => q.i), [0, 2, 3]);
  const cube = quadOf(qs, 3);
  [[270, 480], [810, 480], [810, 1440], [270, 1440]].forEach((c, k) => { near(cube[k][0], c[0], 1e-3, 'cube x'); near(cube[k][1], c[1], 1e-3, 'cube y'); });   // default zoom W * 1.38889 = 1500.0012
  const red = quadOf(qs, 0);
  near(Math.hypot(red[1][0] - red[0][0], red[1][1] - red[0][1]), 540, 1e-6, 'red at 50 %');
  near(Math.atan2(red[1][1] - red[0][1], red[1][0] - red[0][0]) * 180 / Math.PI, 30, 1e-6, 'red turned 30°');
  assert.equal(pick(qs, 540, 960), 0, 'overlap: the engine\'s top layer');
  assert.equal(pick(qs, 280, 1430), 3, 'cube corner, outside the turned red');
  assert.equal(pick(qs, 20, 20), null, 'empty comp corner');
  // audio-only, adjustment and inactive layers are not pickable
  comp.layers[0].adjustment_layer = true; comp.layers[3].out_point = 0.4;
  assert.deepEqual(layerQuads(eng, comp, 0.5).map((q) => q.i), [2]);
});

const drag = (dx, dy) => ({ kind: 'drag', dx, dy, scale: 1, rot: 0 });
function moved(p, i, g, t = 0.5) {
  const comp = p.comps[0];
  const before = centre(quadOf(layerQuads(new Engine(p), comp, t), i));
  const ops = dragToOps(new Engine(p), comp, comp.layers.find((L) => L.i === i), t, g);
  for (const op of ops) applyOp(p, op);
  const after = centre(quadOf(layerQuads(new Engine(p), comp, t), i));
  return { ops, d: [after[0] - before[0], after[1] - before[1]] };
}

test('dragToOps: a layer under a scaled, turned parent moves with the finger (Review Focus 1)', () => {
  const { ops, d } = moved(nodeStage(), 2, drag(50, 0));
  assert.deepEqual(ops.map((o) => o.path.prop), [[TG, 'ADBE Position']]);
  near(d[0], 50, 0.5, 'dx'); near(d[1], 0, 0.5, 'dy');
});

test('dragToOps: a 3D layer moves with the finger through the camera', () => {
  const { d } = moved(nodeStage(), 3, drag(50, -30));
  near(d[0], 50, 0.5, 'dx'); near(d[1], -30, 0.5, 'dy');
});

test('dragToOps: pinch scales by scale and adds rot degrees', () => {
  const p = nodeStage(), comp = p.comps[0];
  const ops = dragToOps(new Engine(p), comp, comp.layers[0], 0.5, { kind: 'pinch', dx: 0, dy: 0, scale: 2, rot: 15 });
  assert.deepEqual(ops.map((o) => [o.path.prop[1], o.v]), [['ADBE Scale', [100, 100, 100]], ['ADBE Rotate Z', 45]]);
  for (const op of ops) applyOp(p, op);
  const red = quadOf(layerQuads(new Engine(p), comp, 0.5), 0);
  near(Math.hypot(red[1][0] - red[0][0], red[1][1] - red[0][1]), 1080, 1e-6, 'width doubled');
  near(Math.atan2(red[1][1] - red[0][1], red[1][0] - red[0][0]) * 180 / Math.PI, 45, 1e-6, 'turned 45°');
  // a prop the layer does not carry is skipped, not thrown on
  assert.deepEqual(dragToOps(new Engine(p), comp, comp.layers[2], 0.5, { kind: 'pinch', dx: 0, dy: 0, scale: 2, rot: 0 }), []);
});

test('dragToOps: a spatially curved Position starts from the engine\'s value on the curve; a tiny drag moves a tiny bit', () => {
  const p = nodeStage(), comp = p.comps[0], cube = comp.layers[3];
  const ease = { in: 6613, out: 6613, ie: [[0, 33.333]], oe: [[0, 33.333]] };
  cube.props[0].c[0] = { n: 'Position', m: 'ADBE Position', k: [{ t: 0, v: [540, 960, 1500], out_st: [0, 400, 0], ...ease }, { t: 1, v: [640, 960, 1500], in_st: [0, 400, 0], ...ease }] };
  const eng = new Engine(p);
  const pos = eng.transformOf(comp, cube, 0.5).m.slice(12, 15).map((v, k) => v + [540, 960, 0][k]);   // + default anchor (no scale/rotation): the engine's position at t
  assert.ok(pos[1] > 1100, 'the path bows down: ' + pos);
  const { ops, d } = moved(p, 3, drag(0.5, 0));
  ops[0].v.forEach((v, k) => near(v, pos[k] + [1, 0, 0][k], 1e-6, 'base value + the drag (0.5 px at depth 3000 = 1 unit)'));
  near(d[0], 0.5, 0.01, 'dx'); near(d[1], 0, 0.01, 'dy');
});

test('layerQuads: a fully faded layer is not drawn, so it does not swallow the tap', () => {
  const p = nodeStage(), comp = p.comps[0];
  comp.layers[0].props[0].c.push(prop('Opacity', 'ADBE Opacity', 0));
  const qs = layerQuads(new Engine(p), comp, 0.5);
  assert.deepEqual(qs.map((q) => q.i), [2, 3]);
  assert.equal(pick(qs, 540, 960), 2);
});

// Text bounds come from the engine's own text layout, which needs a canvas: run in Chromium.
test('browser: tap picks the parented text; a +50 px drag moves it +50 px on screen', async () => {
  const tmp = mkdtempSync(join(tmpdir(), 'pick-test-'));
  const nm = pathToFileURL(join(VIDEO, 'node_modules')).href;
  const url = (f) => pathToFileURL(join(VIDEO, f)).href;
  const html = `<!doctype html><html><body><canvas id="c"></canvas>
<script type="importmap">{"imports":{"three":"${nm}/three/build/three.module.js","three/addons/":"${nm}/three/examples/jsm/"}}</script>
<script type="module">
import { Engine } from '${url('engine/engine.js')}';
import { layerQuads, pick, dragToOps } from '${url('edit_room/editor/pick.js')}';
import { applyOp } from '${url('edit_room/editor/ops.js')}';
const p = ${JSON.stringify(staged())}, comp = p.comps[0];
const eng = new Engine(p); await eng.init(document.getElementById('c'));
const c = (q) => [q.reduce((s, v) => s + v[0], 0) / 4, q.reduce((s, v) => s + v[1], 0) / 4];
const q0 = layerQuads(eng, comp, 0.5), text = c(q0.find((q) => q.i === 1).quad);
const r = { order: q0.map((q) => q.i), onText: pick(q0, ...text) };
applyOp(p, { op: 'setField', path: { comp: 1, layer: 0 }, field: 'enabled', v: false });
r.onTextRedOff = pick(layerQuads(eng, comp, 0.5), ...text);
applyOp(p, { op: 'setField', path: { comp: 1, layer: 0 }, field: 'enabled', v: true });
const ops = dragToOps(eng, comp, comp.layers[1], 0.5, { kind: 'drag', dx: 50, dy: 0, scale: 1, rot: 0 });
for (const op of ops) applyOp(p, op);
const t1 = c(layerQuads(eng, comp, 0.5).find((q) => q.i === 1).quad);
r.d = [t1[0] - text[0], t1[1] - text[1]]; r.ops = ops;
window.r = r;
</script></body></html>`;
  writeFileSync(join(tmp, 'p.html'), html);
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--disable-web-security', '--allow-file-access-from-files'] });
  try {
    const page = await browser.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(pathToFileURL(join(tmp, 'p.html')).href);
    await page.waitForFunction('window.r', null, { timeout: 60000 });
    const r = await page.evaluate(() => window.r);
    assert.deepEqual(errors, []);
    assert.deepEqual(r.order, [0, 1, 2, 3]);
    assert.equal(r.onText, 0, 'red (i = 0) is drawn over the text, so it wins where they overlap');
    assert.equal(r.onTextRedOff, 1, 'with red hidden the text is the top layer under the finger');
    assert.equal(r.ops.length, 1);
    assert.equal(r.ops[0].t, 0.5);
    near(r.d[0], 50, 0.5, 'dx'); near(r.d[1], 0, 0.5, 'dy');
  } finally { await browser.close(); rmSync(tmp, { recursive: true, force: true }); }
});
