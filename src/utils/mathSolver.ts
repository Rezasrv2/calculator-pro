
import { create, all } from 'mathjs';
import {
  EquationSolveResult,
  FunctionAnalysis,
  SolveStep,
} from '../types/calculator';
import {
  compileFunctionForGraph,
  formatPrecisionNumber,
  normalizeMathExpression,
} from './mathEngine';

const math = create(all, { number: 'number' });

function cleanNum(n: number, precision = 8): number {
  if (!Number.isFinite(n)) return n;
  const rounded = Number(n.toFixed(precision));
  return Math.abs(rounded) < 1e-12 ? 0 : rounded;
}

function fmtNum(n: number, precision = 6): string {
  return formatPrecisionNumber(cleanNum(n, precision), precision, 12);
}

/**
 * Detect polynomial coefficients:
 * f(x) = c0 + c1*x + c2*x^2 + ...
 *
 * Numerical interpolation up to degree 6.
 * Coefficients are verified against additional sample points.
 */
function extractPolynomialCoefficients(
  exprStr: string,
  variable = 'x'
): number[] | null {
  try {
    const compiled = math.compile(exprStr);

    const f = (value: number): number => {
      const result = compiled.evaluate({
        [variable]: value,
        ln: Math.log,
        log10: Math.log10,
      });

      return typeof result === 'number' && Number.isFinite(result)
        ? result
        : NaN;
    };

    const xs = [-3, -2, -1, 0, 1, 2, 3];
    const ys = xs.map(f);

    if (ys.some((value) => !Number.isFinite(value))) return null;

    for (let degree = 0; degree <= 6; degree++) {
      const start = Math.floor((xs.length - degree - 1) / 2);
      const sampleX = xs.slice(start, start + degree + 1);
      const sampleY = sampleX.map(f);

      const coefficients = solveVandermonde(sampleX, sampleY);
      if (!coefficients) continue;

      const evaluatePolynomial = (x: number): number => {
        let result = 0;
        for (let i = coefficients.length - 1; i >= 0; i--) {
          result = result * x + coefficients[i];
        }
        return result;
      };

      const testPoints = [-4.1, -2.3, -0.5, 0.5, 1.7, 4.1];
      let maxError = 0;
      let scale = 1;

      for (const x of testPoints) {
        const actual = f(x);
        const predicted = evaluatePolynomial(x);

        if (!Number.isFinite(actual) || !Number.isFinite(predicted)) {
          maxError = Infinity;
          break;
        }

        maxError = Math.max(maxError, Math.abs(predicted - actual));
        scale = Math.max(scale, Math.abs(actual));
      }

      if (maxError <= 1e-8 * scale) {
        const cleaned = coefficients.map((value) =>
          Math.abs(value) < 1e-9 ? 0 : cleanNum(value, 10)
        );

        while (
          cleaned.length > 1 &&
          Math.abs(cleaned[cleaned.length - 1]) < 1e-9
        ) {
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
  if (xs.length !== ys.length || xs.length === 0) return null;

  const n = xs.length;
  const A = xs.map((x) =>
    Array.from({ length: n }, (_, j) => Math.pow(x, j))
  );

  try {
    const sol = math.lusolve(A, ys) as number[][];
    const result = sol.map((row) => Number(row[0]));

    if (result.some((value) => !Number.isFinite(value))) return null;
    return result;
  } catch {
    return null;
  }
}

function solveLinearSystem(lines: string[]): EquationSolveResult {
  const input = lines.join(' ; ');
  const latexInput = lines.join(' \\\\ ');

  const vars = ['x', 'y', 'z'].filter((v) =>
    lines.some((line) => new RegExp(`\\b${v}\\b|(?<=\\d)${v}`).test(line))
  );

  const failure = (
    message: string,
    details = message
  ): EquationSolveResult => ({
    success: false,
    equationType: 'Linear System',
    input,
    latexInput,
    solutions: [],
    exactSolutions: [],
    steps: [],
    verification: { verified: false, details },
    error: message,
  });

  if (vars.length === 0 || vars.length !== lines.length) {
    return failure(
      'Number of equations must match variables (e.g., 2 equations for x, y).',
      'The current solver requires a square system using x, y, and z.'
    );
  }

  const A: number[][] = [];
  const b: number[] = [];

  try {
    for (const rawLine of lines) {
      const parts = normalizeMathExpression(rawLine).split('=');

      if (parts.length !== 2 || !parts[0].trim() || !parts[1].trim()) {
        return failure(`Invalid equation: ${rawLine}`, 'Each equation must contain exactly one equals sign.');
      }

      const diffExpr = `(${parts[0]}) - (${parts[1]})`;
      const compiled = math.compile(diffExpr);
      const zeroScope: Record<string, number> = {};

      vars.forEach((v) => {
        zeroScope[v] = 0;
      });

      const c0 = Number(compiled.evaluate(zeroScope));

      if (!Number.isFinite(c0)) {
        return failure(`Invalid equation: ${rawLine}`);
      }

      const row = vars.map((v) => {
        const scope = { ...zeroScope, [v]: 1 };
        return Number(compiled.evaluate(scope)) - c0;
      });

      if (row.some((value) => !Number.isFinite(value))) {
        return failure(`Invalid equation: ${rawLine}`);
      }

      A.push(row);
      b.push(-c0);
    }

    const det = Number(math.det(A));

    if (!Number.isFinite(det) || Math.abs(det) < 1e-10) {
      const rankA = computeMatrixRank(A);
      const augmentedRank = computeMatrixRank(
        A.map((row, i) => [...row, b[i]])
      );

      const inconsistent = augmentedRank > rankA;

      return {
        success: false,
        equationType: 'Linear System',
        input,
        latexInput,
        solutions: [],
        exactSolutions: [],
        steps: [
          {
            title: 'Analyze the Coefficient Matrix',
            expression: `rank(A) = ${rankA}, rank([A|B]) = ${augmentedRank}`,
            explanation: inconsistent
              ? 'The augmented matrix has a higher rank, so the system is inconsistent.'
              : 'The coefficient and augmented matrices have equal rank but the system does not have a unique solution.',
          },
        ],
        verification: {
          verified: true,
          details: inconsistent
            ? 'The system is inconsistent.'
            : 'The system has infinitely many solutions.',
        },
        error: inconsistent
          ? 'System is inconsistent: no solution.'
          : 'System has infinitely many solutions or is dependent.',
      };
    }

    const solMatrix = math.lusolve(A, b) as number[][];
    const solValues = solMatrix.map((row) => cleanNum(Number(row[0]), 8));

    if (solValues.some((value) => !Number.isFinite(value))) {
      return failure('Could not calculate a finite solution.');
    }

    const solutions = vars.map(
      (v, index) => `${v} = ${fmtNum(solValues[index])}`
    );

    const steps: SolveStep[] = [
      {
        title: 'Write in Matrix Form AX = B',
        expression: `A = ${JSON.stringify(A)},\\; B = ${JSON.stringify(b)}`,
        explanation: `Extracted ${vars.length} linear equations in variables ${vars.join(', ')}.`,
      },
      {
        title: 'Check Determinant',
        expression: `\\det(A) = ${fmtNum(det)} \\neq 0`,
        explanation: 'A non-zero determinant confirms a unique solution exists.',
      },
      {
        title: 'Solve the System',
        expression: solutions.join(',\\; '),
        explanation: 'Applied numerical LU decomposition.',
      },
    ];

    let maxRes = 0;

    for (let i = 0; i < A.length; i++) {
      const lhs = A[i].reduce(
        (sum, coefficient, j) => sum + coefficient * solValues[j],
        0
      );
      maxRes = Math.max(maxRes, Math.abs(lhs - b[i]));
    }

    return {
      success: true,
      equationType: `${vars.length}×${vars.length} Linear System`,
      input,
      latexInput: `\\begin{cases} ${lines.join(' \\\\ ')} \\end{cases}`,
      solutions,
      exactSolutions: solutions,
      steps,
      verification: {
        verified: maxRes < 1e-6,
        details: `Maximum residual error = ${maxRes.toExponential(2)}`,
      },
    };
  } catch (err) {
    return failure(
      err instanceof Error ? err.message : 'Unable to solve system.',
      'An error occurred while processing the system.'
    );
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

  const systemLines = trimmed
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (systemLines.length > 1) {
    return solveLinearSystem(systemLines);
  }

  const ineqMatch = trimmed.match(/^(.*?)(<=|>=|<|>)(.*)$/);

  if (ineqMatch) {
    const [, rawLhs, op, rawRhs] = ineqMatch;
    const diffExpr = `(${normalizeMathExpression(rawLhs)}) - (${normalizeMathExpression(rawRhs)})`;
    const coeffs = extractPolynomialCoefficients(diffExpr, 'x');

    if (coeffs && coeffs.length === 1) {
      const b = coeffs[0];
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
        steps: [{
          title: 'Evaluate Constant Inequality',
          expression: `${fmtNum(b)} ${op} 0`,
          explanation: holds ? 'The statement is always true.' : 'The statement is always false.',
        }],
        verification: { verified: true, details: 'Constant inequality evaluated.' },
      };
    }

    if (coeffs && coeffs.length === 2) {
      const [b, a] = coeffs;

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
          steps: [{
            title: 'Simplify',
            expression: `${fmtNum(b)} ${op} 0`,
            explanation: holds ? 'Statement is always true.' : 'Statement is always false.',
          }],
          verification: { verified: true, details: 'Constant inequality evaluated.' },
        };
      }

      const flip = a < 0;
      const flippedOp = flip
        ? op === '<' ? '>' : op === '<=' ? '>=' : op === '>' ? '<' : '<='
        : op;

      const bound = cleanNum(-b / a, 8);
      const solution = `x ${flippedOp} ${fmtNum(bound)}`;

      return {
        success: true,
        equationType: 'Linear Inequality',
        input: trimmed,
        latexInput: trimmed.replace('<=', '\\le').replace('>=', '\\ge'),
        solutions: [solution],
        exactSolutions: [solution],
        steps: [
          {
            title: 'Standard Form',
            expression: `${fmtNum(a)}x + ${fmtNum(b)} ${op} 0`,
            explanation: 'Moved all terms to the left-hand side.',
          },
          {
            title: flip ? 'Divide by Negative Coefficient' : 'Isolate x',
            expression: solution,
            explanation: flip
              ? 'Dividing by a negative number reverses the inequality sign.'
              : 'Solved the inequality for x.',
          },
        ],
        verification: {
          verified: true,
          details: `Boundary at x = ${fmtNum(bound)}.`,
        },
      };
    }
  }

  const eqParts = normalizeMathExpression(trimmed).split('=');

  if (eqParts.length > 2) {
    return {
      success: false,
      equationType: 'Equation',
      input: trimmed,
      latexInput: trimmed,
      solutions: [],
      exactSolutions: [],
      steps: [],
      verification: { verified: false, details: 'Invalid equation syntax.' },
      error: 'An equation must contain no more than one equals sign.',
    };
  }

  const lhs = eqParts[0] || '0';
  const rhs = eqParts[1] !== undefined ? eqParts[1] : '0';
  const diffExpr = `(${lhs}) - (${rhs})`;

  let latexInput = trimmed;

  try {
    latexInput = `${math.parse(lhs).toTex()} = ${math.parse(rhs).toTex()}`;
  } catch {
    // Keep original input if LaTeX conversion fails.
  }

  const coeffs = extractPolynomialCoefficients(diffExpr, 'x');

  if (coeffs && coeffs.length === 1) {
    const c0 = coeffs[0];

    if (Math.abs(c0) < 1e-10) {
      return {
        success: true,
        equationType: 'Identity',
        input: trimmed,
        latexInput,
        solutions: ['All real numbers (ℝ)'],
        exactSolutions: ['ℝ'],
        steps: [{
          title: 'Simplify',
          expression: '0 = 0',
          explanation: 'Both sides are equal for every real value of x.',
        }],
        verification: { verified: true, details: 'Identity verified.' },
      };
    }

    return {
      success: false,
      equationType: 'Constant Equation',
      input: trimmed,
      latexInput,
      solutions: [],
      exactSolutions: [],
      steps: [{
        title: 'Simplify',
        expression: `${fmtNum(c0)} = 0`,
        explanation: 'A non-zero constant cannot equal zero.',
      }],
      verification: { verified: true, details: 'No solution.' },
      error: 'No solution: the equation is a non-zero constant.',
    };
  }

  if (coeffs && coeffs.length === 2) {
    const [c0, c1] = coeffs;

    if (Math.abs(c1) > 1e-12) {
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
          explanation: 'Moved the constant term to the right-hand side.',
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
  }

  if (coeffs && coeffs.length === 3) {
    const [c, b, a] = coeffs;

    if (Math.abs(a) > 1e-12) {
      const disc = cleanNum(b * b - 4 * a * c, 10);
      const steps: SolveStep[] = [{
        title: 'Standard Quadratic Form',
        expression: `${fmtNum(a)}x^2 ${b >= 0 ? '+' : '-'} ${fmtNum(Math.abs(b))}x ${c >= 0 ? '+' : '-'} ${fmtNum(Math.abs(c))} = 0`,
        explanation: `Identified a = ${fmtNum(a)}, b = ${fmtNum(b)}, c = ${fmtNum(c)}.`,
      }];

      if (disc > 1e-12) {
        const sqrtD = Math.sqrt(disc);
        const r1 = cleanNum((-b + sqrtD) / (2 * a), 10);
        const r2 = cleanNum((-b - sqrtD) / (2 * a), 10);
        const sorted = [r1, r2].sort((u, v) => u - v);

        const isIntRoots =
          Math.abs(a - 1) < 1e-9 &&
          sorted.every((r) => Math.abs(r - Math.round(r)) < 1e-9);

        if (isIntRoots) {
          const f1 = Math.round(sorted[0]);
          const f2 = Math.round(sorted[1]);
          const term1 = f1 >= 0 ? `(x - ${f1})` : `(x + ${Math.abs(f1)})`;
          const term2 = f2 >= 0 ? `(x - ${f2})` : `(x + ${Math.abs(f2)})`;

          steps.push(
            {
              title: 'Factor the Quadratic',
              expression: `${term1}${term2} = 0`,
              explanation: `Found factors with roots ${f1} and ${f2}.`,
            },
            {
              title: 'Apply Zero Product Property',
              expression: `${term1.slice(1, -1)} = 0 \\;\\text{or}\\; ${term2.slice(1, -1)} = 0`,
              explanation: 'Set each factor equal to zero.',
            },
            {
              title: 'Solve for x',
              expression: `x = ${f1},\\; x = ${f2}`,
              explanation: 'Solved both linear factors.',
            }
          );
        } else {
          steps.push(
            {
              title: 'Calculate Discriminant',
              expression: `\\Delta = b^2 - 4ac = ${fmtNum(disc)} > 0`,
              explanation: 'A positive discriminant indicates two distinct real roots.',
            },
            {
              title: 'Apply Quadratic Formula',
              expression: `x = \\frac{-b \\pm \\sqrt{\\Delta}}{2a}`,
              explanation: 'Substituted the coefficients into the quadratic formula.',
            }
          );
        }

        const solutions = sorted.map((r) => `x = ${fmtNum(r)}`);

        return {
          success: true,
          equationType: 'Quadratic Equation (Degree 2)',
          input: trimmed,
          latexInput,
          solutions,
          exactSolutions: solutions,
          steps,
          verification: verifyNumericRoots(diffExpr, sorted),
        };
      }

      if (Math.abs(disc) <= 1e-12) {
        const root = cleanNum(-b / (2 * a), 10);

        steps.push(
          {
            title: 'Calculate Discriminant',
            expression: '\\Delta = b^2 - 4ac = 0',
            explanation: 'The discriminant is zero, so there is one repeated real root.',
          },
          {
            title: 'Solve',
            expression: `x = \\frac{-b}{2a} = ${fmtNum(root)}`,
            explanation: 'Calculated the repeated root.',
          }
        );

        return {
          success: true,
          equationType: 'Quadratic Equation (Double Root)',
          input: trimmed,
          latexInput,
          solutions: [`x = ${fmtNum(root)}`],
          exactSolutions: [`x = ${fmtNum(root)}`],
          steps,
          verification: verifyNumericRoots(diffExpr, [root]),
        };
      }

      const re = cleanNum(-b / (2 * a), 8);
      const im = cleanNum(Math.sqrt(-disc) / Math.abs(2 * a), 8);
      const s1 = `x = ${fmtNum(re)} + ${fmtNum(im)}i`;
      const s2 = `x = ${fmtNum(re)} - ${fmtNum(im)}i`;

      steps.push(
        {
          title: 'Calculate Discriminant',
          expression: `\\Delta = ${fmtNum(disc)} < 0`,
          explanation: 'A negative discriminant indicates two complex conjugate roots.',
        },
        {
          title: 'Compute Complex Roots',
          expression: `x = ${fmtNum(re)} \\pm ${fmtNum(im)}i`,
          explanation: 'Applied the quadratic formula using the imaginary unit.',
        }
      );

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
          details: 'Complex conjugate pair calculated from the quadratic formula.',
        },
      };
    }
  }

  try {
    const f = compileFunctionForGraph(diffExpr);
    if (!f) throw new Error('Could not parse equation.');

    const roots = findRealRootsInRange(f, -100, 100, 3000);

    if (roots.length === 0) {
      return {
        success: false,
        equationType: coeffs
          ? `Polynomial (Degree ${coeffs.length - 1})`
          : 'Transcendental / Nonlinear Equation',
        input: trimmed,
        latexInput,
        solutions: [],
        exactSolutions: [],
        steps: [{
          title: 'Numerical Root Search',
          expression: latexInput,
          explanation: 'No real roots were detected in the search interval [-100, 100].',
        }],
        verification: {
          verified: false,
          details: 'No real roots detected in the selected search interval.',
        },
        error: 'No real roots found in [-100, 100].',
      };
    }

    const solutions = roots.map((r) => `x ≈ ${fmtNum(r)}`);

    return {
      success: true,
      equationType: coeffs
        ? `Polynomial Equation (Degree ${coeffs.length - 1})`
        : /log|ln|^|exp/.test(diffExpr)
          ? 'Exponential / Logarithmic Equation'
          : 'Nonlinear Equation',
      input: trimmed,
      latexInput,
      solutions,
      exactSolutions: solutions,
      steps: [
        {
          title: 'Rewrite as Root-Finding Problem',
          expression: `f(x) = ${lhs} - (${rhs}) = 0`,
          explanation: 'Moved all terms to one side to find the zeros of the function.',
        },
        {
          title: 'Numerical Root Search',
          expression: solutions.join(',\\; '),
          explanation: `Detected ${roots.length} real root(s) using interval scanning and numerical refinement.`,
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
      error: err instanceof Error ? err.message : 'Invalid equation syntax.',
    };
  }
}

function verifyNumericRoots(
  diffExpr: string,
  roots: number[]
): { verified: boolean; details: string } {
  const f = compileFunctionForGraph(diffExpr);

  if (!f) {
    return { verified: false, details: 'Unable to compile verification function.' };
  }

  let maxError = 0;

  for (const root of roots) {
    const value = Math.abs(f(root));

    if (!Number.isFinite(value)) {
      return { verified: false, details: 'A root produced a non-finite residual.' };
    }

    maxError = Math.max(maxError, value);
  }

  return {
    verified: maxError < 1e-5,
    details: `Checked f(root) = 0; maximum residual = ${maxError.toExponential(2)}`,
  };
}

/**
 * Bisection refinement for a bracketed root.
 */
function bisectRoot(
  f: (x: number) => number,
  start: number,
  end: number
): number | null {
  let lo = start;
  let hi = end;
  let fLo = f(lo);
  let fHi = f(hi);

  if (!Number.isFinite(fLo) || !Number.isFinite(fHi)) return null;
  if (Math.abs(fLo) < 1e-12) return lo;
  if (Math.abs(fHi) < 1e-12) return hi;
  if (fLo * fHi > 0) return null;

  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    const fMid = f(mid);

    if (!Number.isFinite(fMid)) return null;
    if (Math.abs(fMid) < 1e-12 || Math.abs(hi - lo) < 1e-12) {
      return mid;
    }

    if (fLo * fMid <= 0) {
      hi = mid;
      fHi = fMid;
    } else {
      lo = mid;
      fLo = fMid;
    }
  }

  return (lo + hi) / 2;
}

/**
 * Refine a possible tangent root using numerical minimization of |f(x)|.
 * This helps detect even-multiplicity roots that do not change sign.
 */
function refineTangentRoot(
  f: (x: number) => number,
  start: number,
  end: number
): number | null {
  let lo = start;
  let hi = end;

  const golden = (Math.sqrt(5) - 1) / 2;
  let x1 = hi - golden * (hi - lo);
  let x2 = lo + golden * (hi - lo);

  const objective = (x: number) => {
    const value = f(x);
    return Number.isFinite(value) ? Math.abs(value) : Infinity;
  };

  let y1 = objective(x1);
  let y2 = objective(x2);

  for (let i = 0; i < 70; i++) {
    if (y1 > y2) {
      lo = x1;
      x1 = x2;
      y1 = y2;
      x2 = lo + golden * (hi - lo);
      y2 = objective(x2);
    } else {
      hi = x2;
      x2 = x1;
      y2 = y1;
      x1 = hi - golden * (hi - lo);
      y1 = objective(x1);
    }
  }

  const candidate = (lo + hi) / 2;
  const residual = objective(candidate);

  return Number.isFinite(residual) && residual < 1e-7
    ? candidate
    : null;
}

export function findRealRootsInRange(
  f: (x: number) => number,
  xMin: number,
  xMax: number,
  samples = 600
): number[] {
  if (
    !Number.isFinite(xMin) ||
    !Number.isFinite(xMax) ||
    xMax <= xMin
  ) {
    return [];
  }

  const safeSamples = Math.max(50, Math.min(20000, Math.floor(samples)));
  const roots: number[] = [];
  const step = (xMax - xMin) / safeSamples;

  const addRoot = (root: number) => {
    if (!Number.isFinite(root)) return;

    const cleaned = cleanNum(root, 8);

    if (!roots.some((existing) => Math.abs(existing - cleaned) < 1e-5)) {
      roots.push(cleaned);
    }
  };

  let prevX = xMin;
  let prevY = f(prevX);

  for (let i = 1; i <= safeSamples; i++) {
    const currentX = xMin + i * step;
    const currentY = f(currentX);

    if (Number.isFinite(currentY) && Math.abs(currentY) < 1e-10) {
      addRoot(currentX);
    }

    if (
      Number.isFinite(prevY) &&
      Number.isFinite(currentY) &&
      prevY * currentY < 0
    ) {
      const root = bisectRoot(f, prevX, currentX);
      if (root !== null) addRoot(root);
    }

    // Detect a local minimum of |f|, which may be a repeated/tangent root.
    if (i >= 2 && Number.isFinite(prevY) && Number.isFinite(currentY)) {
      const beforeX = currentX - 2 * step;
      const beforeY = f(beforeX);

      if (
        Number.isFinite(beforeY) &&
        Math.abs(prevY) <= Math.abs(beforeY) &&
        Math.abs(prevY) <= Math.abs(currentY)
      ) {
        const tangentRoot = refineTangentRoot(
          f,
          beforeX,
          currentX
        );

        if (tangentRoot !== null) addRoot(tangentRoot);
      }
    }

    prevX = currentX;
    prevY = currentY;
  }

  return roots.sort((a, b) => a - b);
}

// ---------- CALCULUS & ALGEBRA LAB ----------

export function computeSymbolicDerivative(
  rawExpr: string,
  variable = 'x',
  order = 1
) {
  if (!Number.isInteger(order) || order < 0 || order > 20) {
    throw new Error('Derivative order must be an integer between 0 and 20.');
  }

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
  if (!Number.isFinite(a) || !Number.isFinite(b)) {
    throw new Error('Integration bounds must be finite numbers.');
  }

  const f = compileFunctionForGraph(rawExpr);
  if (!f) throw new Error('Invalid integrand expression');
  if (a === b) return { value: 0, formatted: '0' };

  const sign = b < a ? -1 : 1;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  const steps = Math.max(2, Math.min(200000, Math.floor(n / 2) * 2));
  const h = (hi - lo) / steps;

  const first = f(lo);
  const last = f(hi);

  if (!Number.isFinite(first) || !Number.isFinite(last)) {
    throw new Error('The integrand is undefined at an integration boundary.');
  }

  let sum = first + last;

  for (let i = 1; i < steps; i++) {
    const value = f(lo + i * h);

    if (!Number.isFinite(value)) {
      throw new Error('The integrand is undefined inside the integration interval.');
    }

    sum += (i % 2 === 0 ? 2 : 4) * value;
  }

  const result = sign * (h / 3) * sum;
  const cleaned = cleanNum(result, 8);

  return {
    value: cleaned,
    formatted: fmtNum(cleaned, 8),
  };
}

export function computeDoubleIntegral(
  rawExpr: string,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  n = 60
): { value: number; formatted: string } {
  if (
    ![xMin, xMax, yMin, yMax].every(Number.isFinite) ||
    xMax === xMin ||
    yMax === yMin
  ) {
    throw new Error('Invalid integration bounds.');
  }

  const cleaned = normalizeMathExpression(rawExpr);
  const compiled = math.compile(cleaned);
  const count = Math.max(2, Math.min(500, Math.floor(n)));
  const hx = (xMax - xMin) / count;
  const hy = (yMax - yMin) / count;

  let total = 0;

  for (let i = 0; i < count; i++) {
    const x = xMin + (i + 0.5) * hx;

    for (let j = 0; j < count; j++) {
      const y = yMin + (j + 0.5) * hy;
      const value = Number(
        compiled.evaluate({ x, y, ln: Math.log, log10: Math.log10 })
      );

      if (!Number.isFinite(value)) {
        throw new Error('The integrand is undefined in the integration region.');
      }

      total += value;
    }
  }

  const result = cleanNum(total * hx * hy, 6);

  return {
    value: result,
    formatted: fmtNum(result, 6),
  };
}

export function computeLimit(
  rawExpr: string,
  target: number | 'inf' | '-inf'
): { value: string; exists: boolean; left: string; right: string } {
  const f = compileFunctionForGraph(rawExpr);
  if (!f) throw new Error('Invalid expression');

  if (target === 'inf' || target === '-inf') {
    const sign = target === 'inf' ? 1 : -1;
    const probes = [1e2, 1e3, 1e4, 1e5, 1e6].map((x) => f(sign * x));
    const last = probes[probes.length - 1];

    if (!Number.isFinite(last)) {
      return {
        value: 'Does not converge',
        exists: false,
        left: '—',
        right: '—',
      };
    }

    if (Math.abs(last) > 1e8) {
      const value = last > 0 ? '∞' : '-∞';
      return { value, exists: true, left: value, right: value };
    }

    const previous = probes[probes.length - 2];

    if (
      Number.isFinite(previous) &&
      Math.abs(last - previous) < 1e-5 * Math.max(1, Math.abs(last))
    ) {
      const value = fmtNum(last, 6);
      return { value, exists: true, left: value, right: value };
    }

    return {
      value: 'Does not converge (numerical estimate)',
      exists: false,
      left: '—',
      right: '—',
    };
  }

  if (!Number.isFinite(target)) {
    throw new Error('Limit target must be a finite number.');
  }

  const eps = [1e-3, 1e-4, 1e-5, 1e-6, 1e-7];
  const leftValues = eps.map((e) => f(target - e));
  const rightValues = eps.map((e) => f(target + e));

  const left = leftValues[leftValues.length - 1];
  const right = rightValues[rightValues.length - 1];

  const formatSide = (value: number): string => {
    if (!Number.isFinite(value)) return 'Undefined';
    if (Math.abs(value) > 1e7) return value > 0 ? '∞' : '-∞';
    return fmtNum(value, 6);
  };

  const leftString = formatSide(left);
  const rightString = formatSide(right);

  const leftStable = leftValues.slice(-3).every(
    (v) => Number.isFinite(v) &&
      Math.abs(v - left) < 1e-3 * Math.max(1, Math.abs(left))
  );

  const rightStable = rightValues.slice(-3).every(
    (v) => Number.isFinite(v) &&
      Math.abs(v - right) < 1e-3 * Math.max(1, Math.abs(right))
  );

  if (
    Number.isFinite(left) &&
    Number.isFinite(right) &&
    leftStable &&
    rightStable &&
    Math.abs(left - right) < 1e-3 * Math.max(1, Math.abs(left), Math.abs(right))
  ) {
    return {
      value: fmtNum((left + right) / 2, 6),
      exists: true,
      left: leftString,
      right: rightString,
    };
  }

  return {
    value: 'Does not exist (L ≠ R)',
    exists: false,
    left: leftString,
    right: rightString,
  };
}

export function computeSummation(
  rawExpr: string,
  variable: string,
  start: number,
  end: number
): { value: number; formatted: string } {
  if (!Number.isFinite(start) || !Number.isFinite(end)) {
    throw new Error('Summation bounds must be finite.');
  }

  const first = Math.round(start);
  const last = Math.round(end);

  if (last < first) {
    throw new Error('Summation end must not be smaller than start.');
  }

  if (last - first > 1000000) {
    throw new Error('Summation range is too large.');
  }

  const compiled = math.compile(normalizeMathExpression(rawExpr));
  let sum = 0;

  for (let k = first; k <= last; k++) {
    const value = Number(
      compiled.evaluate({
        [variable]: k,
        ln: Math.log,
        log10: Math.log10,
      })
    );

    if (!Number.isFinite(value)) {
      throw new Error(`Invalid summation term at ${variable} = ${k}.`);
    }

    sum += value;
  }

  const result = cleanNum(sum, 8);

  return {
    value: result,
    formatted: fmtNum(result, 8),
  };
}

export function computeTaylorSeries(
  rawExpr: string,
  center = 0,
  degree = 5
): string {
  if (!Number.isInteger(degree) || degree < 0 || degree > 20) {
    throw new Error('Taylor degree must be an integer between 0 and 20.');
  }

  const expr = normalizeMathExpression(rawExpr);
  let node = math.parse(expr);
  const terms: string[] = [];
  let factorial = 1;

  for (let n = 0; n <= degree; n++) {
    if (n > 0) {
      factorial *= n;
      node = math.derivative(node, 'x');
    }

    const value = Number(
      node.evaluate({ x: center, ln: Math.log, log10: Math.log10 })
    );

    if (!Number.isFinite(value)) {
      throw new Error('Could not evaluate a Taylor coefficient.');
    }

    const coefficient = cleanNum(value / factorial, 8);
    if (Math.abs(coefficient) < 1e-10) continue;

    const variablePart =
      n === 0
        ? ''
        : center === 0
          ? n === 1
            ? 'x'
            : `x^${n}`
          : n === 1
            ? `(x - ${center})`
            : `(x - ${center})^${n}`;

    const absoluteCoefficient = Math.abs(coefficient);
    const coefficientString =
      variablePart && Math.abs(absoluteCoefficient - 1) < 1e-9
        ? ''
        : fmtNum(absoluteCoefficient, 6);

    const sign =
      coefficient >= 0
        ? terms.length > 0 ? ' + ' : ''
        : terms.length > 0 ? ' - ' : '-';

    terms.push(`${sign}${coefficientString}${variablePart}`);
  }

  return terms.length > 0 ? terms.join('') : '0';
}

export function computeGradient(
  rawExpr: string
): { gx: string; gy: string; gz: string } {
  const expr = normalizeMathExpression(rawExpr);
  const node = math.parse(expr);

  return {
    gx: math.simplify(math.derivative(node, 'x')).toString(),
    gy: math.simplify(math.derivative(node, 'y')).toString(),
    gz: math.simplify(math.derivative(node, 'z')).toString(),
  };
}

export function computeDivergence(
  fx: string,
  fy: string,
  fz: string
): string {
  const dx = math.simplify(
    math.derivative(math.parse(normalizeMathExpression(fx)), 'x')
  ).toString();

  const dy = math.simplify(
    math.derivative(math.parse(normalizeMathExpression(fy)), 'y')
  ).toString();

  const dz = math.simplify(
    math.derivative(math.parse(normalizeMathExpression(fz)), 'z')
  ).toString();

  return math.simplify(`(${dx}) + (${dy}) + (${dz})`).toString();
}

export function simplifyAlgebra(
  rawExpr: string
): { simplified: string; latex: string } {
  const expr = normalizeMathExpression(rawExpr);
  const simplified = math.simplify(expr);

  return {
    simplified: simplified.toString(),
    latex: simplified.toTex(),
  };
}

// ---------- MATRIX & LINEAR ALGEBRA ----------

export function computeMatrixRank(matrix: number[][]): number {
  const m = matrix.length;
  const n = matrix[0]?.length ?? 0;

  if (m === 0 || n === 0) return 0;
  if (matrix.some((row) => row.length !== n)) {
    throw new Error('Matrix rows must have the same number of columns.');
  }

  const mat = matrix.map((row) => [...row]);
  let rank = 0;

  for (let col = 0; col < n && rank < m; col++) {
    let pivot = rank;

    for (let i = rank + 1; i < m; i++) {
      if (Math.abs(mat[i][col]) > Math.abs(mat[pivot][col])) {
        pivot = i;
      }
    }

    if (Math.abs(mat[pivot][col]) < 1e-10) continue;

    [mat[rank], mat[pivot]] = [mat[pivot], mat[rank]];

    const divisor = mat[rank][col];

    for (let j = col; j < n; j++) {
      mat[rank][j] /= divisor;
    }

    for (let i = 0; i < m; i++) {
      if (i !== rank && Math.abs(mat[i][col]) > 1e-10) {
        const factor = mat[i][col];

        for (let j = col; j < n; j++) {
          mat[i][j] -= factor * mat[rank][j];
        }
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
): {
  label: string;
  scalar?: string;
  matrix?: number[][];
  vectors?: string[];
} {
  if (!Array.isArray(A) || A.length === 0) {
    throw new Error('Matrix A must not be empty.');
  }

  if (A.some((row) => !Array.isArray(row) || row.length !== A[0].length)) {
    throw new Error('Matrix A must be rectangular.');
  }

  if (op === 'add' && B) {
    const result = math.add(A, B) as number[][];
    return {
      label: 'A + B',
      matrix: result.map((row) => row.map((v) => cleanNum(v, 6))),
    };
  }

  if (op === 'sub' && B) {
    const result = math.subtract(A, B) as number[][];
    return {
      label: 'A − B',
      matrix: result.map((row) => row.map((v) => cleanNum(v, 6))),
    };
  }

  if (op === 'mul' && B) {
    const result = math.multiply(A, B) as number[][];
    return {
      label: 'A × B',
      matrix: result.map((row) => row.map((v) => cleanNum(v, 6))),
    };
  }

  if (op === 'det') {
    if (A.length !== A[0].length) {
      throw new Error('Determinant requires a square matrix.');
    }

    return {
      label: 'det(A)',
      scalar: fmtNum(Number(math.det(A)), 8),
    };
  }

  if (op === 'inv') {
    if (A.length !== A[0].length) {
      throw new Error('Inverse requires a square matrix.');
    }

    const determinant = Number(math.det(A));

    if (Math.abs(determinant) < 1e-10) {
      throw new Error('Matrix is singular; inverse does not exist.');
    }

    const inverse = math.inv(A) as number[][];

    return {
      label: 'A⁻¹',
      matrix: inverse.map((row) => row.map((v) => cleanNum(v, 6))),
    };
  }

  if (op === 'transpose') {
    const transposed = math.transpose(A) as number[][];

    return {
      label: 'Aᵀ',
      matrix: transposed.map((row) => row.map((v) => cleanNum(v, 6))),
    };
  }

  if (op === 'rank') {
    return {
      label: 'rank(A)',
      scalar: String(computeMatrixRank(A)),
    };
  }

  if (op === 'eigs') {
    if (A.length !== A[0].length) {
      throw new Error('Eigenvalues require a square matrix.');
    }

    const result = math.eigs(A);
    const values = (
      result.values as Array<number | { re: number; im: number }>
    ).map((value) =>
      typeof value === 'number'
        ? fmtNum(value, 5)
        : `${fmtNum(value.re, 4)} ${value.im >= 0 ? '+' : '-'} ${fmtNum(Math.abs(value.im), 4)}i`
    );

    return {
      label: 'Eigenvalues (λ)',
      vectors: values,
    };
  }

  throw new Error('Unsupported matrix operation or missing matrix B.');
}

// ---------- GRAPH ANALYSIS ----------


export function analyzeGraphFunction(
  rawExpr: string,
  xMin: number,
  xMax: number
): FunctionAnalysis {
  const f = compileFunctionForGraph(rawExpr);

  if (
    !f ||
    !Number.isFinite(xMin) ||
    !Number.isFinite(xMax) ||
    xMax <= xMin
  ) {
    return {
      roots: [],
      extrema: [],
      inflections: [],
      yIntercept: null,
      symmetry: null,
      domainNote: 'Invalid expression or range',
      rangeEstimate: null,
    };
  }

  const roots = findRealRootsInRange(f, xMin, xMax, 1000);

  const extrema: Array<{
    x: number;
    y: number;
    type: 'min' | 'max';
  }> = [];

  const inflections: Array<{ x: number; y: number }> = [];

  const samples = 500;
  const h = (xMax - xMin) / samples;

  let minValue = Infinity;
  let maxValue = -Infinity;
  let validCount = 0;

  const normalizedExpr = normalizeMathExpression(
    rawExpr.replace(/^y\s*=\s*/i, '')
  );

  const coefficients = extractPolynomialCoefficients(
    normalizedExpr,
    'x'
  );

  // Direct and accurate vertex detection for quadratic functions.
  if (
    coefficients &&
    coefficients.length === 3 &&
    Math.abs(coefficients[2]) > 1e-12
  ) {
    const [c, b, a] = coefficients;
    const vertexX = -b / (2 * a);

    if (vertexX >= xMin && vertexX <= xMax) {
      const vertexY = f(vertexX);

      if (Number.isFinite(vertexY)) {
        extrema.push({
          x: cleanNum(vertexX, 8),
          y: cleanNum(vertexY, 8),
          type: a > 0 ? 'min' : 'max',
        });

        if (
          Math.abs(vertexY) < 1e-7 &&
          !roots.some((root) => Math.abs(root - vertexX) < 1e-5)
        ) {
          roots.push(cleanNum(vertexX, 8));
          roots.sort((a, b) => a - b);
        }
      }
    }
  }

  const df = (x: number): number => {
    const delta = Math.max(1e-5, Math.abs(x) * 1e-6);
    const left = f(x - delta);
    const right = f(x + delta);

    return Number.isFinite(left) && Number.isFinite(right)
      ? (right - left) / (2 * delta)
      : NaN;
  };

  const d2f = (x: number): number => {
    const delta = 1e-3;
    const left = f(x - delta);
    const center = f(x);
    const right = f(x + delta);

    return Number.isFinite(left) &&
      Number.isFinite(center) &&
      Number.isFinite(right)
      ? (right - 2 * center + left) / (delta * delta)
      : NaN;
  };

  let previousX = xMin + h;
  let previousDf = df(previousX);
  let previousD2f = d2f(previousX);

  for (let i = 1; i < samples; i++) {
    const x = xMin + i * h;
    const y = f(x);

    if (Number.isFinite(y)) {
      validCount++;
      minValue = Math.min(minValue, y);
      maxValue = Math.max(maxValue, y);
    }

    const currentDf = df(x);

    if (
      Number.isFinite(previousDf) &&
      Number.isFinite(currentDf) &&
      previousDf * currentDf < 0
    ) {
      let lo = previousX;
      let hi = x;
      let dLo = previousDf;

      for (let iteration = 0; iteration < 60; iteration++) {
        const mid = (lo + hi) / 2;
        const dMid = df(mid);

        if (!Number.isFinite(dMid)) break;

        if (Math.abs(dMid) < 1e-10) {
          lo = mid;
          hi = mid;
          break;
        }

        if (dLo * dMid <= 0) {
          hi = mid;
        } else {
          lo = mid;
          dLo = dMid;
        }
      }

      const peakX = cleanNum((lo + hi) / 2, 8);
      const peakY = cleanNum(f(peakX), 8);

      if (
        Number.isFinite(peakY) &&
        !extrema.some((item) => Math.abs(item.x - peakX) < 0.05)
      ) {
        extrema.push({
          x: peakX,
          y: peakY,
          type: previousDf < 0 && currentDf > 0 ? 'min' : 'max',
        });

        if (
          Math.abs(peakY) < 1e-5 &&
          !roots.some((root) => Math.abs(root - peakX) < 1e-3)
        ) {
          roots.push(peakX);
          roots.sort((a, b) => a - b);
        }
      }
    }

    const currentD2f = d2f(x);

    if (
      Number.isFinite(previousD2f) &&
      Number.isFinite(currentD2f) &&
      previousD2f * currentD2f < 0
    ) {
      const inflectionX = cleanNum((previousX + x) / 2, 8);
      const inflectionY = cleanNum(f(inflectionX), 8);

      if (
        Number.isFinite(inflectionY) &&
        !inflections.some(
          (point) => Math.abs(point.x - inflectionX) < 0.08
        )
      ) {
        inflections.push({
          x: inflectionX,
          y: inflectionY,
        });
      }
    }

    previousX = x;
    previousDf = currentDf;
    previousD2f = currentD2f;
  }

  const yValue = f(0);
  const yIntercept = Number.isFinite(yValue)
    ? cleanNum(yValue, 5)
    : null;

  let symmetry: string | null = null;

  if (
    coefficients &&
    coefficients.length === 3 &&
    Math.abs(coefficients[2]) > 1e-9
  ) {
    const axis = cleanNum(
      -coefficients[1] / (2 * coefficients[2]),
      4
    );

    symmetry = `x = ${axis}`;
  } else {
    const points = [0.7, 1.4, 2.3];

    const isEven = points.every((point) => {
      const positive = f(point);
      const negative = f(-point);

      return (
        Number.isFinite(positive) &&
        Number.isFinite(negative) &&
        Math.abs(positive - negative) < 1e-5
      );
    });

    const isOdd = points.every((point) => {
      const positive = f(point);
      const negative = f(-point);

      return (
        Number.isFinite(positive) &&
        Number.isFinite(negative) &&
        Math.abs(positive + negative) < 1e-5
      );
    });

    if (isEven) symmetry = 'x = 0 (Even)';
    else if (isOdd) symmetry = 'Origin (Odd)';
  }

  extrema.sort((a, b) => a.x - b.x);
  inflections.sort((a, b) => a.x - b.x);

  return {
    roots: roots.slice(0, 8),
    extrema: extrema.slice(0, 6),
    inflections: inflections.slice(0, 4),
    yIntercept,
    symmetry,
    domainNote:
      validCount >= samples * 0.98
        ? 'ℝ (all sampled x)'
        : 'Restricted (possible asymptotes/discontinuities)',
    rangeEstimate:
      Number.isFinite(minValue) && Number.isFinite(maxValue)
        ? [cleanNum(minValue, 3), cleanNum(maxValue, 3)]
        : null,
  };
}


  const df = (x: number) => {
    const left = f(x - 1e-5);
    const right = f(x + 1e-5);

    return Number.isFinite(left) && Number.isFinite(right)
      ? (right - left) / 2e-5
      : NaN;
  };

  const d2f = (x: number) => {
    const left = f(x - 1e-3);
    const center = f(x);
    const right = f(x + 1e-3);

    return Number.isFinite(left) &&
      Number.isFinite(center) &&
      Number.isFinite(right)
      ? (right - 2 * center + left) / 1e-6
      : NaN;
  };

  let previousDf = df(xMin + h);
  let previousD2f = d2f(xMin + h);

  for (let i = 1; i < samples; i++) {
    const x = xMin + i * h;
    const y = f(x);

    if (Number.isFinite(y)) {
      validCount++;
      minValue = Math.min(minValue, y);
      maxValue = Math.max(maxValue, y);
    }

    const currentDf = df(x);

    if (
      Number.isFinite(previousDf) &&
      Number.isFinite(currentDf) &&
      previousDf * currentDf < 0
    ) {
      let lo = x - h;
      let hi = x;
      let dLo = previousDf;

      for (let iteration = 0; iteration < 35; iteration++) {
        const mid = (lo + hi) / 2;
        const dMid = df(mid);

        if (!Number.isFinite(dMid)) break;

        if (dLo * dMid <= 0) {
          hi = mid;
        } else {
          lo = mid;
          dLo = dMid;
        }
      }

      const peakX = cleanNum((lo + hi) / 2, 5);
      const peakY = cleanNum(f(peakX), 5);

      if (
        Number.isFinite(peakY) &&
        !extrema.some((item) => Math.abs(item.x - peakX) < 0.05)
      ) {
        extrema.push({
          x: peakX,
          y: peakY,
          type: previousDf < 0 && currentDf > 0 ? 'min' : 'max',
        });

        if (
          Math.abs(peakY) < 1e-5 &&
          !roots.some((root) => Math.abs(root - peakX) < 1e-3)
        ) {
          roots.push(peakX);
          roots.sort((a, b) => a - b);
        }
      }
    }

    previousDf = currentDf;

    const currentD2f = d2f(x);

    if (
      Number.isFinite(previousD2f) &&
      Number.isFinite(currentD2f) &&
      previousD2f * currentD2f < 0
    ) {
      const inflectionX = cleanNum(x - h / 2, 5);
      const inflectionY = cleanNum(f(inflectionX), 5);

      if (
        Number.isFinite(inflectionY) &&
        !inflections.some((point) => Math.abs(point.x - inflectionX) < 0.08)
      ) {
        inflections.push({ x: inflectionX, y: inflectionY });
      }
    }

    previousD2f = currentD2f;
  }

  const yValue = f(0);
  const yIntercept = Number.isFinite(yValue) ? cleanNum(yValue, 5) : null;

  let symmetry: string | null = null;

  const coefficients = extractPolynomialCoefficients(
    normalizeMathExpression(rawExpr.replace(/^y\s*=\s*/i, '')),
    'x'
  );

  if (
    coefficients &&
    coefficients.length === 3 &&
    Math.abs(coefficients[2]) > 1e-9
  ) {
    const axis = cleanNum(
      -coefficients[1] / (2 * coefficients[2]),
      4
    );

    symmetry = `x = ${axis}`;
  } else {
    const points = [0.7, 1.4, 2.3];
    const isEven = points.every(
      (point) => Math.abs(f(point) - f(-point)) < 1e-5
    );
    const isOdd = points.every(
      (point) => Math.abs(f(point) + f(-point)) < 1e-5
    );

    if (isEven) symmetry = 'x = 0 (Even)';
    else if (isOdd) symmetry = 'Origin (Odd)';
  }

  return {
    roots: roots.slice(0, 8),
    extrema: extrema.slice(0, 6),
    inflections: inflections.slice(0, 4),
    yIntercept,
    symmetry,
    domainNote:
      validCount >= samples * 0.98
        ? 'ℝ (all sampled x)'
        : 'Restricted (possible asymptotes/discontinuities)',
    rangeEstimate:
      Number.isFinite(minValue) && Number.isFinite(maxValue)
        ? [cleanNum(minValue, 3), cleanNum(maxValue, 3)]
        : null,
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

  const difference = (x: number) => {
    const a = fA(x);
    const b = fB(x);

    return Number.isFinite(a) && Number.isFinite(b)
      ? a - b
      : NaN;
  };

  const roots = findRealRootsInRange(
    difference,
    xMin,
    xMax,
    1000
  );

  return roots
    .map((x) => ({
      x: cleanNum(x, 4),
      y: cleanNum(fA(x), 4),
    }))
    .filter((point) => Number.isFinite(point.y))
    .slice(0, 8);
}
