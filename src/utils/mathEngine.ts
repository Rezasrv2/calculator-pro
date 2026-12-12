
import { create, all, MathJsInstance, BigNumber } from 'mathjs';
import { AngleUnit } from '../types/calculator';

// Dedicated high-precision mathjs instance
const mathBig: MathJsInstance = create(all, {
  number: 'BigNumber',
  precision: 64,
});

const mathStd: MathJsInstance = create(all, {
  number: 'number',
});

export interface EvalResult {
  ok: boolean;
  value: string;
  exact?: string;
  latex?: string;
  isComplex?: boolean;
  errorCode?: 'DIV_ZERO' | 'OVERFLOW' | 'INVALID';
  errorMessage?: string;
}

/**
 * Normalize user-entered mathematical expression strings.
 */
export function normalizeMathExpression(raw: string): string {
  let expr = raw.trim();

  expr = expr.replace(/[۰-۹]/g, (d) =>
    String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
  );
  expr = expr.replace(/[٠-٩]/g, (d) =>
    String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))
  );

  expr = expr
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi')
    .replace(/√\(/g, 'sqrt(')
    .replace(/√(\d+(\.\d+)?|[a-zA-Z]+)/g, 'sqrt($1)');

  // Preserve natural logarithm before converting log() to base 10.
  expr = expr
    .replace(/\bln\s*\(/g, '__NATURAL_LOG__(')
    .replace(/\blog\s*\(/g, 'log10(')
    .replace(/__NATURAL_LOG__\(/g, 'log(');

  expr = expr.replace(
    /(\d+(?:\.\d+)?)\s*%/g,
    '($1 / 100)'
  );

  // Convert factorial syntax.
  let prev = '';
  while (prev !== expr) {
    prev = expr;
    expr = expr.replace(
      /(\([^()]+\)|\d+(?:\.\d+)?|[a-zA-Z]+)!/g,
      'factorial($1)'
    );
  }

  return expr;
}

function toRadiansFactor(unit: AngleUnit): number {
  if (unit === 'deg') return Math.PI / 180;
  if (unit === 'gra') return Math.PI / 200;
  return 1;
}

function fromRadiansFactor(unit: AngleUnit): number {
  if (unit === 'deg') return 180 / Math.PI;
  if (unit === 'gra') return 200 / Math.PI;
  return 1;
}

function buildScope(angleUnit: AngleUnit) {
  const toRad = toRadiansFactor(angleUnit);
  const fromRad = fromRadiansFactor(angleUnit);

  return {
    sin: (x: number | BigNumber) => {
      const res = Math.sin(Number(x) * toRad);
      return Math.abs(res) < 1e-14 ? 0 : res;
    },
    cos: (x: number | BigNumber) => {
      const res = Math.cos(Number(x) * toRad);
      return Math.abs(res) < 1e-14 ? 0 : res;
    },
    tan: (x: number | BigNumber) => {
      const rad = Number(x) * toRad;
      if (Math.abs(Math.cos(rad)) < 1e-14) {
        throw new Error('DIV_ZERO');
      }
      const res = Math.tan(rad);
      return Math.abs(res) < 1e-14 ? 0 : res;
    },
    asin: (x: number | BigNumber) =>
      Math.asin(Number(x)) * fromRad,
    acos: (x: number | BigNumber) =>
      Math.acos(Number(x)) * fromRad,
    atan: (x: number | BigNumber) =>
      Math.atan(Number(x)) * fromRad,
    sinh: (x: number | BigNumber) => Math.sinh(Number(x)),
    cosh: (x: number | BigNumber) => Math.cosh(Number(x)),
    tanh: (x: number | BigNumber) => Math.tanh(Number(x)),
    asinh: (x: number | BigNumber) => Math.asinh(Number(x)),
    acosh: (x: number | BigNumber) => Math.acosh(Number(x)),
    atanh: (x: number | BigNumber) => Math.atanh(Number(x)),
    log10: (x: number | BigNumber) => Math.log10(Number(x)),
    ln: (x: number | BigNumber) => Math.log(Number(x)),
    nCr: (n: number | BigNumber, r: number | BigNumber) =>
      mathStd.combinations(Number(n), Number(r)),
    nPr: (n: number | BigNumber, r: number | BigNumber) =>
      mathStd.permutations(Number(n), Number(r)),
    nthRoot: (x: number | BigNumber, n: number | BigNumber) =>
      mathStd.nthRoot(Number(x), Number(n)),
    abs: (x: number | BigNumber) => Math.abs(Number(x)),
  };
}

function detectExactForm(val: number): string | undefined {
  if (!Number.isFinite(val) || Math.abs(val) > 1e6) {
    return undefined;
  }

  if (Math.abs(val) < 1e-12) return '0';

  for (let q = 2; q <= 24; q++) {
    const p = Math.round(val * q);

    if (Math.abs(val - p / q) < 1e-11) {
      const g = gcd(Math.abs(p), q);
      const np = p / g;
      const nq = q / g;

      if (nq === 1) return String(np);
      return `${np}/${nq}`;
    }
  }

  const surds: Array<[number, string]> = [
    [Math.SQRT2 / 2, '√2/2'],
    [-Math.SQRT2 / 2, '-√2/2'],
    [Math.sqrt(3) / 2, '√3/2'],
    [-Math.sqrt(3) / 2, '-√3/2'],
    [Math.sqrt(3) / 3, '√3/3'],
    [-Math.sqrt(3) / 3, '-√3/3'],
    [Math.sqrt(3), '√3'],
    [-Math.sqrt(3), '-√3'],
    [Math.SQRT2, '√2'],
    [-Math.SQRT2, '-√2'],
    [Math.PI, 'π'],
    [Math.E, 'e'],
  ];

  for (const [target, label] of surds) {
    if (Math.abs(val - target) < 1e-10) {
      return label;
    }
  }

  return undefined;
}

function gcd(a: number, b: number): number {
  let x = a;
  let y = b;

  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }

  return x || 1;
}

export function formatPrecisionNumber(
  num: number,
  precision: number,
  scientificThreshold = 12
): string {
  if (Number.isNaN(num)) return 'NaN';

  if (!Number.isFinite(num)) {
    return num > 0 ? '∞' : '-∞';
  }

  if (Math.abs(num) < 1e-15) return '0';

  const abs = Math.abs(num);

  if (
    abs >= Math.pow(10, scientificThreshold) ||
    (abs > 0 &&
      abs < Math.pow(10, -Math.min(precision, 6)))
  ) {
    return num
      .toExponential(Math.min(precision, 10))
      .replace('e+', 'e');
  }

  const rounded = Number(num.toFixed(precision));
  return String(rounded);
}

export function evaluateExpression(
  rawExpression: string,
  options: {
    angleUnit?: AngleUnit;
    precision?: number;
    scientificThreshold?: number;
  } = {}
): EvalResult {
  const {
    angleUnit = 'rad',
    precision = 10,
    scientificThreshold = 12,
  } = options;

  if (!rawExpression.trim()) {
    return { ok: true, value: '0' };
  }

  try {
    const expr = normalizeMathExpression(rawExpression);
    const hasComplex =
      /(^|[^a-zA-Z])i([^a-zA-Z]|$)/.test(expr);

    const hasTrigOrNonBig =
      /\b(sin|cos|tan|asin|acos|atan|sinh|cosh|tanh|asinh|acosh|atanh|nCr|nPr|nthRoot)\b/.test(
        expr
      );

    let latex: string | undefined;

    try {
      const node = mathStd.parse(expr);
      latex = node.toTex();
    } catch {
      latex = undefined;
    }

    if (hasComplex) {
      const res = mathStd.evaluate(expr);

      if (
        res &&
        typeof res === 'object' &&
        're' in res &&
        'im' in res
      ) {
        const re =
          Math.abs(res.re) < 1e-12
            ? 0
            : Number(res.re.toFixed(precision));

        const im =
          Math.abs(res.im) < 1e-12
            ? 0
            : Number(res.im.toFixed(precision));

        const formatted =
          im === 0
            ? String(re)
            : re === 0
              ? `${im}i`
              : `${re} ${im >= 0 ? '+' : '-'} ${Math.abs(im)}i`;

        return {
          ok: true,
          value: formatted,
          isComplex: true,
          latex,
        };
      }

      return {
        ok: true,
        value: String(res),
        isComplex: true,
        latex,
      };
    }

    if (!hasTrigOrNonBig) {
      try {
        const bigRes = mathBig.evaluate(expr);

        if (
          bigRes &&
          typeof bigRes === 'object' &&
          bigRes.isBigNumber
        ) {
          const strVal = bigRes.toString();

          if (
            strVal === 'Infinity' ||
            strVal === '-Infinity'
          ) {
            return {
              ok: false,
              value: '',
              errorCode: 'DIV_ZERO',
              errorMessage: 'Division by zero',
            };
          }

          if (strVal === 'NaN') {
            return {
              ok: false,
              value: '',
              errorCode: 'INVALID',
              errorMessage: 'Undefined result',
            };
          }

          const numVal = Number(strVal);

          if (
            !Number.isFinite(numVal) &&
            strVal.length > 300
          ) {
            return {
              ok: false,
              value: '',
              errorCode: 'OVERFLOW',
              errorMessage: 'Numeric overflow',
            };
          }

          const roundedBig = mathBig.format(bigRes, {
            precision: Math.min(precision + 4, 20),
            upperExp: scientificThreshold,
            lowerExp: -Math.min(precision, 6),
          });

          const exact = detectExactForm(numVal);

          return {
            ok: true,
            value: roundedBig,
            exact:
              exact && exact !== roundedBig
                ? exact
                : undefined,
            latex,
          };
        }
      } catch (err) {
        if (
          err instanceof Error &&
          err.message.includes('DIV_ZERO')
        ) {
          return {
            ok: false,
            value: '',
            errorCode: 'DIV_ZERO',
            errorMessage: 'Division by zero',
          };
        }
      }
    }

    const scope = buildScope(angleUnit);
    const stdRes = mathStd.evaluate(expr, scope);

    if (typeof stdRes === 'number') {
      if (Number.isNaN(stdRes)) {
        return {
          ok: false,
          value: '',
          errorCode: 'INVALID',
          errorMessage: 'Undefined mathematical operation',
        };
      }

      if (!Number.isFinite(stdRes)) {
        return {
          ok: false,
          value: '',
          errorCode: 'DIV_ZERO',
          errorMessage: 'Division by zero or overflow',
        };
      }

      const value = formatPrecisionNumber(
        stdRes,
        precision,
        scientificThreshold
      );

      const exact = detectExactForm(stdRes);

      return {
        ok: true,
        value,
        exact: exact && exact !== value ? exact : undefined,
        latex,
      };
    }

    if (
      stdRes &&
      typeof stdRes === 'object' &&
      're' in stdRes &&
      'im' in stdRes
    ) {
      const re = Number(stdRes.re.toFixed(precision));
      const im = Number(stdRes.im.toFixed(precision));

      const formatted =
        im === 0
          ? String(re)
          : `${re} ${im >= 0 ? '+' : '-'} ${Math.abs(im)}i`;

      return {
        ok: true,
        value: formatted,
        isComplex: true,
        latex,
      };
    }

    return {
      ok: true,
      value: String(stdRes),
      latex,
    };
  } catch (err) {
    const msg =
      err instanceof Error
        ? err.message
        : 'Invalid expression';

    if (msg.includes('DIV_ZERO')) {
      return {
        ok: false,
        value: '',
        errorCode: 'DIV_ZERO',
        errorMessage: 'Division by zero',
      };
    }

    return {
      ok: false,
      value: '',
      errorCode: 'INVALID',
      errorMessage: msg,
    };
  }
}

export interface LiveEvalResult extends EvalResult {
  isPartial: boolean;
}

export function evaluateLiveExpression(
  rawExpression: string,
  options: {
    angleUnit?: AngleUnit;
    precision?: number;
    scientificThreshold?: number;
  } = {}
): LiveEvalResult {
  const trimmed = rawExpression.trim();

  if (!trimmed) {
    return {
      ok: true,
      value: '0',
      isPartial: false,
    };
  }

  const direct = evaluateExpression(trimmed, options);

  if (direct.ok) {
    return { ...direct, isPartial: false };
  }

  if (
    direct.errorCode === 'DIV_ZERO' ||
    direct.errorCode === 'OVERFLOW'
  ) {
    return { ...direct, isPartial: false };
  }

  let candidate = trimmed;
  let prev = '';

  while (prev !== candidate) {
    prev = candidate;
    candidate = candidate
      .replace(/[+\-×÷−*/^,(]+\s*$/, '')
      .trim();
  }

  const openCount = (candidate.match(/\(/g) || []).length;
  const closeCount = (candidate.match(/\)/g) || []).length;

  if (openCount > closeCount) {
    candidate += ')'.repeat(openCount - closeCount);
  }

  if (!candidate) {
    return {
      ok: false,
      value: '',
      isPartial: true,
      errorCode: 'INVALID',
    };
  }

  const partialRes = evaluateExpression(candidate, options);

  if (partialRes.ok) {
    return { ...partialRes, isPartial: true };
  }

  return { ...direct, isPartial: true };
}

export function compileFunctionForGraph(
  rawExpr: string
): ((x: number) => number) | null {
  try {
    const cleaned = normalizeMathExpression(
      rawExpr.replace(/^y\s*=\s*/i, '')
    );

    const compiled = mathStd.compile(cleaned);

    return (x: number) => {
      try {
        const res = compiled.evaluate({
          x,
          ln: Math.log,
          log10: Math.log10,
        });

        return typeof res === 'number' &&
          Number.isFinite(res)
          ? res
          : NaN;
      } catch {
        return NaN;
      }
    };
  } catch {
    return null;
  }
}

export function compile3DFunctionForGraph(
  rawExpr: string
): ((x: number, y: number) => number) | null {
  try {
    const cleaned = normalizeMathExpression(
      rawExpr.replace(/^z\s*=\s*/i, '')
    );

    const compiled = mathStd.compile(cleaned);

    return (x: number, y: number) => {
      try {
        const res = compiled.evaluate({
          x,
          y,
          ln: Math.log,
          log10: Math.log10,
        });

        return typeof res === 'number' &&
          Number.isFinite(res)
          ? res
          : NaN;
      } catch {
        return NaN;
      }
    };
  } catch {
    return null;
  }
}
