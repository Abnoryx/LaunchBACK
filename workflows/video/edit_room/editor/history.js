// Undo/redo history over ops.js with a debounced db snapshot.
// Plain ES module (browser + node). `save(snapshot)` is injected by the caller.
// An undo entry holds one or more ops: begin()/end() group a gesture (a pinch emits Position, Scale and Rotation; a
// drag may emit separated X/Y) into one entry. Outside a group, a setAt merges only into the LAST entry when that entry is
// a single op on the same path and t within the window (a scrub). Inside a group, a setAt replaces the group's op on its
// path only when it is that path's latest op in the group and has the same t. Either way the saved op list replays to
// exactly the live project.
// snapshot() = {base, ops, cursor, sizes}: ops flat (what apply_edits.mjs replays: ops.slice(0, cursor)), cursor counted
// in ops, sizes = ops per entry (restore regroups with it; without it each op is its own entry).
import { applyOp } from './ops.js';

const SAVE_DEBOUNCE_MS = 400;
const MERGE_WINDOW_MS = 600;
const key = (o) => JSON.stringify(o);

export class History {
  constructor(project, base, save) {
    this.project = project;
    this.base = base;
    this.save = save;
    this.entries = []; // {ops, invs}; invs are filled when the entry is applied
    this.cursor = 0;   // in entries
    this._last = null; // {at, key} of the newest ungrouped do()
    this._open = false;
    this._group = null; // {e, last: Map(path key -> op index)} while a group is open and has ops
    this._timer = null;
  }

  get canUndo() { return this.cursor > 0; }
  get canRedo() { return this.cursor < this.entries.length; }

  begin() { this._open = true; this._group = null; this._last = null; }
  end() { this._open = false; this._group = null; this._last = null; }

  do(op) {
    this.entries.length = this.cursor; // drop redo tail
    const now = Date.now();
    const k = op.op === 'setAt' ? key([op.path, op.t]) : null;
    if (this._open) {
      const g = this._group, pk = key(op.path);
      const i = g ? g.last.get(pk) : undefined;
      if (k && i !== undefined && g.e.ops[i].op === 'setAt' && g.e.ops[i].t === op.t) {
        applyOp(this.project, op);
        g.e.ops[i] = op; // first inverse kept
      } else {
        const inv = applyOp(this.project, op);
        if (!g) { this._group = { e: { ops: [], invs: [] }, last: new Map() }; this.entries.push(this._group.e); this.cursor++; }
        const e = this._group.e;
        e.ops.push(op); e.invs.push(inv);
        this._group.last.set(pk, e.ops.length - 1);
      }
    } else {
      const last = this._last, e = this.entries[this.cursor - 1];
      if (k && last && last.key === k && now - last.at <= MERGE_WINDOW_MS && e && e.ops.length === 1) {
        applyOp(this.project, op);
        e.ops[0] = op; // latest forward op, first inverse kept
      } else {
        this.entries.push({ ops: [op], invs: [applyOp(this.project, op)] });
        this.cursor++;
      }
      this._last = { at: now, key: k };
    }
    this._schedule();
  }

  undo() {
    if (!this.canUndo) return false;
    this.end();
    const e = this.entries[--this.cursor];
    for (let i = e.invs.length - 1; i >= 0; i--) applyOp(this.project, e.invs[i]);
    this._schedule();
    return true;
  }

  redo() {
    if (!this.canRedo) return false;
    this.end();
    const e = this.entries[this.cursor++];
    e.invs = e.ops.map((op) => applyOp(this.project, op));
    this._schedule();
    return true;
  }

  snapshot() {
    return {
      base: this.base,
      ops: this.entries.flatMap((e) => e.ops),
      cursor: this.entries.slice(0, this.cursor).reduce((n, e) => n + e.ops.length, 0),
      sizes: this.entries.map((e) => e.ops.length),
    };
  }

  _schedule() {
    clearTimeout(this._timer);
    this._timer = setTimeout(() => { this._timer = null; this.save(this.snapshot()); }, SAVE_DEBOUNCE_MS);
  }

  static restore(project, saved, base, save) {
    if (!saved || saved.base !== base) return { stale: true };
    try { // dry run on a clone so a bad saved op cannot half-mutate the project
      const probe = structuredClone(project);
      saved.ops.slice(0, saved.cursor).forEach((op) => applyOp(probe, op));
    } catch { return { stale: true }; }
    // regroup by sizes when they fit the ops and the cursor falls on an entry boundary; else one entry per op
    let sizes = saved.ops.map(() => 1);
    const s = saved.sizes;
    if (Array.isArray(s) && s.every((n) => n > 0) && s.reduce((a, b) => a + b, 0) === saved.ops.length) {
      let n = 0; const bounds = [0, ...s.map((x) => (n += x))];
      if (bounds.includes(saved.cursor)) sizes = s;
    }
    const h = new History(project, base, save);
    let at = 0;
    for (const n of sizes) {
      const ops = saved.ops.slice(at, at + n);
      const done = at + n <= saved.cursor;
      h.entries.push({ ops, invs: done ? ops.map((op) => applyOp(project, op)) : [] });
      if (done) h.cursor++;
      at += n;
    }
    return h;
  }
}
