// Safe calculator: a small recursive-descent parser. No eval.
type Tok = { t: 'num'; v: number } | { t: 'id'; v: string } | { t: 'op'; v: string };

const FUNCS: Record<string, (x: number) => number> = {
  sqrt: Math.sqrt,
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  log: Math.log10,
  ln: Math.log,
  abs: Math.abs,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
  exp: Math.exp,
};
const CONSTS: Record<string, number> = { pi: Math.PI, e: Math.E };

function tokenize(src: string): Tok[] {
  const s = src
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√/g, 'sqrt')
    .replace(/,/g, '.');
  const out: Tok[] = [];
  let i = 0;
  while (i < s.length) {
    const c = s.charAt(i);
    if (/\s/.test(c)) i++;
    else if (/[0-9.]/.test(c)) {
      const m = /^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i.exec(s.slice(i));
      if (!m) throw new Error('syntax');
      out.push({ t: 'num', v: Number(m[0]) });
      i += m[0].length;
    } else if (/[a-z]/i.test(c)) {
      const m = /^[a-z]+/i.exec(s.slice(i));
      const id = (m?.[0] ?? '').toLowerCase();
      out.push({ t: 'id', v: id });
      i += id.length;
    } else if ('+-*/%^()!'.includes(c)) {
      out.push({ t: 'op', v: c });
      i++;
    } else throw new Error('syntax');
  }
  return out;
}

export function evaluate(src: string): number {
  const toks = tokenize(src);
  let p = 0;
  const peek = () => toks[p];
  const isOp = (v: string) => {
    const k = peek();
    return k?.t === 'op' && k.v === v;
  };
  const eat = (v: string) => {
    if (!isOp(v)) throw new Error('syntax');
    p++;
  };

  const expr = (): number => {
    let v = term();
    for (;;) {
      if (isOp('+')) {
        p++;
        v += term();
      } else if (isOp('-')) {
        p++;
        v -= term();
      } else return v;
    }
  };
  const term = (): number => {
    let v = unary();
    for (;;) {
      if (isOp('*')) {
        p++;
        v *= unary();
      } else if (isOp('/')) {
        p++;
        v /= unary();
      } else if (isOp('%')) {
        p++;
        v %= unary();
      } else return v;
    }
  };
  const unary = (): number => {
    if (isOp('-')) return (p++, -unary());
    if (isOp('+')) return (p++, unary());
    return power();
  };
  const power = (): number => {
    const base = postfix();
    if (isOp('^')) return (p++, Math.pow(base, unary()));
    return base;
  };
  const postfix = (): number => {
    let v = atom();
    while (isOp('!')) {
      p++;
      if (!Number.isInteger(v) || v < 0 || v > 170) throw new Error('domain');
      let f = 1;
      for (let i = 2; i <= v; i++) f *= i;
      v = f;
    }
    return v;
  };
  const atom = (): number => {
    const k = peek();
    if (!k) throw new Error('syntax');
    if (k.t === 'num') return (p++, k.v);
    if (k.t === 'id') {
      p++;
      const c = CONSTS[k.v];
      if (c !== undefined) return c;
      const f = FUNCS[k.v];
      if (!f) throw new Error('syntax');
      if (isOp('(')) {
        p++;
        const a = expr();
        eat(')');
        return f(a);
      }
      return f(postfix());
    }
    if (isOp('(')) {
      p++;
      const v = expr();
      eat(')');
      return v;
    }
    throw new Error('syntax');
  };

  if (!toks.length) throw new Error('syntax');
  const v = expr();
  if (p !== toks.length) throw new Error('syntax');
  return v;
}

/** Formats a result for display: 12 significant digits, no float noise. */
export function formatResult(n: number): string {
  if (Number.isNaN(n)) return 'Error';
  if (!Number.isFinite(n)) return n > 0 ? '∞' : '−∞';
  const r = Number(n.toPrecision(12));
  if (Math.abs(r) >= 1e15 || (Math.abs(r) > 0 && Math.abs(r) < 1e-9)) return r.toExponential(6).replace(/\.?0+e/, 'e');
  return String(r);
}
