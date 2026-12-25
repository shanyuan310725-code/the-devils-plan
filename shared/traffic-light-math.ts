export interface Rational {
  n: bigint;
  d: bigint;
}

export type EquationErrorCode =
  | 'length'
  | 'starts-with-operator'
  | 'ends-with-operator'
  | 'consecutive-operators'
  | 'leading-zero'
  | 'no-equals'
  | 'division-by-zero'
  | 'zero-power-zero'
  | 'too-large'
  | 'not-equal'
  | 'invalid-char';

export interface EquationValidationResult {
  ok: boolean;
  error?: EquationErrorCode;
  reason: string;
}

const MAX_BITS = 4096;

function absBig(x: bigint): bigint {
  return x < 0n ? -x : x;
}

function bitLength(x: bigint): number {
  const a = absBig(x);
  return a === 0n ? 0 : a.toString(2).length;
}

function gcdBig(a: bigint, b: bigint): bigint {
  let x = absBig(a);
  let y = absBig(b);
  while (y !== 0n) {
    const r = x % y;
    x = y;
    y = r;
  }
  return x === 0n ? 1n : x;
}

class EvalError extends Error {
  code: EquationErrorCode;
  constructor(code: EquationErrorCode) {
    super(code);
    this.code = code;
  }
}

function makeRational(n: bigint, d: bigint): Rational {
  if (d === 0n) throw new EvalError('division-by-zero');
  if (d < 0n) {
    n = -n;
    d = -d;
  }
  const g = gcdBig(n, d);
  const rn = n / g;
  const rd = d / g;
  if (bitLength(rn) > MAX_BITS || bitLength(rd) > MAX_BITS) {
    throw new EvalError('too-large');
  }
  return { n: rn, d: rd };
}

function isDigitChar(ch: string): boolean {
  return ch >= '0' && ch <= '9';
}

class SideParser {
  private chars: string[];
  private at: number;
  private end: number;

  constructor(chars: string[], start: number, end: number) {
    this.chars = chars;
    this.at = start;
    this.end = end;
  }

  parseSide(): Rational {
    let acc = this.parseTerm();
    while (this.at < this.end) {
      const op = this.chars[this.at];
      this.at += 1;
      const rhs = this.parseTerm();
      if (op === '+') {
        acc = makeRational(acc.n * rhs.d + rhs.n * acc.d, acc.d * rhs.d);
      } else {
        acc = makeRational(acc.n * rhs.d - rhs.n * acc.d, acc.d * rhs.d);
      }
    }
    return acc;
  }

  private parseTerm(): Rational {
    let acc: Rational = { n: this.parseFactor(), d: 1n };
    while (this.at < this.end && (this.chars[this.at] === '*' || this.chars[this.at] === '/')) {
      const op = this.chars[this.at];
      this.at += 1;
      const rhsVal = this.parseFactor();
      if (op === '*') {
        acc = makeRational(acc.n * rhsVal, acc.d);
      } else {
        if (rhsVal === 0n) throw new EvalError('division-by-zero');
        acc = makeRational(acc.n, acc.d * rhsVal);
      }
    }
    return acc;
  }

  /**
   * Right-associative exponentiation matching devilsplan.jaehan.blog:
   * 3^2^0 = 3^(2^0) = 3^1 = 3; 0^0 throws zero-power-zero; 1^100 = 1; 0^100 = 0.
   */
  private parseFactor(): bigint {
    const base = this.parseNumber();
    if (this.at < this.end && this.chars[this.at] === '^') {
      this.at += 1;
      const exp = this.parseFactor();
      if (base === 0n && exp === 0n) {
        throw new EvalError('zero-power-zero');
      }
      if (base === 0n || base === 1n) {
        return exp === 0n ? 1n : base;
      }
      if (exp === 0n) return 1n;
      if (BigInt(Math.max(1, bitLength(base) - 1)) * exp > BigInt(MAX_BITS)) {
        throw new EvalError('too-large');
      }
      const res = base ** exp;
      if (bitLength(res) > MAX_BITS) {
        throw new EvalError('too-large');
      }
      return res;
    }
    return base;
  }

  private parseNumber(): bigint {
    let s = '';
    while (this.at < this.end && isDigitChar(this.chars[this.at])) {
      s += this.chars[this.at];
      this.at += 1;
    }
    return BigInt(s);
  }
}

export function normalizeEquationSymbols(raw: string): string {
  return raw.replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').trim();
}

export function validateTrafficLightEquation(
  raw: string,
  expectedLength = 7
): EquationValidationResult {
  const norm = normalizeEquationSymbols(raw);
  if (norm.length !== expectedLength) {
    return {
      ok: false,
      error: 'length',
      reason:
        norm.length < expectedLength
          ? `尚需輸入 ${expectedLength - norm.length} 格`
          : `算式必須剛好為 ${expectedLength} 格`,
    };
  }
  if (!/^[0-9+\-*/^=]+$/.test(norm)) {
    return { ok: false, error: 'invalid-char', reason: '含有無法使用的字元' };
  }
  const chars = [...norm];
  if (!isDigitChar(chars[0])) {
    return { ok: false, error: 'starts-with-operator', reason: '算式必須以數字開頭' };
  }
  if (!isDigitChar(chars[chars.length - 1])) {
    return { ok: false, error: 'ends-with-operator', reason: '算式必須以數字結尾' };
  }
  for (let i = 1; i < chars.length; i++) {
    if (!isDigitChar(chars[i]) && !isDigitChar(chars[i - 1])) {
      return { ok: false, error: 'consecutive-operators', reason: '符號不可相鄰連續使用' };
    }
  }
  for (let i = 0; i < chars.length - 1; i++) {
    if ((i === 0 || !isDigitChar(chars[i - 1])) && chars[i] === '0' && isDigitChar(chars[i + 1])) {
      return { ok: false, error: 'leading-zero', reason: '兩位數以上的數字開頭不可為 0' };
    }
  }
  if (!chars.includes('=')) {
    return { ok: false, error: 'no-equals', reason: '算式必須包含等號（=）' };
  }

  const values: Rational[] = [];
  let start = 0;
  try {
    for (let i = 0; i <= chars.length; i++) {
      if (i === chars.length || chars[i] === '=') {
        values.push(new SideParser(chars, start, i).parseSide());
        start = i + 1;
      }
    }
  } catch (err) {
    if (err instanceof EvalError) {
      if (err.code === 'division-by-zero') {
        return { ok: false, error: err.code, reason: '不可除以 0' };
      }
      if (err.code === 'zero-power-zero') {
        return { ok: false, error: err.code, reason: '0^0 無定義' };
      }
      if (err.code === 'too-large') {
        return { ok: false, error: err.code, reason: '超出可計算的範圍' };
      }
    }
    return { ok: false, error: 'invalid-char', reason: '算式格式不合法' };
  }

  const first = values[0];
  for (let i = 1; i < values.length; i++) {
    if (values[i].n !== first.n || values[i].d !== first.d) {
      return { ok: false, error: 'not-equal', reason: '等號兩側計算結果不相等' };
    }
  }

  return { ok: true, reason: '算式成立，可提交鎖定' };
}
