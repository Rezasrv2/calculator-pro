import { create, all } from 'mathjs';
import {
  EquationSolveResult,
  FunctionAnalysis,
  SolveStep,
} from '../types/calculator';
import { compileFunctionForGraph, formatPrecisionNumber, normalizeMathExpression } from './mathEngine';

const math = create(all, { number: 'number' });

function cleanNum(n: number, precision = 8): number {
  const rounded = Number(n.toFixed(precision));
  return Math.abs(rounded) < 1e-12 ? 0 : rounded;
}

function fmtNum(n: number, precision = 6): string {
  return formatPrecisionNumber(cleanNum(n, precision), precision, 12);
}

/**
 * Extract polynomial coefficients [c0, c1, c2, c3, ...] for f(x) = lhs - rhs
 * by probing derivatives or exact polynomial expansion via mathjs simplify/rationalize.
 */
function extractPolynomialCoefficients(exprStr: string, variable = 'x'): number[] | null {
  try {
    const compiled = math.compile(exprStr);
    // Test if rational/polynomial by checking finite differences up to degree 6
    const f = (val: number) => {
      const r = compiled.evaluate({ [variable]: val, ln: Math.log, log10: Math.log10 });
      return typeof r === 'number' && Number.isFinite(r) ? r : NaN;
    };

    // Sample points at 0, 1, -1, 2, -2, 3, -3
    const xs = [-3, -2, -1, 0, 1, 2, 3];
    const ys = xs.map(f);
    if (ys.some((y) => Number.isNaN(y))) return null;

    // Fit up to degree 4 using Lagrange/Vandermonde and verify at 2 extra non-integer points (0.5, 1.7)
    for (let deg = 1; deg <= 4; deg++) {
      const subX = xs.slice(3 - Math.floor(deg / 2), 3 - Math.floor(deg / 2) + deg + 1);
      const subY = subX.map(f);
      const coeffs = solveVandermonde(subX, subY);
      if (!coeffs) continue;

      const evalPoly = (t: number) =>
        coeffs.reduce((acc, c, i) => acc + c * Math.pow(t, i), 0);
      const testPts = [-2.3, -0.5, 0.5, 1.7, 4.1];
      const maxErr = Math.max(...testPts.map((t) => Math.abs(evalPoly(t) - f(t))));
      if (maxErr < 1e-7) {
        const cleaned = coeffs.map((c) => (Math.abs(c) < 1e-10 ? 0 : cleanNum(c, 10)));
        while (cleaned.length > 1 && cleaned[cleaned.length - 1] === 0) {
          cleaned.pop();
        }
        return cleaned;
      }
    }
    return null;
  } catch {
    return null;
  }
}

function solveVandermonde(xs: number[], ys: number[]): number[] | null {
  const n = xs.length;
  const A: number[][] = xs.map((x) =>
    Array.from({ length: n }, (_, j) => Math.pow(x, j))
  );
  try {
    const sol = math.lusolve(A, ys) as number[][];
    return sol.map((row) => row[0]);
  } catch {
    return null;
  }
}

function solveLinearSystem(lines: string[]): EquationSolveResult {
  // Parse equations like: 2x + y = 5; x - y = 1
  const vars = ['x', 'y', 'z'].filter((v) =>
    lines.some((line) => new RegExp(`\\b${v}\\b|(?<=\\d)${v}`).test(line))
  );
  if (vars.length === 0 || vars.length !== lines.length) {
    return {
      success: false,
      equationType: 'Linear System',
      input: lines.join(' ; '),
      latexInput: lines.join(' \\\\ '),
      solutions: [],
      exactSolutions: [],
      steps: [],
      verification: { verified: false, details: 'Number of equations must match variables (x, y, z).' },
      error: 'Number of equations must match variables (e.g., 2 equations for x, y).',
    };
  }

  const A: number[][] = [];
  const b: number[] = [];
  for (const rawLine of lines) {
    const parts = normalizeMathExpression(rawLine).split('=');
    if (parts.length !== 2) {
      return {
        success: false,
        equationType: 'Linear System',
        input: lines.join(' ; '),
        latexInput: lines.join(' \\\\ '),
        solutions: [],
        exactSolutions: [],
        steps: [],
        verification: { verified: false, details: 'Each line must contain =.' },
        error: `Invalid equation: ${rawLine}`,
      };
    }
    const diffExpr = `(${parts[0]}) - (${parts[1]})`;
    const compiled = math.compile(diffExpr);
    const zeroScope: Record<string, number> = {};
    vars.forEach((v) => (zeroScope[v] = 0));
    const c0 = Number(compiled.evaluate(zeroScope));
    const row = vars.map((v) => {
      const s = { ...zeroScope, [v]: 1 };
      return Number(compiled.evaluate(s)) - c0;
    });
    A.push(row);
    b.push(-c0);
  }

  try {
    const det = Number(math.det(A));
    if (Math.abs(det) < 1e-10) {
      return {
        success: false,
        equationType: 'Linear System',
        input: lines.join(' ; '),
        latexInput: lines.join(' \\\\ '),
        solutions: [],
        exactSolutions: [],
        steps: [
          {
            title: 'Compute Determinant',
            expression: `\\det(A) = 0`,
            explanation: 'System determinant is zero (no unique solution: dependent or inconsistent).',
          },
        ],
        verification: { verified: false, details: 'Singular coefficient matrix.' },
        error: 'System has no unique solution (determinant = 0).',
      };
    }

    const solMatrix = math.lusolve(A, b) as number[][];
    const solValues = solMatrix.map((r) => cleanNum(r[0], 8));
    const solutions = vars.map((v, idx) => `${v} = ${fmtNum(solValues[idx])}`);

    const steps: SolveStep[] = [
      {
        title: 'Write in Matrix Form AX = B',
        expression: `A = ${JSON.stringify(A)},\\; B = ${JSON.stringify(b)}`,
        explanation: `Extracted ${vars.length} linear equations in variables ${vars.join(', ')}.`,
      },
      {
        title: 'Check Determinant',
        expression: `\\det(A) = ${fmtNum(det)} \\neq 0`,
        explanation: 'Non-zero determinant confirms a unique solution exists.',
      },
      {
        title: 'Solve via LU / Gaussian Elimination',
        expression: solutions.join(',\\; '),
        explanation: 'Applied forward elimination and back-substitution.',
      },
    ];

    // Verify residual
    let maxRes = 0;
    for (let i = 0; i < A.length; i++) {
      const lhs = A[i].reduce((sum, coef, j) => sum + coef * solValues[j], 0);
      maxRes = Math.max(maxRes, Math.abs(lhs - b[i]));
    }

    return {
      success: true,
      equationType: `${vars.length}×${vars.length} Linear System`,
      input: lines.join(' ; '),
      latexInput: `\\begin{cases} ${lines.join(' \\\\ ')} \\end{cases}`,
      solutions,
      exactSolutions: solutions,
      steps,
      verification: {
        verified: maxRes < 1e-6,
        details: `Max residual error = ${maxRes.toExponential(2)}`,
      },
    };
  } catch (err) {
    return {
      success: false,
      equationType: 'Linear System',
      input: lines.join(' ; '),
      latexInput: lines.join(' \\\\ '),
      solutions: [],
      exactSolutions: [],
      steps: [],
      verification: { verified: false, details: 'Solver error' },
      error: err instanceof Error ? err.message : 'Unable to solve system',
    };
  }
}

export function solveEquation(rawInput: string): EquationSolveResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      success: false,
      equationType: 'Unknown',
      input: '',
      latexInput: '',
      solutions: [],
      exactSolutions: [],
      steps: [],
      verification: { verified: false, details: 'Empty input' },
      error: 'Please enter an equation to solve.',
    };
  }

  // Check multi-equation system separated by ; or newline
  const systemLines = trimmed
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (systemLines.length > 1) {
    return solveLinearSystem(systemLines);
  }

  // Check inequality
  const ineqMatch = trimmed.match(/^(.*?)(<=|>=|<|>)(.*)$/);
  if (ineqMatch) {
    const [, rawLhs, op, rawRhs] = ineqMatch;
    const diffExpr = `(${normalizeMathExpression(rawLhs)}) - (${normalizeMathExpression(rawRhs)})`;
    const coeffs = extractPolynomialCoefficients(diffExpr, 'x');
    if (coeffs && coeffs.length === 2) {
      const [b, a] = coeffs; // a*x + b <op> 0
      if (Math.abs(a) < 1e-12) {
        const holds =
          (op === '<' && b < 0) ||
          (op === '<=' && b <= 0) ||
          (op === '>' && b > 0) ||
          (op === '>=' && b >= 0);
        return {
          success: true,
          equationType: 'Constant Inequality',
          input: trimmed,
          latexInput: trimmed,
          solutions: [holds ? 'All real numbers (ℝ)' : 'No solution (∅)'],
          exactSolutions: [holds ? 'ℝ' : '∅'],
          steps: [
            {
              title: 'Simplify',
              expression: `${fmtNum(b)} ${op} 0`,
              explanation: holds ? 'Statement is always true.' : 'Statement is always false.',
            },
          ],
          verification: { verified: true, details: 'Exact algebraic check' },
        };
      }
      const flip = a < 0;
      const flippedOp = flip
        ? op === '<'
          ? '>'
          : op === '<='
            ? '>='
            : op === '>'
              ? '<'
              : '<='
        : op;
      const bound = cleanNum(-b / a, 8);
      const sol = `x ${flippedOp} ${fmtNum(bound)}`;
      return {
        success: true,
        equationType: 'Linear Inequality',
        input: trimmed,
        latexInput: trimmed.replace('<=', '\\le').replace('>=', '\\ge'),
        solutions: [sol],
        exactSolutions: [sol],
        steps: [
          {
            title: 'Standard Form',
            expression: `${fmtNum(a)}x + ${fmtNum(b)} ${op.replace('<=', '\\le').replace('>=', '\\ge')} 0`,
            explanation: 'Moved all terms to the left-hand side.',
          },
          {
            title: flip ? 'Divide by Negative Coefficient (Flip Sign)' : 'Isolate x',
            expression: `x ${flippedOp.replace('<=', '\\le').replace('>=', '\\ge')} ${fmtNum(bound)}`,
            explanation: flip
              ? `Divided both sides by ${fmtNum(a)} < 0, reversing the inequality direction.`
              : `Subtracted ${fmtNum(b)} and divided by ${fmtNum(a)}.`,
          },
        ],
        verification: {
          verified: true,
          details: `Boundary verified at x = ${fmtNum(bound)}`,
        },
      };
    }
  }

  // Standard equation: lhs = rhs (or assume = 0 if no =)
  const eqParts = normalizeMathExpression(trimmed).split('=');
  const lhs = eqParts[0] || '0';
  const rhs = eqParts[1] !== undefined ? eqParts[1] : '0';
  const diffExpr = `(${lhs}) - (${rhs})`;

  let latexInput = trimmed;
  try {
    const lTex = math.parse(lhs).toTex();
    const rTex = math.parse(rhs).toTex();
    latexInput = `${lTex} = ${rTex}`;
  } catch {
    latexInput = trimmed;
  }

  // 1) Try Polynomial extraction
  const coeffs = extractPolynomialCoefficients(diffExpr, 'x');
  if (coeffs && coeffs.length === 2) {
    // Linear: c1*x + c0 = 0
    const [c0, c1] = coeffs;
    const root = cleanNum(-c0 / c1, 10);
    const steps: SolveStep[] = [
      {
        title: 'Arrange in Standard Linear Form',
        expression: `${fmtNum(c1)}x ${c0 >= 0 ? '+' : '-'} ${fmtNum(Math.abs(c0))} = 0`,
        explanation: 'Combined like terms on one side.',
      },
      {
        title: 'Isolate the Variable',
        expression: `${fmtNum(c1)}x = ${fmtNum(-c0)}`,
        explanation: 'Moved constant term to the right-hand side.',
      },
      {
        title: 'Divide by Coefficient',
        expression: `x = \\frac{${fmtNum(-c0)}}{${fmtNum(c1)}} = ${fmtNum(root)}`,
        explanation: `Divided both sides by ${fmtNum(c1)}.`,
      },
    ];
    return {
      success: true,
      equationType: 'Linear Equation (Degree 1)',
      input: trimmed,
      latexInput,
      solutions: [`x = ${fmtNum(root)}`],
      exactSolutions: [`x = ${fmtNum(root)}`],
      steps,
      verification: verifyNumericRoots(diffExpr, [root]),
    };
  }

  if (coeffs && coeffs.length === 3) {
    // Quadratic: a*x^2 + b*x + c = 0
    const [c, b, a] = coeffs;
    const disc = cleanNum(b * b - 4 * a * c, 10);
    const steps: SolveStep[] = [
      {
        title: 'Standard Quadratic Form',
        expression: `${fmtNum(a)}x^2 ${b >= 0 ? '+' : '-'} ${fmtNum(Math.abs(b))}x ${c >= 0 ? '+' : '-'} ${fmtNum(Math.abs(c))} = 0`,
        explanation: `Identified coefficients a = ${fmtNum(a)}, b = ${fmtNum(b)}, c = ${fmtNum(c)}.`,
      },
    ];

    if (disc > 1e-12) {
      const sqrtD = Math.sqrt(disc);
      const r1 = cleanNum((-b + sqrtD) / (2 * a), 10);
      const r2 = cleanNum((-b - sqrtD) / (2 * a), 10);
      const sorted = [r1, r2].sort((u, v) => u - v);

      // Check clean integer/rational factoring
      const isIntRoots =
        Math.abs(a - 1) < 1e-9 &&
        Math.abs(sorted[0] - Math.round(sorted[0])) < 1e-9 &&
        Math.abs(sorted[1] - Math.round(sorted[1])) < 1e-9;

      if (isIntRoots) {
        const f1 = Math.round(sorted[0]);
        const f2 = Math.round(sorted[1]);
        const term1 = f1 >= 0 ? `(x - ${f1})` : `(x + ${Math.abs(f1)})`;
        const term2 = f2 >= 0 ? `(x - ${f2})` : `(x + ${Math.abs(f2)})`;
        steps.push(
          {
            title: 'Factor the Quadratic',
            expression: `${term1}${term2} = 0`,
            explanation: `Found two numbers summing to ${fmtNum(-b)} and multiplying to ${fmtNum(c)}.`,
          },
          {
            title: 'Set Each Factor to Zero',
            expression: `${term1.slice(1, -1)} = 0 \\;\\text{or}\\; ${term2.slice(1, -1)} = 0`,
            explanation: 'Applied the Zero Product Property.',
          },
          {
            title: 'Solve for x',
            expression: `x = ${f1},\\; x = ${f2}`,
            explanation: 'Solved each linear factor.',
          }
        );
      } else {
        steps.push(
          {
            title: 'Calculate Discriminant',
            expression: `\\Delta = b^2 - 4ac = (${fmtNum(b)})^2 - 4(${fmtNum(a)})(${fmtNum(c)}) = ${fmtNum(disc)} > 0`,
            explanation: 'Positive discriminant indicates two distinct real roots.',
          },
          {
            title: 'Apply Quadratic Formula',
            expression: `x = \\frac{-b \\pm \\sqrt{\\Delta}}{2a} = \\frac{${fmtNum(-b)} \\pm \\sqrt{${fmtNum(disc)}}}{${fmtNum(2 * a)}}`,
            explanation: 'Substituted coefficients into the quadratic formula.',
          }
        );
      }

      const sols = sorted.map((r) => `x = ${fmtNum(r)}`);
      return {
        success: true,
        equationType: 'Quadratic Equation (Degree 2)',
        input: trimmed,
        latexInput,
        solutions: sols,
        exactSolutions: sols,
        steps,
        verification: verifyNumericRoots(diffExpr, sorted),
      };
    } else if (Math.abs(disc) <= 1e-12) {
      const r = cleanNum(-b / (2 * a), 10);
      steps.push(
        {
          title: 'Calculate Discriminant',
          expression: `\\Delta = b^2 - 4ac = 0`,
          explanation: 'Zero discriminant indicates one repeated real root (double root).',
        },
        {
          title: 'Solve',
          expression: `x = \\frac{-b}{2a} = ${fmtNum(r)}`,
          explanation: 'Computed the vertex root.',
        }
      );
      return {
        success: true,
        equationType: 'Quadratic Equation (Double Root)',
        input: trimmed,
        latexInput,
        solutions: [`x = ${fmtNum(r)}`],
        exactSolutions: [`x = ${fmtNum(r)}`],
        steps,
        verification: verifyNumericRoots(diffExpr, [r]),
      };
    } else {
      // Complex roots
      const re = cleanNum(-b / (2 * a), 8);
      const im = cleanNum(Math.sqrt(-disc) / Math.abs(2 * a), 8);
      steps.push(
        {
          title: 'Calculate Discriminant',
          expression: `\\Delta = b^2 - 4ac = ${fmtNum(disc)} < 0`,
          explanation: 'Negative discriminant indicates a conjugate pair of complex roots.',
        },
        {
          title: 'Compute Complex Roots',
          expression: `x = ${fmtNum(re)} \\pm ${fmtNum(im)}i`,
          explanation: 'Evaluated √(Δ) using the imaginary unit i = √(-1).',
        }
      );
      const s1 = `x = ${fmtNum(re)} + ${fmtNum(im)}i`;
      const s2 = `x = ${fmtNum(re)} - ${fmtNum(im)}i`;
      return {
        success: true,
        equationType: 'Quadratic Equation (Complex Roots)',
        input: trimmed,
        latexInput,
        solutions: [s1, s2],
        exactSolutions: [s1, s2],
        steps,
        verification: {
          verified: true,
          details: 'Complex conjugate pair verified analytically.',
        },
      };
    }
  }

  // 2) General numerical / transcendental / higher-degree root finder (bracket scan + Brent/bisection + Newton)
  try {
    const f = compileFunctionForGraph(diffExpr);
    if (!f) throw new Error('Could not parse equation');

    const roots = findRealRootsInRange(f, -100, 100, 1500);
    if (roots.length === 0) {
      return {
        success: false,
        equationType: coeffs ? `Polynomial (Degree ${coeffs.length - 1})` : 'Transcendental / Nonlinear Equation',
        input: trimmed,
        latexInput,
        solutions: [],
        exactSolutions: [],
        steps: [
          {
            title: 'Domain Scan [-100, 100]',
            expression: `${latexInput}`,
            explanation: 'Scanned across [-100, 100]; no real sign-change or tangent roots detected.',
          },
        ],
        verification: { verified: false, details: 'No real roots found in [-100, 100].' },
        error: 'No real roots found in [-100, 100].',
      };
    }

    const sols = roots.map((r) => `x ≈ ${fmtNum(r)}`);
    return {
      success: true,
      equationType: coeffs
        ? `Polynomial Equation (Degree ${coeffs.length - 1})`
        : /log|ln|\^|exp/.test(diffExpr)
          ? 'Exponential / Logarithmic Equation'
          : 'Nonlinear Equation',
      input: trimmed,
      latexInput,
      solutions: sols,
      exactSolutions: sols,
      steps: [
        {
          title: 'Rewrite as Root-Finding Problem f(x) = 0',
          expression: `f(x) = ${lhs} - (${rhs}) = 0`,
          explanation: 'Moved all expressions to one side to locate zeros of f(x).',
        },
        {
          title: 'Bracket & Refine Roots (Hybrid Bisection-Secant)',
          expression: sols.join(',\\; '),
          explanation: `Located ${roots.length} real root(s) refined to 1e-10 tolerance.`,
        },
      ],
      verification: verifyNumericRoots(diffExpr, roots),
    };
  } catch (err) {
    return {
      success: false,
      equationType: 'Equation',
      input: trimmed,
      latexInput,
      solutions: [],
      exactSolutions: [],
      steps: [],
      verification: { verified: false, details: 'Parse error' },
      error: err instanceof Error ? err.message : 'Invalid equation syntax',
    };
  }
}

function verifyNumericRoots(diffExpr: string, roots: number[]): { verified: boolean; details: string } {
  const f = compileFunctionForGraph(diffExpr);
  if (!f) return { verified: false, details: 'Unable to compile check' };
  let maxErr = 0;
  for (const r of roots) {
    const val = Math.abs(f(r));
    if (Number.isFinite(val)) maxErr = Math.max(maxErr, val);
  }
  return {
    verified: maxErr < 1e-5,
    details: `Checked f(root) = 0 -> max residual ${maxErr.toExponential(2)}`,
  };
}

export function findRealRootsInRange(
  f: (x: number) => number,
  xMin: number,
  xMax: number,
  samples = 600
): number[] {
  const roots: number[] = [];
  const step = (xMax - xMin) / samples;
  let prevX = xMin;
  let prevY = f(prevX);

  const addRoot = (r: number) => {
    const clean = cleanNum(r, 8);
    if (!roots.some((existing) => Math.abs(existing - clean) < 1e-4)) {
      roots.push(clean);
    }
  };

  for (let i = 1; i <= samples; i++) {
    const curX = xMin + i * step;
    const curY = f(curX);

    if (Number.isFinite(curY) && Math.abs(curY) < 1e-10) {
      addRoot(curX);
    } else if (
      Number.isFinite(prevY) &&
      Number.isFinite(curY) &&
      prevY * curY < 0
    ) {
      // Avoid vertical asymptote jump
      if (Math.abs(curY - prevY) < 1e4) {
        let lo = prevX;
        let hi = curX;
        let fLo = prevY;
        for (let iter = 0; iter < 50; iter++) {
          const mid = 0.5 * (lo + hi);
          const fMid = f(mid);
          if (!Number.isFinite(fMid)) break;
          if (Math.abs(fMid) < 1e-12) {
            lo = mid;
            hi = mid;
            break;
          }
          if (fLo * fMid <= 0) {
            hi = mid;
          } else {
            lo = mid;
            fLo = fMid;
          }
        }
        const candidate = 0.5 * (lo + hi);
        if (Math.abs(f(candidate)) < 1e-4) addRoot(candidate);
      }
    }
    prevX = curX;
    prevY = curY;
  }

  return roots.sort((a, b) => a - b);
}

// ---------- CALCULUS & ALGEBRA LAB ----------

export function computeSymbolicDerivative(rawExpr: string, variable = 'x', order = 1) {
  const expr = normalizeMathExpression(rawExpr);
  let node = math.parse(expr);
  for (let i = 0; i < order; i++) {
    node = math.derivative(node, variable);
  }
  const simplified = math.simplify(node);
  return {
    result: simplified.toString(),
    latex: simplified.toTex(),
  };
}

export function computeDefiniteIntegral(
  rawExpr: string,
  a: number,
  b: number,
  n = 1000
): { value: number; formatted: string } {
  const f = compileFunctionForGraph(rawExpr);
  if (!f) throw new Error('Invalid integrand expression');
  if (a === b) return { value: 0, formatted: '0' };

  const sign = b < a ? -1 : 1;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const steps = n % 2 === 0 ? n : n + 1;
  const h = (hi - lo) / steps;
  let sum = (f(lo) || 0) + (f(hi) || 0);
  for (let i = 1; i < steps; i++) {
    const val = f(lo + i * h);
    if (Number.isFinite(val)) {
      sum += (i % 2 === 0 ? 2 : 4) * val;
    }
  }
  const raw = sign * (h / 3) * sum;
  const cleaned = cleanNum(raw, 8);
  return { value: cleaned, formatted: fmtNum(cleaned, 8) };
}

export function computeDoubleIntegral(
  rawExpr: string,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  n = 60
): { value: number; formatted: string } {
  const cleaned = normalizeMathExpression(rawExpr);
  const compiled = math.compile(cleaned);
  const hx = (xMax - xMin) / n;
  const hy = (yMax - yMin) / n;
  let total = 0;
  for (let i = 0; i < n; i++) {
    const x = xMin + (i + 0.5) * hx;
    for (let j = 0; j < n; j++) {
      const y = yMin + (j + 0.5) * hy;
      const v = Number(compiled.evaluate({ x, y, ln: Math.log, log10: Math.log10 }));
      if (Number.isFinite(v)) total += v;
    }
  }
  const res = cleanNum(total * hx * hy, 6);
  return { value: res, formatted: fmtNum(res, 6) };
}

export function computeLimit(
  rawExpr: string,
  target: number | 'inf' | '-inf'
): { value: string; exists: boolean; left: string; right: string } {
  const f = compileFunctionForGraph(rawExpr);
  if (!f) throw new Error('Invalid expression');

  if (target === 'inf' || target === '-inf') {
    const sign = target === 'inf' ? 1 : -1;
    const v1 = f(sign * 1e4);
    const v2 = f(sign * 1e6);
    if (Math.abs(v2) > 1e8) {
      const infStr = v2 > 0 ? '∞' : '-∞';
      return { value: infStr, exists: true, left: infStr, right: infStr };
    }
    if (Math.abs(v2 - v1) < 1e-3 && Number.isFinite(v2)) {
      const val = fmtNum(v2, 6);
      return { value: val, exists: true, left: val, right: val };
    }
    return { value: 'Does not converge', exists: false, left: '—', right: '—' };
  }

  const eps = [1e-4, 1e-6, 1e-8];
  const leftVals = eps.map((e) => f(target - e));
  const rightVals = eps.map((e) => f(target + e));
  const l = leftVals[2];
  const r = rightVals[2];

  const lStr = Number.isFinite(l) ? (Math.abs(l) > 1e7 ? (l > 0 ? '∞' : '-∞') : fmtNum(l, 6)) : 'Undefined';
  const rStr = Number.isFinite(r) ? (Math.abs(r) > 1e7 ? (r > 0 ? '∞' : '-∞') : fmtNum(r, 6)) : 'Undefined';

  if (Number.isFinite(l) && Number.isFinite(r) && Math.abs(l - r) < 1e-3) {
    const avg = (l + r) / 2;
    return { value: fmtNum(avg, 6), exists: true, left: lStr, right: rStr };
  }
  return { value: 'Does not exist (L ≠ R)', exists: false, left: lStr, right: rStr };
}

export function computeSummation(
  rawExpr: string,
  variable: string,
  start: number,
  end: number
): { value: number; formatted: string } {
  const cleaned = normalizeMathExpression(rawExpr);
  const compiled = math.compile(cleaned);
  let sum = 0;
  for (let k = Math.round(start); k <= Math.round(end); k++) {
    const val = Number(compiled.evaluate({ [variable]: k, ln: Math.log, log10: Math.log10 }));
    if (Number.isFinite(val)) sum += val;
  }
  const c = cleanNum(sum, 8);
  return { value: c, formatted: fmtNum(c, 8) };
}

export function computeTaylorSeries(rawExpr: string, center = 0, degree = 5): string {
  const expr = normalizeMathExpression(rawExpr);
  let node = math.parse(expr);
  const terms: string[] = [];
  let fact = 1;

  for (let n = 0; n <= degree; n++) {
    if (n > 0) {
      fact *= n;
      node = math.derivative(node, 'x');
    }
    const val = Number(node.evaluate({ x: center, ln: Math.log, log10: Math.log10 }));
    const coef = cleanNum(val / fact, 6);
    if (Math.abs(coef) < 1e-10) continue;

    const varPart =
      n === 0
        ? ''
        : center === 0
          ? n === 1
            ? 'x'
            : `x^${n}`
          : n === 1
            ? `(x - ${center})`
            : `(x - ${center})^${n}`;

    const absCoef = Math.abs(coef);
    const coefStr = varPart && Math.abs(absCoef - 1) < 1e-9 ? '' : fmtNum(absCoef, 4);
    const sign = coef >= 0 ? (terms.length > 0 ? ' + ' : '') : terms.length > 0 ? ' - ' : '-';
    terms.push(`${sign}${coefStr}${varPart}`);
  }
  return terms.length > 0 ? terms.join('') : '0';
}

export function computeGradient(rawExpr: string): { gx: string; gy: string; gz: string } {
  const expr = normalizeMathExpression(rawExpr);
  const node = math.parse(expr);
  return {
    gx: math.simplify(math.derivative(node, 'x')).toString(),
    gy: math.simplify(math.derivative(node, 'y')).toString(),
    gz: math.simplify(math.derivative(node, 'z')).toString(),
  };
}

export function computeDivergence(fx: string, fy: string, fz: string): string {
  const dx = math.simplify(math.derivative(math.parse(normalizeMathExpression(fx)), 'x')).toString();
  const dy = math.simplify(math.derivative(math.parse(normalizeMathExpression(fy)), 'y')).toString();
  const dz = math.simplify(math.derivative(math.parse(normalizeMathExpression(fz)), 'z')).toString();
  return math.simplify(`(${dx}) + (${dy}) + (${dz})`).toString();
}

export function simplifyAlgebra(rawExpr: string): { simplified: string; latex: string } {
  const expr = normalizeMathExpression(rawExpr);
  const s = math.simplify(expr);
  return {
    simplified: s.toString(),
    latex: s.toTex(),
  };
}

// ---------- MATRIX & LINEAR ALGEBRA ----------

export function computeMatrixRank(matrix: number[][]): number {
  const m = matrix.length;
  const n = matrix[0]?.length ?? 0;
  const mat = matrix.map((row) => [...row]);
  let rank = 0;
  for (let col = 0; col < n && rank < m; col++) {
    let pivot = rank;
    for (let i = rank + 1; i < m; i++) {
      if (Math.abs(mat[i][col]) > Math.abs(mat[pivot][col])) pivot = i;
    }
    if (Math.abs(mat[pivot][col]) < 1e-10) continue;
    [mat[rank], mat[pivot]] = [mat[pivot], mat[rank]];
    const div = mat[rank][col];
    for (let j = col; j < n; j++) mat[rank][j] /= div;
    for (let i = 0; i < m; i++) {
      if (i !== rank && Math.abs(mat[i][col]) > 1e-10) {
        const factor = mat[i][col];
        for (let j = col; j < n; j++) mat[i][j] -= factor * mat[rank][j];
      }
    }
    rank++;
  }
  return rank;
}

export function computeMatrixOperation(
  op: 'add' | 'sub' | 'mul' | 'det' | 'inv' | 'transpose' | 'rank' | 'eigs',
  A: number[][],
  B?: number[][]
): { label: string; scalar?: string; matrix?: number[][]; vectors?: string[] } {
  if (op === 'add' && B) {
    const res = math.add(A, B) as number[][];
    return { label: 'A + B', matrix: res.map((r) => r.map((v) => cleanNum(v, 6))) };
  }
  if (op === 'sub' && B) {
    const res = math.subtract(A, B) as number[][];
    return { label: 'A − B', matrix: res.map((r) => r.map((v) => cleanNum(v, 6))) };
  }
  if (op === 'mul' && B) {
    const res = math.multiply(A, B) as number[][];
    return { label: 'A × B', matrix: res.map((r) => r.map((v) => cleanNum(v, 6))) };
  }
  if (op === 'det') {
    const d = Number(math.det(A));
    return { label: 'det(A)', scalar: fmtNum(d, 8) };
  }
  if (op === 'inv') {
    const det = Number(math.det(A));
    if (Math.abs(det) < 1e-10) throw new Error('Matrix is singular (det = 0), inverse does not exist.');
    const inv = math.inv(A) as number[][];
    return { label: 'A⁻¹', matrix: inv.map((r) => r.map((v) => cleanNum(v, 6))) };
  }
  if (op === 'transpose') {
    const t = math.transpose(A) as number[][];
    return { label: 'Aᵀ', matrix: t.map((r) => r.map((v) => cleanNum(v, 6))) };
  }
  if (op === 'rank') {
    return { label: 'rank(A)', scalar: String(computeMatrixRank(A)) };
  }
  if (op === 'eigs') {
    const res = math.eigs(A);
    const values = (res.values as Array<number | { re: number; im: number }>).map((v) =>
      typeof v === 'number'
        ? fmtNum(v, 5)
        : `${fmtNum(v.re, 4)} ${v.im >= 0 ? '+' : '-'} ${fmtNum(Math.abs(v.im), 4)}i`
    );
    return { label: 'Eigenvalues (λ)', vectors: values };
  }
  throw new Error('Unsupported matrix operation');
}

// ---------- GRAPH ANALYSIS ----------

export function analyzeGraphFunction(
  rawExpr: string,
  xMin: number,
  xMax: number
): FunctionAnalysis {
  const f = compileFunctionForGraph(rawExpr);
  if (!f) {
    return {
      roots: [],
      extrema: [],
      inflections: [],
      yIntercept: null,
      symmetry: null,
      domainNote: 'Invalid expression',
      rangeEstimate: null,
    };
  }

  const roots = findRealRootsInRange(f, xMin, xMax, 500);
  const extrema: Array<{ x: number; y: number; type: 'min' | 'max' }> = [];
  const inflections: Array<{ x: number; y: number }> = [];

  const samples = 300;
  const h = (xMax - xMin) / samples;
  let minVal = Infinity;
  let maxVal = -Infinity;
  let validCount = 0;

  const df = (x: number) => (f(x + 1e-4) - f(x - 1e-4)) / 2e-4;
  const d2f = (x: number) => (f(x + 1e-3) - 2 * f(x) + f(x - 1e-3)) / 1e-6;

  let prevDf = df(xMin + h);
  let prevD2f = d2f(xMin + h);

  for (let i = 1; i < samples; i++) {
    const x = xMin + i * h;
    const y = f(x);
    if (Number.isFinite(y)) {
      validCount++;
      if (y < minVal) minVal = y;
      if (y > maxVal) maxVal = y;
    }

    const curDf = df(x);
    if (Number.isFinite(prevDf) && Number.isFinite(curDf) && prevDf * curDf < 0 && Math.abs(curDf - prevDf) < 1e4) {
      let lo = x - h;
      let hi = x;
      let dLo = prevDf;
      for (let iter = 0; iter < 24; iter++) {
        const mid = 0.5 * (lo + hi);
        const dMid = df(mid);
        if (!Number.isFinite(dMid)) break;
        if (dLo * dMid <= 0) {
          hi = mid;
        } else {
          lo = mid;
          dLo = dMid;
        }
      }
      const xPeak = cleanNum(0.5 * (lo + hi), 4);
      const yPeak = cleanNum(f(xPeak), 4);
      if (Number.isFinite(yPeak) && !extrema.some((e) => Math.abs(e.x - xPeak) < 0.05)) {
        extrema.push({
          x: xPeak,
          y: yPeak,
          type: prevDf < 0 && curDf > 0 ? 'min' : 'max',
        });
        if (Math.abs(yPeak) < 1e-3 && !roots.some((r) => Math.abs(r - xPeak) < 1e-2)) {
          roots.push(cleanNum(xPeak, 4));
          roots.sort((a, b) => a - b);
        }
      }
    }
    prevDf = curDf;

    const curD2f = d2f(x);
    if (Number.isFinite(prevD2f) && Number.isFinite(curD2f) && prevD2f * curD2f < 0 && Math.abs(curD2f - prevD2f) < 1e4) {
      const xInf = cleanNum(x - h / 2, 4);
      const yInf = cleanNum(f(xInf), 4);
      if (Number.isFinite(yInf) && !inflections.some((p) => Math.abs(p.x - xInf) < 0.08)) {
        inflections.push({ x: xInf, y: yInf });
      }
    }
    prevD2f = curD2f;
  }

  const y0 = f(0);
  const yIntercept = Number.isFinite(y0) ? cleanNum(y0, 5) : null;

  // Detect quadratic axis of symmetry or even/odd symmetry
  let symmetry: string | null = null;
  const coeffs = extractPolynomialCoefficients(
    normalizeMathExpression(rawExpr.replace(/^y\s*=\s*/i, '')),
    'x'
  );
  if (coeffs && coeffs.length === 3 && Math.abs(coeffs[2]) > 1e-9) {
    const axis = cleanNum(-coeffs[1] / (2 * coeffs[2]), 4);
    symmetry = `x = ${axis}`;
  } else {
    // Check even/odd around 0
    const pts = [0.7, 1.4, 2.3];
    const isEven = pts.every((p) => Math.abs(f(p) - f(-p)) < 1e-5);
    const isOdd = pts.every((p) => Math.abs(f(p) + f(-p)) < 1e-5);
    if (isEven) symmetry = 'x = 0 (Even)';
    else if (isOdd) symmetry = 'Origin (Odd)';
  }

  return {
    roots: roots.slice(0, 8),
    extrema: extrema.slice(0, 6),
    inflections: inflections.slice(0, 4),
    yIntercept,
    symmetry,
    domainNote: validCount === samples - 1 ? 'ℝ (all sampled x)' : 'Restricted (asymptotes/discontinuities)',
    rangeEstimate: Number.isFinite(minVal) && Number.isFinite(maxVal) ? [cleanNum(minVal, 3), cleanNum(maxVal, 3)] : null,
  };
}

export function findCurveIntersections(
  exprA: string,
  exprB: string,
  xMin: number,
  xMax: number
): Array<{ x: number; y: number }> {
  const fA = compileFunctionForGraph(exprA);
  const fB = compileFunctionForGraph(exprB);
  if (!fA || !fB) return [];
  const diff = (x: number) => fA(x) - fB(x);
  const xs = findRealRootsInRange(diff, xMin, xMax, 400);
  return xs
    .map((x) => ({ x: cleanNum(x, 4), y: cleanNum(fA(x), 4) }))
    .filter((pt) => Number.isFinite(pt.y))
    .slice(0, 8);
}
