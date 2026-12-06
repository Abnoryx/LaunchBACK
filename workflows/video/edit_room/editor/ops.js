// Edit ops over the engine's project JSON (comps -> layers -> property trees). Plain ES module, shared by the browser and node.
// Path: {comp: <comp id>, layer: <layer.i>, prop?: [<match name>, ...]} (match names walked through `c`).
const EPS = 1e-4;
const BEZIER = 6613;
const clone = (o) => JSON.parse(JSON.stringify(o));

export function resolve(project, path) {
  const bad = () => new Error('bad path: ' + JSON.stringify(path));
  const comp = (project.comps || []).find((c) => c.id === path.comp);
  const layer = comp && comp.layers.find((L) => L.i === path.layer);
  if (!layer) throw bad();
  let prop = null;
  if (path.prop) {
    let kids = layer.props;
    for (const m of path.prop) {
      prop = (kids || []).find((p) => p.m === m);
      if (!prop) throw bad();
      kids = prop.c;
    }
  }
  return { comp, layer, prop };
}

const easyEase = (v) => {
  const dim = Array.isArray(v) ? v.length : 1;
  return { in: BEZIER, out: BEZIER, ie: Array.from({ length: dim }, () => [0, 33.333]), oe: Array.from({ length: dim }, () => [0, 33.333]) };
};

function setKey(prop, t, v) {
  const hit = prop.k.find((k) => Math.abs(k.t - t) < EPS);
  if (hit) { hit.v = clone(v); return; }
  let at = 0;
  while (at < prop.k.length && prop.k[at].t < t) at++;
  const left = prop.k[at - 1];
  const ease = left && left.ie && left.oe ? { in: left.in, out: left.out, ie: left.ie, oe: left.oe } : easyEase(v);
  prop.k.splice(at, 0, { t, v: clone(v), ...clone(ease) });
}

// Applies op to project in place; returns the op that undoes it exactly.
export function applyOp(project, op) {
  const { layer, prop } = resolve(project, op.path);
  if (op.op === 'setField') {
    const had = Object.prototype.hasOwnProperty.call(layer, op.field);
    const inv = had ? { op: 'setField', path: op.path, field: op.field, v: clone(layer[op.field]) } : { op: 'setField', path: op.path, field: op.field, unset: true };
    if (op.unset) delete layer[op.field]; else layer[op.field] = clone(op.v);
    return inv;
  }
  if (op.op === 'restoreProp') {
    const snap = clone(op.prop);
    for (const k of Object.keys(prop)) delete prop[k];
    Object.assign(prop, snap);
    return { op: 'restoreProp', path: op.path, prop: op.prop };
  }
  if (!prop) throw new Error('bad path: ' + JSON.stringify(op.path));
  const inv = { op: 'restoreProp', path: op.path, prop: clone(prop) };
  if (op.op === 'setAt') {
    if (prop.k) setKey(prop, op.t, op.v); else prop.v = clone(op.v);
  } else if (op.op === 'setExpr') {
    if (op.x) prop.x = op.x; else delete prop.x;
  } else throw new Error('unknown op: ' + op.op);
  return inv;
}
