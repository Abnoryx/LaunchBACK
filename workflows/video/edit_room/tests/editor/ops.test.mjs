import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { applyOp, resolve } from '../../editor/ops.js';

const here = dirname(fileURLToPath(import.meta.url));
const FIX = join(here, '../fixtures/mini_project.json');
const load = () => JSON.parse(readFileSync(FIX, 'utf8'));
const POS = ['ADBE Transform Group', 'ADBE Position'];
const staticOp = { op: 'setAt', path: { comp: 1, layer: 0, prop: POS }, t: 0.5, v: [600, 900, 0] };
const replaceOp = { op: 'setAt', path: { comp: 1, layer: 1, prop: POS }, t: 1, v: [250, 5, 0] };
const insertOp = { op: 'setAt', path: { comp: 1, layer: 1, prop: POS }, t: 0.5, v: [50, 0, 0] };
const fieldOp = { op: 'setField', path: { comp: 1, layer: 0 }, field: 'enabled', v: false };
const newFieldOp = { op: 'setField', path: { comp: 1, layer: 0 }, field: 'label', v: 3 };
const exprOp = { op: 'setExpr', path: { comp: 1, layer: 0, prop: POS }, x: 'wiggle(2,10)' };

test('setAt static sets value', () => {
  const p = load();
  applyOp(p, staticOp);
  assert.deepEqual(resolve(p, staticOp.path).prop.v, [600, 900, 0]);
});

test('setAt animated replaces key at playhead', () => {
  const p = load();
  applyOp(p, replaceOp);
  const { k } = resolve(p, replaceOp.path).prop;
  assert.equal(k.length, 2);
  assert.deepEqual(k[1].v, [250, 5, 0]);
});

test('setAt animated inserts key between', () => {
  const p = load();
  const left = resolve(p, insertOp.path).prop.k[0];
  applyOp(p, insertOp);
  const { k } = resolve(p, insertOp.path).prop;
  assert.deepEqual(k.map((x) => x.t), [0, 0.5, 1]);
  assert.deepEqual(k[1].v, [50, 0, 0]);
  assert.deepEqual(k[1].oe, left.oe);
});

test('setAt before first key uses easy ease', () => {
  const p = load();
  const op = { ...insertOp, t: -0.5 };
  applyOp(p, op);
  const k = resolve(p, op.path).prop.k[0];
  assert.equal(k.t, -0.5);
  assert.deepEqual(k.oe, [[0, 33.333], [0, 33.333], [0, 33.333]]);
});

test('inverse round-trips', () => {
  for (const op of [staticOp, replaceOp, insertOp, fieldOp, newFieldOp, exprOp]) {
    const p = load();
    const before = JSON.stringify(p);
    const inv = applyOp(p, op);
    assert.notEqual(JSON.stringify(p), before, op.op);
    applyOp(p, inv);
    assert.equal(JSON.stringify(p), before, `${op.op} ${op.field || ''}`);
  }
});

test('bad path throws', () => {
  const p = load();
  assert.throws(() => resolve(p, { comp: 9, layer: 0 }), /bad path/);
  assert.throws(() => resolve(p, { comp: 1, layer: 99 }), /bad path/);
  assert.throws(() => applyOp(p, { ...staticOp, path: { comp: 1, layer: 0, prop: ['ADBE Nope'] } }), /bad path/);
});

function replay(base, doc) {
  const dir = mkdtempSync(join(tmpdir(), 'edits-'));
  const opsFile = join(dir, 'ops.json'), out = join(dir, 'out.json');
  writeFileSync(opsFile, JSON.stringify({ base, ...doc }));
  const r = spawnSync('node', [join(here, '../../apply_edits.mjs'), FIX, opsFile, out], { encoding: 'utf8' });
  return { r, out };
}

test('apply_edits refuses wrong base', () => {
  const { r } = replay('0'.repeat(40), { ops: [staticOp], cursor: 1 });
  assert.equal(r.status, 2);
});

test('apply_edits replays ops up to cursor', () => {
  const base = createHash('sha1').update(readFileSync(FIX)).digest('hex');
  const { r, out } = replay(base, { ops: [staticOp, fieldOp], cursor: 1 });
  assert.equal(r.status, 0, r.stderr);
  const p = JSON.parse(readFileSync(out, 'utf8'));
  assert.deepEqual(resolve(p, staticOp.path).prop.v, [600, 900, 0]);
  assert.equal(p.comps[0].layers[0].enabled, true);
});
