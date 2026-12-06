import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gestureCore, gestureMachine } from '../../editor/gestures.js';

const P = (id, x, y) => ({ id, x, y });
const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-9, `${msg}: ${a} vs ${b}`);

test('gestureCore: one pointer is a drag', () => {
  assert.deepEqual(gestureCore([P(1, 10, 10)], [P(1, 40, -5)]), { kind: 'drag', dx: 30, dy: -15, scale: 1, rot: 0 });
});

test('gestureCore: two pointers spreading 2x is a pinch with scale 2', () => {
  const g = gestureCore([P(1, 100, 100), P(2, 200, 100)], [P(1, 50, 100), P(2, 250, 100)]);
  assert.equal(g.kind, 'pinch');
  near(g.scale, 2, 'scale'); near(g.dx, 0, 'dx'); near(g.dy, 0, 'dy'); near(g.rot, 0, 'rot');
});

test('gestureCore: twist and centroid move; pointers matched by id, not order', () => {
  const g = gestureCore([P(1, 0, 0), P(2, 100, 0)], [P(2, 60, 60), P(1, 60, -40)]);
  near(g.rot, 90, 'rot (clockwise on screen, like AE Rotation)'); near(g.scale, 1, 'scale');
  near(g.dx, 10, 'dx'); near(g.dy, 10, 'dy');
});

// a recorder standing in for the editor: what it would hand to dragToOps / the view
function rig(onLayer) {
  const log = [];
  const m = gestureMachine({
    hit: (p) => onLayer(p),
    tap: (p) => log.push(['tap', p.x, p.y]),
    dragStart: (p) => log.push(['dragStart', p.x, p.y]),
    drag: (g, step) => log.push(['drag', g, step]),
    dragEnd: (g) => log.push(['dragEnd', g]),
    viewPinch: (g, step) => log.push(['viewPinch', g, step]),
  });
  return { m, log, kinds: () => log.map((e) => e[0]) };
}

test('tap: under 8 px and under 300 ms', () => {
  const a = rig(() => true);
  a.m.down(P(1, 10, 10), 0); a.m.move(P(1, 15, 13), 50); a.m.up(P(1, 15, 13), 200);
  assert.deepEqual(a.kinds(), ['tap']);
  const slow = rig(() => true);
  slow.m.down(P(1, 10, 10), 0); slow.m.up(P(1, 10, 10), 400);
  assert.deepEqual(slow.kinds(), []);
});

test('one finger on the layer drags it; step deltas add up to the whole drag', () => {
  const a = rig(() => true);
  a.m.down(P(1, 10, 10), 0); a.m.move(P(1, 30, 10), 20); a.m.move(P(1, 60, 20), 40); a.m.up(P(1, 60, 20), 60);
  assert.deepEqual(a.kinds(), ['dragStart', 'drag', 'drag', 'dragEnd']);
  const steps = a.log.filter((e) => e[0] === 'drag').map((e) => e[2]);
  assert.deepEqual([steps[0].dx + steps[1].dx, steps[0].dy + steps[1].dy], [50, 10]);
  assert.deepEqual(a.log.at(-1)[1], { kind: 'drag', dx: 50, dy: 10, scale: 1, rot: 0 });
});

test('two fingers on the layer pinch it', () => {
  const a = rig(() => true);
  a.m.down(P(1, 100, 100), 0); a.m.down(P(2, 200, 100), 10);
  a.m.move(P(1, 50, 100), 30); a.m.move(P(2, 250, 100), 40);
  a.m.up(P(1, 50, 100), 50); a.m.up(P(2, 250, 100), 60);
  const drags = a.log.filter((e) => e[0] === 'drag');
  near(drags.at(-1)[1].scale, 2, 'scale');
  near(drags.reduce((s, e) => s * e[2].scale, 1), 2, 'steps multiply to the whole pinch');
  assert.equal(a.kinds().at(-1), 'dragEnd');
  assert.ok(!a.kinds().includes('viewPinch'));
});

test('two fingers starting on empty canvas zoom the view only; no layer op is emitted (Review Focus 5)', () => {
  const ops = [];
  const log = [];
  const m = gestureMachine({
    hit: () => false,
    tap: () => log.push('tap'),
    dragStart: () => log.push('dragStart'),
    drag: (g, step) => ops.push({ op: 'setAt', step }),   // the editor would call dragToOps here
    dragEnd: () => log.push('dragEnd'),
    viewPinch: (g) => log.push(['viewPinch', g.scale]),
  });
  m.down(P(1, 100, 100), 0); m.down(P(2, 200, 100), 10);
  m.move(P(1, 50, 100), 30); m.move(P(2, 250, 100), 40);
  m.up(P(1, 50, 100), 50); m.up(P(2, 250, 100), 60);
  assert.deepEqual(ops, []);
  assert.ok(log.length >= 1 && log.every((e) => e[0] === 'viewPinch'), JSON.stringify(log));
  near(log.at(-1)[1], 2, 'view scale');
});

test('one finger on empty canvas neither drags nor pans; a quick touch there is still a tap (deselect)', () => {
  const a = rig(() => false);
  a.m.down(P(1, 10, 10), 0); a.m.move(P(1, 80, 10), 30); a.m.up(P(1, 80, 10), 60);
  assert.deepEqual(a.kinds(), []);
  a.m.down(P(1, 10, 10), 100); a.m.up(P(1, 10, 10), 150);
  assert.deepEqual(a.kinds(), ['tap']);
});
