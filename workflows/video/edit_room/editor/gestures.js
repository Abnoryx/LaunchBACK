// Pointer gestures on the editor canvas -> tap / layer drag+pinch / view pinch. Points are {id, x, y} in CSS px relative
// to the element's box (the caller scales to comp px: x * comp.w / el.clientWidth).
// Handlers: hit(p) -> is the first finger on the selected layer?; tap(p); dragStart(p); drag(g, step); dragEnd(g);
// viewPinch(g, step). g = gestureCore since the set of fingers last changed, step = since the previous event (feed
// step to dragToOps on every move: steps add up / multiply to g).
// Rules: tap = one finger, < 8 px movement and < 300 ms. A gesture whose first finger lands on the layer transforms it
// (one finger drags, two pinch/twist); one that starts on empty canvas never touches the layer: two fingers zoom/pan the
// view (viewPinch), one finger does nothing (Review Focus 5).

const TAP_PX = 8, TAP_MS = 300;

// pure: pointers at the start vs now (matched by id) -> {kind, dx, dy, scale, rot}; rot in degrees, clockwise on screen
export function gestureCore(start, now) {
  const pts = start.map((a) => [a, now.find((b) => b.id === a.id)]).filter(([, b]) => b).slice(0, 2);
  if (pts.length < 2) {
    const [a, b] = pts[0] || [{ x: 0, y: 0 }, { x: 0, y: 0 }];
    return { kind: 'drag', dx: b.x - a.x, dy: b.y - a.y, scale: 1, rot: 0 };
  }
  const [[a0, a1], [b0, b1]] = pts;
  const d0 = Math.hypot(b0.x - a0.x, b0.y - a0.y), d1 = Math.hypot(b1.x - a1.x, b1.y - a1.y);
  let rot = (Math.atan2(b1.y - a1.y, b1.x - a1.x) - Math.atan2(b0.y - a0.y, b0.x - a0.x)) * 180 / Math.PI;
  rot = ((rot + 540) % 360) - 180;
  return { kind: 'pinch', dx: (a1.x + b1.x - a0.x - b0.x) / 2, dy: (a1.y + b1.y - a0.y - b0.y) / 2, scale: d0 > 0 ? d1 / d0 : 1, rot };
}

// pure state machine (times passed in), wired to DOM events by attachGestures
export function gestureMachine(h) {
  const pts = new Map();
  let base = [], prev = [], mode = null, onLayer = false, first = null, t0 = 0, multi = false, far = false;
  const snap = () => [...pts.values()].map((p) => ({ id: p.id, x: p.x, y: p.y }));
  const rebase = () => { base = snap(); prev = base; };
  const begin = (m) => { mode = m; if (m === 'layer') h.dragStart?.(first); };
  const end = (p, time, canTap) => {
    if (!pts.has(p.id)) return;
    const g = gestureCore(base, snap());
    pts.delete(p.id);
    if (pts.size) { rebase(); return; }   // the remaining finger carries on from here
    if (mode === 'layer') h.dragEnd?.(g);
    else if (canTap && mode === null && !multi && !far && time - t0 < TAP_MS) h.tap?.(first);
    mode = null;
  };
  return {
    down(p, time) {
      if (!pts.size) { first = p; t0 = time; multi = false; far = false; mode = null; onLayer = !!h.hit?.(p); }
      else multi = true;
      pts.set(p.id, p);
      if (pts.size >= 2 && (mode === null || mode === 'none')) begin(onLayer ? 'layer' : 'view');
      rebase();
    },
    move(p) {
      if (!pts.has(p.id)) return;
      pts.set(p.id, p);
      if (!far && Math.hypot(p.x - first.x, p.y - first.y) >= TAP_PX) far = true;
      if (mode === null) { if (!far) return; begin(onLayer ? 'layer' : 'none'); }
      const now = snap(), g = gestureCore(base, now), step = gestureCore(prev, now);
      prev = now;
      if (mode === 'layer') h.drag?.(g, step);
      else if (mode === 'view') h.viewPinch?.(g, step);
    },
    up(p, time) { end(p, time, true); },
    cancel(p, time) { end(p, time, false); },
  };
}

// browser: wires pointer events on el (touch-action none, pointer capture); returns a detach function
export function attachGestures(el, h) {
  el.style.touchAction = 'none';
  const m = gestureMachine(h);
  const pt = (e) => { const r = el.getBoundingClientRect(); return { id: e.pointerId, x: e.clientX - r.left, y: e.clientY - r.top }; };
  const on = {
    pointerdown: (e) => { if (e.pointerType === 'mouse' && e.button !== 0) return; el.setPointerCapture(e.pointerId); m.down(pt(e), e.timeStamp); },
    pointermove: (e) => m.move(pt(e), e.timeStamp),
    pointerup: (e) => m.up(pt(e), e.timeStamp),
    pointercancel: (e) => m.cancel(pt(e), e.timeStamp),
    lostpointercapture: (e) => m.cancel(pt(e), e.timeStamp),   // after pointerup this is a no-op (pointer already gone)
  };
  for (const [k, f] of Object.entries(on)) el.addEventListener(k, f);
  return () => { for (const [k, f] of Object.entries(on)) el.removeEventListener(k, f); };
}
