// Small interpreter for After Effects expressions the classifier in anim.js does not know: assignments, if / else, ternary,
// arrays with AE's vector arithmetic, Math.*, and the AE globals listed in `scope` below. compileExpr returns
// run(env) -> value, or null when the source uses anything else (the property is then left at its key value, as before).
const isArr = Array.isArray;
const TOK = /\s+|\/\/[^\r\n]*|\/\*[\s\S]*?\*\/|(\d+\.?\d*(?:e[-+]?\d+)?|\.\d+)|("[^"]*"|'[^']*')|([A-Za-z_$][\w$]*)|(\+\+|--|[-+*\/%]=|===|!==|[=!<>]=|&&|\|\||[-+*\/%<>=!?:;,.(){}\[\]])/gy;

const bin = (f) => { const g = (a, b) => (isArr(a) || isArr(b)
  ? Array.from({ length: Math.max(isArr(a) ? a.length : 0, isArr(b) ? b.length : 0) }, (_, i) => g(isArr(a) ? a[i] ?? 0 : a, isArr(b) ? b[i] ?? 0 : b)) : f(a, b)); return g; };
// AE: vector +- vector goes element by element (the shorter one padded with 0); number +- vector only touches the first element
const addsub = (f) => (a, b) => (isArr(a) === isArr(b) ? bin(f)(a, b) : isArr(a) ? a.map((v, i) => (i ? v : f(v, b))) : b.map((v, i) => f(i ? 0 : a, v)));
const OPS = { '+': addsub((a, b) => a + b), '-': addsub((a, b) => a - b), '*': bin((a, b) => a * b), '/': bin((a, b) => a / b), '%': bin((a, b) => a % b),
  '<': (a, b) => a < b, '>': (a, b) => a > b, '<=': (a, b) => a <= b, '>=': (a, b) => a >= b, '==': (a, b) => a == b, '===': (a, b) => a === b, // eslint-disable-line eqeqeq
  '!=': (a, b) => a != b, '!==': (a, b) => a !== b }; // eslint-disable-line eqeqeq
const PREC = [['||'], ['&&'], ['==', '===', '!=', '!=='], ['<', '>', '<=', '>='], ['+', '-'], ['*', '/', '%']];
export const GLOBALS = new Set(['time', 'value', 'index', 'inPoint', 'outPoint', 'startTime', 'Math', 'thisComp', 'effect', 'wiggle', 'random', 'seedRandom',
  'posterizeTime', 'linear', 'clamp', 'degreesToRadians', 'radiansToDegrees', 'timeRemap', 'true', 'false']);

function tokenize(s) {
  const out = []; let nl = false; TOK.lastIndex = 0;
  while (TOK.lastIndex < s.length) {
    const m = TOK.exec(s); if (!m) throw new Error('token');
    if (m[1] != null) out.push({ k: 'n', v: +m[1], nl }); else if (m[2] != null) out.push({ k: 's', v: m[2].slice(1, -1), nl });
    else if (m[3] != null) out.push({ k: 'i', v: m[3], nl }); else if (m[4] != null) out.push({ k: 'p', v: m[4], nl });
    else { nl = nl || /[\r\n]/.test(m[0]); continue; }
    nl = false;
  }
  return out;
}

export function compileExpr(src) {
  try {
    const T = tokenize(src); let p = 0;
    const vars = new Set(), used = new Set();
    const is = (v) => T[p] && T[p].k === 'p' && T[p].v === v, kw = (v) => T[p] && T[p].k === 'i' && T[p].v === v;
    const eat = (v) => { if (!is(v)) throw new Error('expected ' + v); p++; };
    const list = (end) => { const a = []; while (!is(end)) { a.push(expr()); if (!is(end)) eat(','); } p++; return a; };
    function primary() {
      const t = T[p++]; if (!t) throw new Error('end');
      let n;
      if (t.k === 'n' || t.k === 's') n = () => t.v;
      else if (t.k === 'i') { if (/^(function|while|for|return|new|do|switch|try|this)$/.test(t.v)) throw new Error(t.v); used.add(t.v); n = (e) => e[t.v]; n.name_ = t.v; }
      else if (t.v === '(') { n = expr(); eat(')'); const f = n; n = (e) => f(e); }
      else if (t.v === '[') { const a = list(']'); n = (e) => a.map((f) => f(e)); }
      else throw new Error('unexpected ' + t.v);
      for (;;) {
        const o = n;
        if (is('.')) { p++; const key = T[p++].v; if (key === 'transform') throw new Error(key); n = (e) => { const b = o(e); return typeof b[key] === 'function' ? b[key].bind(b) : b[key]; }; }
        else if (is('[') && !T[p].nl) { p++; const i = expr(); eat(']'); n = (e) => o(e)[i(e)]; }
        else if (is('(') && !T[p].nl) { p++; const a = list(')'); n = (e) => o(e)(...a.map((f) => f(e))); }
        else return n;
      }
    }
    function unary() {
      if (is('-')) { p++; const f = unary(); return (e) => OPS['*'](f(e), -1); }
      if (is('+')) { p++; return unary(); }
      if (is('!')) { p++; const f = unary(); return (e) => !f(e); }
      return primary();
    }
    function level(l) {
      if (l === PREC.length) return unary();
      let a = level(l + 1);
      while (T[p]?.k === 'p' && PREC[l].includes(T[p].v)) {
        const op = T[p++].v, x = a, y = level(l + 1);
        a = op === '&&' ? (e) => x(e) && y(e) : op === '||' ? (e) => x(e) || y(e) : (e) => OPS[op](x(e), y(e));
      }
      return a;
    }
    function expr() {
      const a = level(0);
      if (is('?')) { p++; const x = expr(); eat(':'); const y = expr(); return (e) => (a(e) ? x(e) : y(e)); }
      if (T[p]?.k === 'p' && ['=', '+=', '-=', '*=', '/=', '++', '--'].includes(T[p].v)) {
        const nm = a.name_, op = T[p++].v; if (!nm) throw new Error('assign');
        vars.add(nm);
        if (op === '++' || op === '--') return (e) => (e[nm] = OPS[op[0]](e[nm], 1));
        const r = expr();
        return op === '=' ? (e) => (e[nm] = r(e)) : (e) => (e[nm] = OPS[op[0]](e[nm], r(e)));
      }
      return a;
    }
    function stmt() {
      if (is(';')) { p++; return null; }
      if (is('{')) { p++; const b = []; while (!is('}')) { const s = stmt(); if (s) b.push(s); } p++; return block(b); }
      if (kw('if')) {
        p++; eat('('); const c = expr(); eat(')'); const a = stmt(); let b = null;
        if (is(';')) p++;
        if (kw('else')) { p++; b = stmt(); }
        return (e, prev) => { const s = c(e) ? a : b; return s ? s(e, prev) : prev; };
      }
      if (kw('var') || kw('let') || kw('const')) p++;
      const f = expr();
      if (is(';')) p++; else if (T[p] && !is('}') && !T[p].nl) throw new Error('statement end');
      return (e) => f(e);
    }
    const block = (b) => (e, prev) => b.reduce((r, s) => s(e, r), prev);
    const body = []; while (p < T.length) { const s = stmt(); if (s) body.push(s); }
    for (const u of used) if (!vars.has(u) && !GLOBALS.has(u)) return null;
    const run = block(body);
    return (env) => run(env, undefined);
  } catch { return null; }
}
