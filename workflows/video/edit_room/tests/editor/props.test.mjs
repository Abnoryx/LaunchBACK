import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scrubValue, scrubStep, hasKeyAt, isColorProp, isTextDoc, rgbToHex, hexToRgb, BLEND } from '../../editor/props.js';

test('scrubValue: 1 unit/px, x10 with the modifier, per component', () => {
  assert.equal(scrubValue(5, 3, false), 8);
  assert.equal(scrubValue(5, 3, true), 35);
  assert.deepEqual(scrubValue([1, 2, 3], -2, false), [-1, 0, 1]);
  assert.deepEqual(scrubValue([1, 2], 2, true), [21, 22]);
});
test('hasKeyAt / prop kinds', () => {
  assert.ok(hasKeyAt({ k: [{ t: 0, v: 1 }, { t: 1, v: 2 }] }, 1));
  assert.ok(!hasKeyAt({ k: [{ t: 0, v: 1 }] }, 0.5));
  assert.ok(!hasKeyAt({ v: 1 }, 0));
  assert.ok(isColorProp({ m: 'ADBE Fill Color', v: [1, 0, 0] }));
  assert.ok(!isColorProp({ m: 'ADBE Position', v: [1, 0, 0] }));
  assert.ok(isTextDoc({ text: 'A', font: 'x' }) && !isTextDoc([1]));
});
test('colour hex round trip, blend names', () => {
  assert.equal(rgbToHex([1, 0, 0.5]), '#ff0080');
  assert.deepEqual(hexToRgb('#ff0000'), [1, 0, 0]);
  assert.equal(BLEND.normal, 5212);
});
test('scrubStep: toggling x10 mid-drag is continuous', () => {
  let v = 10;
  v = scrubStep(v, 4, false); v = scrubStep(v, 2, true); v = scrubStep(v, 3, false);
  assert.equal(v, 10 + 4 + 20 + 3);
  assert.deepEqual(scrubStep([1, 2], 1, true), [11, 12]);
});
test('isColorProp rejects out-of-range and keyless-safe', () => {
  assert.ok(!isColorProp({ m: 'ADBE Fill Color', v: [255, 0, 0] }));
  assert.ok(!isColorProp({ m: 'ADBE Fill Color', k: [] }));
  assert.ok(isColorProp({ m: 'ADBE Fill Color', k: [{ t: 0, v: [1, 0, 0, 1] }] }));
});
