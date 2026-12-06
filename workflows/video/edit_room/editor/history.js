// Undo/redo history over ops.js with a debounced db snapshot.
// Plain ES module (browser + node). `save(snapshot)` is injected by the caller.
import { applyOp } from './ops.js';

const SAVE_DEBOUNCE_MS = 400;
const MERGE_WINDOW_MS = 600;
const key = (path) => JSON.stringify(path);

export class History {
  constructor(project, base, save) {
    this.project = project;
    this.base = base;
    this.save = save;
    this.entries = []; // {op, inv}; inv is null until the op has been applied
    this.cursor = 0;
    this._recent = new Map(); // setAt key -> {at, idx} of this burst (a gesture may interleave paths), cleared by undo/redo
    this._timer = null;
  }

  get canUndo() { return this.cursor > 0; }
  get canRedo() { return this.cursor < this.entries.length; }

  do(op) {
    this.entries.length = this.cursor; // drop redo tail
    const now = Date.now();
    const k = op.op === 'setAt' ? key([op.path, op.t]) : null;
    if (!k) this._recent.clear();
    const hit = k && this._recent.get(k);
    if (hit && now - hit.at <= MERGE_WINDOW_MS && hit.idx < this.cursor) {
      applyOp(this.project, op);
      this.entries[hit.idx].op = op; // latest forward op, first inverse kept
      hit.at = now;
    } else {
      this.entries.push({ op, inv: applyOp(this.project, op) });
      if (k) this._recent.set(k, { at: now, idx: this.cursor });
      this.cursor++;
    }
    this._schedule();
  }

  undo() {
    if (!this.canUndo) return false;
    applyOp(this.project, this.entries[--this.cursor].inv);
    this._recent.clear();
    this._schedule();
    return true;
  }

  redo() {
    if (!this.canRedo) return false;
    const e = this.entries[this.cursor++];
    e.inv = applyOp(this.project, e.op);
    this._recent.clear();
    this._schedule();
    return true;
  }

  snapshot() {
    return { base: this.base, ops: this.entries.map((e) => e.op), cursor: this.cursor };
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
    const h = new History(project, base, save);
    saved.ops.forEach((op, i) => {
      h.entries.push({ op, inv: i < saved.cursor ? applyOp(project, op) : null });
    });
    h.cursor = saved.cursor;
    return h;
  }
}
