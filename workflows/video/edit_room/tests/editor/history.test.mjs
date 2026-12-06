import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { History } from '../../editor/history.js';
import { applyOp } from '../../editor/ops.js';

const here = dirname(fileURLToPath(import.meta.url));
const load = () => JSON.parse(readFileSync(join(here, '../fixtures/mini_project.json'), 'utf8'));
const POS = ['ADBE Transform Group', 'ADBE Position'];
const posOp = (v, layer = 0) => ({ op: 'setAt', path: { comp: 1, layer, prop: POS }, t: 0.5, v });
const fieldOp = (v) => ({ op: 'setField', path: { comp: 1, layer: 0 }, field: 'enabled', v });
const J = (p) => JSON.stringify(p);

test('do/undo/redo restore exact JSON', () => {
  const p = load(); const orig = J(p);
  const h = new History(p, 'b1', () => {});
  h.do(fieldOp(false));
  const afterField = J(p);
  h.do(posOp([1, 2, 0], 1));
  const afterBoth = J(p);
  assert.ok(h.canUndo && !h.canRedo);
  assert.ok(h.undo()); assert.equal(J(p), afterField);
  assert.ok(h.undo()); assert.equal(J(p), orig);
  assert.equal(h.undo(), false);
  assert.ok(h.redo()); assert.ok(h.redo());
  assert.equal(J(p), afterBoth);
  assert.equal(h.redo(), false);
});

test('new do drops redo tail', () => {
  const p = load();
  const h = new History(p, 'b1', () => {});
  h.do(fieldOp(false));
  h.undo();
  assert.ok(h.canRedo);
  h.do(posOp([5, 5, 0]));
  assert.equal(h.canRedo, false);
  assert.equal(h.snapshot().ops.length, 1);
});

test('rapid setAt on one path merges into one undo step', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  try {
    const p = load(); const orig = J(p);
    const h = new History(p, 'b1', () => {});
    for (let i = 1; i <= 10; i++) { h.do(posOp([i, i, 0])); mock.timers.tick(50); }
    assert.equal(h.snapshot().ops.length, 1);
    assert.deepEqual(h.snapshot().ops[0].v, [10, 10, 0]);
    h.undo();
    assert.equal(J(p), orig);
    assert.equal(h.canUndo, false);
    h.redo();
    assert.deepEqual(h.snapshot().ops[0].v, [10, 10, 0]);
  } finally { mock.timers.reset(); }
});

// replays saved ops onto a fresh fixture exactly as apply_edits.mjs does
const replay = (snap) => { const p = load(); snap.ops.slice(0, snap.cursor).forEach((op) => applyOp(p, op)); return J(p); };

test('one prop edited at two times inside the window: saved ops replay to the live project and undo is exact', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  try {
    const p = load(); const orig = J(p);
    const h = new History(p, 'b1', () => {});
    const at = (t, v) => ({ op: 'setAt', path: { comp: 1, layer: 0, prop: POS }, t, v });   // red's Position is static
    h.do(at(0.25, [1, 1, 0])); const s1 = J(p); mock.timers.tick(50);
    h.do(at(0.75, [2, 2, 0])); const s2 = J(p); mock.timers.tick(50);
    h.do(at(0.25, [3, 3, 0])); mock.timers.tick(50);
    assert.equal(replay(h.snapshot()), J(p));
    h.undo(); assert.equal(J(p), s2);
    h.undo(); assert.equal(J(p), s1);
    h.undo(); assert.equal(J(p), orig);
  } finally { mock.timers.reset(); }
});

test('begin/end groups a gesture into one undo step; saved ops keep every path and replay identically', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  try {
    const p = load(); const orig = J(p);
    const h = new History(p, 'b1', () => {});
    h.begin();
    for (let i = 1; i <= 5; i++) { h.do(posOp([i, i, 0], 0)); h.do(posOp([i, -i, 0], 1)); mock.timers.tick(50); }
    h.end();
    const s = h.snapshot();
    assert.equal(h.cursor, 1);
    assert.deepEqual(s.ops.map((o) => o.v), [[5, 5, 0], [5, -5, 0]]);
    assert.equal(s.cursor, 2); assert.deepEqual(s.sizes, [2]);
    assert.equal(replay(s), J(p));
    h.do(posOp([7, 7, 0], 0));   // after end(): a new entry, not merged into the gesture
    assert.equal(h.cursor, 2);
    h.undo(); h.undo(); assert.equal(J(p), orig);
    h.redo(); assert.equal(replay(h.snapshot()), J(p));
  } finally { mock.timers.reset(); }
});

test('restore keeps gesture groups (sizes): one undo reverts the whole gesture', () => {
  const p = load();
  const h = new History(p, 'b1', () => {});
  h.do(fieldOp(false));
  h.begin(); h.do(posOp([1, 1, 0], 0)); h.do(posOp([2, 2, 0], 1)); h.end();
  const afterField = (() => { const q = load(); applyOp(q, fieldOp(false)); return J(q); })();
  const p2 = load();
  const r = History.restore(p2, JSON.parse(JSON.stringify(h.snapshot())), 'b1', () => {});
  assert.equal(J(p2), J(p));
  assert.equal(r.cursor, 2);
  r.undo(); assert.equal(J(p2), afterField);
});

test('setAt does not merge across paths or after the window', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  try {
    const h = new History(load(), 'b1', () => {});
    h.do(posOp([1, 1, 0], 0)); h.do(posOp([2, 2, 0], 1));
    mock.timers.tick(700); h.do(posOp([3, 3, 0], 1));
    assert.equal(h.snapshot().ops.length, 3);
  } finally { mock.timers.reset(); }
});

test('restore replays to cursor and keeps redo tail', () => {
  const p = load();
  const h = new History(p, 'b1', () => {});
  h.do(fieldOp(false)); h.do(posOp([9, 9, 0], 1)); h.undo();
  const saved = JSON.parse(JSON.stringify(h.snapshot()));
  const expected = J(p);
  const p2 = load();
  const r = History.restore(p2, saved, 'b1', () => {});
  assert.equal(J(p2), expected);
  assert.ok(r.canUndo && r.canRedo);
  r.redo(); h.redo(); assert.equal(J(p2), J(p));
  r.undo(); r.undo(); assert.equal(J(p2), J(load()));
});

test('stale base returns {stale:true} and leaves project untouched', () => {
  const p = load(); const orig = J(p);
  const saved = { base: 'old', ops: [fieldOp(false)], cursor: 1 };
  assert.deepEqual(History.restore(p, saved, 'new', () => {}), { stale: true });
  assert.equal(J(p), orig);
});

test('save is called once, debounced, after a burst', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  try {
    const calls = [];
    const h = new History(load(), 'b1', (s) => calls.push(s));
    for (let i = 0; i < 5; i++) { h.do(posOp([i, 0, 0])); mock.timers.tick(100); }
    assert.equal(calls.length, 0);
    mock.timers.tick(400);
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0], { base: 'b1', ops: [posOp([4, 0, 0])], cursor: 1, sizes: [1] });
  } finally { mock.timers.reset(); }
});

test('rapid setAt on one path at different t stays two entries and restores both keys', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  try {
    const p = load();
    const h = new History(p, 'b1', () => {});
    const at = (t, v) => ({ op: 'setAt', path: { comp: 1, layer: 1, prop: POS }, t, v });
    h.do(at(0.25, [1, 1, 0])); mock.timers.tick(50); h.do(at(0.75, [2, 2, 0]));
    assert.equal(h.snapshot().ops.length, 2);
    const p2 = load();
    History.restore(p2, JSON.parse(JSON.stringify(h.snapshot())), 'b1', () => {});
    assert.equal(J(p2), J(p));
  } finally { mock.timers.reset(); }
});

test('restore with a throwing op returns stale and leaves project untouched', () => {
  const p = load(); const orig = J(p);
  const bad = { op: 'setField', path: { comp: 99, layer: 0 }, field: 'enabled', v: false };
  const saved = { base: 'b1', ops: [fieldOp(false), bad], cursor: 2 };
  assert.deepEqual(History.restore(p, saved, 'b1', () => {}), { stale: true });
  assert.equal(J(p), orig);
});
