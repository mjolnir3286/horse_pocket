/**
 * The Standard / Scientific calculator's expression parser. No `eval`: a small recursive descent parser.
 * Precedence, low to high: + −, × ÷, unary minus, ^ (right to left), postfix ² % !.
 */
export interface EvalOptions {
  /** Trigonometry in degrees (true) or radians. */
  degrees: boolean;
  /** The last result, for ANS. */
  ans: number;
  /** The value of x, for graphing. Without it, x is not a valid name, as on the Standard keypad. */
  x?: number;
}

export type EvalResult = { ok: true; value: number } | { ok: false; error: string };

const BAD = 'Check the expression.';
const ZERO = "Can't divide by zero.";
const RANGE = 'Out of range.';
export const MAX_EXPRESSION = 200;

type Token = { t: 'num'; v: number } | { t: 'name'; v: string } | { t: 'op'; v: string };

function tokenize(input: string): Token[] {
  const src = input.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/√/g, 'sqrt').replace(/∛/g, 'cbrt');
  const out: Token[] = [];
  const re = /\s*(?:((?:\d+(?:\.\d*)?|\.\d+)(?:E[+-]?\d+)?)|(ANS|asin|acos|atan|sin|cos|tan|sqrt|cbrt|ln|log|π|pi|e|x)|([+\-*/^()%!²]))/y;
  let at = 0;
  const trimmed = src.trimEnd();
  while (at < trimmed.length) {
    re.lastIndex = at;
    const m = re.exec(trimmed);
    if (!m) throw new Error(BAD);
    at = re.lastIndex;
    if (m[1]) out.push({ t: 'num', v: Number(m[1]) });
    else if (m[2]) out.push({ t: 'name', v: m[2] });
    else out.push({ t: 'op', v: m[3] });
  }
  return out;
}

function factorial(n: number): number {
  if (!Number.isInteger(n) || n < 0 || n > 170) throw new Error(RANGE);
  let r = 1;
  for (let i = 2; i <= n; i++) r *= i;
  return r;
}

/** Removes floating point dust, so sin 180° is 0. */
const snap = (n: number) => (Math.abs(n) < 1e-12 ? 0 : n);

export function evaluate(input: string, options: EvalOptions): EvalResult {
  if (input.length > MAX_EXPRESSION) return { ok: false, error: 'Too long.' };
  try {
    const tokens = tokenize(input);
    if (tokens.length === 0) return { ok: false, error: BAD };
    let i = 0;
    const peek = () => tokens[i];
    const isOp = (v: string) => peek()?.t === 'op' && peek().v === v;
    const startsPrimary = () => {
      const k = peek();
      return !!k && (k.t !== 'op' || k.v === '(');
    };
    const toRad = (x: number) => (options.degrees ? (x * Math.PI) / 180 : x);
    const fromRad = (x: number) => (options.degrees ? (x * 180) / Math.PI : x);

    const expr = (): number => {
      let v = term();
      while (isOp('+') || isOp('-')) {
        const op = tokens[i++].v;
        const r = term();
        v = op === '+' ? v + r : v - r;
      }
      return v;
    };
    const term = (): number => {
      let v = unary();
      for (;;) {
        if (isOp('*') || isOp('/')) {
          const op = tokens[i++].v;
          const r = unary();
          if (op === '/' && r === 0) throw new Error(ZERO);
          v = op === '*' ? v * r : v / r;
        } else if (startsPrimary()) {
          v *= unary(); // implied multiplication: 2π, 3(4)
        } else return v;
      }
    };
    const unary = (): number => {
      if (isOp('-')) {
        i++;
        return -unary();
      }
      if (isOp('+')) {
        i++;
        return unary();
      }
      return power();
    };
    const power = (): number => {
      const base = postfix();
      if (!isOp('^')) return base;
      i++;
      return Math.pow(base, unary());
    };
    const postfix = (): number => {
      let v = primary();
      for (;;) {
        if (isOp('²')) v = v * v;
        else if (isOp('%')) v = v / 100;
        else if (isOp('!')) v = factorial(v);
        else return v;
        i++;
      }
    };
    const group = (): number => {
      i++; // (
      const v = expr();
      // A missing closing parenthesis at the very end is forgiven, as on pocket calculators.
      if (isOp(')')) i++;
      else if (peek()) throw new Error(BAD);
      return v;
    };
    const primary = (): number => {
      const k = peek();
      if (!k) throw new Error(BAD);
      if (k.t === 'num') {
        i++;
        return k.v;
      }
      if (k.t === 'op') {
        if (k.v === '(') return group();
        throw new Error(BAD);
      }
      i++;
      if (k.v === 'π' || k.v === 'pi') return Math.PI;
      if (k.v === 'e') return Math.E;
      if (k.v === 'ANS') return options.ans;
      if (k.v === 'x') {
        if (options.x === undefined) throw new Error(BAD);
        return options.x;
      }
      const x = isOp('(') ? group() : unary();
      switch (k.v) {
        case 'sin':
          return snap(Math.sin(toRad(x)));
        case 'cos':
          return snap(Math.cos(toRad(x)));
        case 'tan':
          if (Math.abs(Math.cos(toRad(x))) < 1e-12) throw new Error(RANGE);
          return snap(Math.tan(toRad(x)));
        case 'asin':
          return fromRad(Math.asin(x));
        case 'acos':
          return fromRad(Math.acos(x));
        case 'atan':
          return fromRad(Math.atan(x));
        case 'sqrt':
          return Math.sqrt(x);
        case 'cbrt':
          return Math.cbrt(x);
        case 'ln':
          return Math.log(x);
        default:
          return Math.log10(x);
      }
    };

    const value = expr();
    if (i !== tokens.length) return { ok: false, error: BAD };
    if (!Number.isFinite(value)) return { ok: false, error: RANGE };
    return { ok: true, value: Object.is(value, -0) ? 0 : value };
  } catch (e) {
    return { ok: false, error: e instanceof Error && [BAD, ZERO, RANGE].includes(e.message) ? e.message : BAD };
  }
}

/** A result as text that the parser can read back (no thousands separators). */
export function resultText(value: number): string {
  const s = String(Number(value.toPrecision(12)));
  return s.replace('e+', 'E').replace('e-', 'E-').replace('e', 'E');
}
