import { useEffect, useState } from 'react';
import { CheckCircle2, Play, Sigma } from 'lucide-react';
import { AppSettings, EquationSolveResult, HistoryItem } from '../types/calculator';
import { getTranslation } from '../i18n/translations';
import {
  computeDefiniteIntegral,
  computeDivergence,
  computeDoubleIntegral,
  computeGradient,
  computeLimit,
  computeMatrixOperation,
  computeSummation,
  computeSymbolicDerivative,
  computeTaylorSeries,
  simplifyAlgebra,
  solveEquation,
} from '../utils/mathSolver';
import { evaluateExpression } from '../utils/mathEngine';
import { KatexFormula } from './KatexFormula';

interface MathLabViewProps {
  settings: AppSettings;
  onAddHistory: (item: Omit<HistoryItem, 'id' | 'timestamp' | 'favorite'>) => void;
  initialEquation?: string;
}

export function MathLabView({
  settings,
  onAddHistory,
  initialEquation,
}: MathLabViewProps) {
  const t = getTranslation(settings.language);
  const isFa = settings.language === 'fa' || settings.language === 'ar';
  const [section, setSection] = useState<'solver' | 'expression'>('solver');

  // Equation Solver state (clean empty start unless passed an equation)
  const [eqInput, setEqInput] = useState<string>(initialEquation || '');
  const [solveResult, setSolveResult] = useState<EquationSolveResult | null>(() =>
    initialEquation ? solveEquation(initialEquation) : null
  );

  useEffect(() => {
    if (initialEquation) {
      setSection('solver');
      setEqInput(initialEquation);
      setSolveResult(solveEquation(initialEquation));
    }
  }, [initialEquation]);

  // Expression & Calculus state
  const [exprTab, setExprTab] = useState<'basic' | 'calculus' | 'algebra' | 'matrix'>('calculus');
  const [calcOp, setCalcOp] = useState<
    'integral' | 'double-integral' | 'derivative' | 'partial' | 'limit' | 'sum' | 'taylor' | 'vector'
  >('integral');
  const [calcExpr, setCalcExpr] = useState('');
  const [boundA, setBoundA] = useState('0');
  const [boundB, setBoundB] = useState('pi');
  const [boundYMin, setBoundYMin] = useState('0');
  const [boundYMax, setBoundYMax] = useState('1');
  const [vecFy, setVecFy] = useState('y^2');
  const [vecFz, setVecFz] = useState('z');
  const [exprOutput, setExprOutput] = useState<{ label: string; value: string; latex?: string } | null>(null);
  const [exprError, setExprError] = useState<string | null>(null);

  // Matrix state (2x2 or 3x3)
  const [matSize, setMatSize] = useState<2 | 3>(2);
  const [matA, setMatA] = useState<number[][]>([
    [4, 7],
    [2, 6],
  ]);
  const [matB, setMatB] = useState<number[][]>([
    [1, 2],
    [3, 4],
  ]);
  const [matOutput, setMatOutput] = useState<{
    label: string;
    scalar?: string;
    matrix?: number[][];
    vectors?: string[];
  } | null>(null);

  const handleSolve = () => {
    const res = solveEquation(eqInput);
    setSolveResult(res);
    if (res.success && settings.autoSaveHistory) {
      onAddHistory({
        expression: eqInput,
        result: res.solutions.join(', '),
        latex: res.latexInput,
        category: 'solver',
      });
    }
  };

  const parseBound = (val: string): number => {
    const r = evaluateExpression(val, { angleUnit: 'rad' });
    return r.ok ? Number(r.value) : Number(val);
  };

  const handleRunExpression = () => {
    setExprError(null);
    try {
      if (exprTab === 'basic') {
        const res = evaluateExpression(calcExpr, {
          angleUnit: settings.angleUnit,
          precision: settings.precision,
        });
        if (!res.ok) throw new Error(res.errorMessage || t.errorInvalidInput);
        setExprOutput({ label: calcExpr, value: res.value, latex: res.latex });
        onAddHistory({ expression: calcExpr, result: res.value, category: 'scientific' });
        return;
      }

      if (exprTab === 'algebra') {
        const res = simplifyAlgebra(calcExpr);
        setExprOutput({ label: 'Simplified', value: res.simplified, latex: res.latex });
        onAddHistory({ expression: `simplify(${calcExpr})`, result: res.simplified, category: 'calculus' });
        return;
      }

      if (exprTab === 'calculus') {
        if (calcOp === 'integral') {
          const a = parseBound(boundA);
          const b = parseBound(boundB);
          const res = computeDefiniteIntegral(calcExpr, a, b);
          setExprOutput({
            label: `∫[${boundA}, ${boundB}] ${calcExpr} dx`,
            value: res.formatted,
            latex: `\\int_{${boundA}}^{${boundB}} (${calcExpr})\\,dx = ${res.formatted}`,
          });
          onAddHistory({
            expression: `∫[${boundA},${boundB}] ${calcExpr}`,
            result: res.formatted,
            category: 'calculus',
          });
        } else if (calcOp === 'double-integral') {
          const x1 = parseBound(boundA);
          const x2 = parseBound(boundB);
          const y1 = parseBound(boundYMin);
          const y2 = parseBound(boundYMax);
          const res = computeDoubleIntegral(calcExpr, x1, x2, y1, y2);
          setExprOutput({
            label: `∬ ${calcExpr} dx dy`,
            value: res.formatted,
            latex: `\\iint (${calcExpr})\\,dx\\,dy = ${res.formatted}`,
          });
        } else if (calcOp === 'derivative') {
          const res = computeSymbolicDerivative(calcExpr, 'x', 1);
          setExprOutput({
            label: `d/dx (${calcExpr})`,
            value: res.result,
            latex: `\\frac{d}{dx}(${calcExpr}) = ${res.latex}`,
          });
          onAddHistory({ expression: `d/dx(${calcExpr})`, result: res.result, category: 'calculus' });
        } else if (calcOp === 'partial') {
          const dx = computeSymbolicDerivative(calcExpr, 'x', 1);
          const dy = computeSymbolicDerivative(calcExpr, 'y', 1);
          setExprOutput({
            label: `∂f/∂x & ∂f/∂y`,
            value: `∂/∂x = ${dx.result}  |  ∂/∂y = ${dy.result}`,
            latex: `\\frac{\\partial f}{\\partial x} = ${dx.latex},\\quad \\frac{\\partial f}{\\partial y} = ${dy.latex}`,
          });
        } else if (calcOp === 'limit') {
          const tgt =
            boundA === 'inf' || boundA === '∞'
              ? 'inf'
              : boundA === '-inf'
                ? '-inf'
                : parseBound(boundA);
          const res = computeLimit(calcExpr, tgt);
          setExprOutput({
            label: `lim x→${boundA} (${calcExpr})`,
            value: `${res.value} (L: ${res.left}, R: ${res.right})`,
            latex: `\\lim_{x \\to ${boundA}} (${calcExpr}) = ${res.value}`,
          });
        } else if (calcOp === 'sum') {
          const a = parseBound(boundA);
          const b = parseBound(boundB);
          const res = computeSummation(calcExpr, 'k', a, b);
          setExprOutput({
            label: `Σ_{k=${boundA}}^{${boundB}} ${calcExpr}`,
            value: res.formatted,
            latex: `\\sum_{k=${boundA}}^{${boundB}} (${calcExpr}) = ${res.formatted}`,
          });
        } else if (calcOp === 'taylor') {
          const center = parseBound(boundA);
          const poly = computeTaylorSeries(calcExpr, center, 5);
          setExprOutput({
            label: `Taylor (x₀ = ${boundA}, deg 5)`,
            value: poly,
            latex: `P_5(x) = ${poly}`,
          });
        } else if (calcOp === 'vector') {
          const grad = computeGradient(calcExpr);
          const div = computeDivergence(calcExpr, vecFy, vecFz);
          setExprOutput({
            label: 'Gradient ∇f & Divergence ∇·F',
            value: `∇f = (${grad.gx}, ${grad.gy}, ${grad.gz})  |  ∇·F = ${div}`,
          });
        }
      }
    } catch (err) {
      setExprError(err instanceof Error ? err.message : t.errorInvalidInput);
    }
  };

  const handleMatrixOp = (op: 'add' | 'sub' | 'mul' | 'det' | 'inv' | 'transpose' | 'rank' | 'eigs') => {
    setExprError(null);
    try {
      const aSlice = matA.slice(0, matSize).map((r) => r.slice(0, matSize));
      const bSlice = matB.slice(0, matSize).map((r) => r.slice(0, matSize));
      const res = computeMatrixOperation(op, aSlice, bSlice);
      setMatOutput(res);
      onAddHistory({
        expression: `${res.label} (${matSize}×${matSize})`,
        result: res.scalar || res.vectors?.join(', ') || JSON.stringify(res.matrix),
        category: 'matrix',
      });
    } catch (err) {
      setExprError(err instanceof Error ? err.message : 'Matrix error');
    }
  };

  const resizeMatrix = (size: 2 | 3) => {
    setMatSize(size);
    if (size === 3 && matA.length < 3) {
      setMatA([
        [matA[0][0], matA[0][1], 0],
        [matA[1][0], matA[1][1], 0],
        [0, 0, 1],
      ]);
      setMatB([
        [matB[0][0], matB[0][1], 0],
        [matB[1][0], matB[1][1], 0],
        [0, 0, 1],
      ]);
    }
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Top Section Toggle */}
      <div className="inline-flex self-start p-1 rounded-xl bg-slate-200/80 dark:bg-slate-900 border border-slate-300 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setSection('solver')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            section === 'solver'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          {t.equationSolver}
        </button>
        <button
          type="button"
          onClick={() => setSection('expression')}
          className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
            section === 'expression'
              ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-400'
          }`}
        >
          {t.expressionLab}
        </button>
      </div>

      {section === 'solver' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Input & Keypad Column */}
          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="rounded-3xl bg-white dark:bg-[#0A1226] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              <div className="flex gap-2" dir="ltr">
                <input
                  type="text"
                  value={eqInput}
                  aria-label="Equation input"
                  onChange={(e) => setEqInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSolve();
                  }}
                  placeholder="x^2 - 5*x + 6 = 0"
                  className="flex-1 min-w-0 px-4 py-3 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-base text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="button"
                  onClick={handleSolve}
                  className="px-5 py-3 rounded-2xl text-white font-semibold text-sm shrink-0 shadow-md"
                  style={{ backgroundColor: 'var(--calc-accent)' }}
                >
                  {t.solve}
                </button>
              </div>

              {/* Built-in Math Keypad for Solver */}
              <div className="grid grid-cols-5 gap-1.5" dir="ltr">
                {['x', 'y', '^2', '^', 'sqrt(', '=', '+', '-', '*', '(', ')', ';', '<=', '>=', 'log('].map(
                  (tok) => (
                    <button
                      key={tok}
                      type="button"
                      onClick={() => setEqInput((prev) => prev + tok)}
                      className="h-9 rounded-xl font-mono text-xs bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-500/40"
                    >
                      {tok}
                    </button>
                  )
                )}
              </div>

              {/* Example Presets */}
              <div className="space-y-1.5">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Examples:
                </div>
                <div className="flex flex-wrap gap-1.5" dir="ltr">
                  {[
                    'x^2 - 5*x + 6 = 0',
                    '3*x + 7 = 22',
                    '2*x + y = 5; x - y = 1',
                    'x^3 - 6*x^2 + 11*x - 6 = 0',
                    '2*x - 4 > 6',
                    'e^x = 10',
                  ].map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => {
                        setEqInput(ex);
                        setSolveResult(solveEquation(ex));
                      }}
                      className="px-2.5 py-1 rounded-lg text-xs font-mono bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-blue-500/50"
                    >
                      {ex}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Solutions & Steps Column */}
          <div className="lg:col-span-7 flex flex-col gap-4">
            <div className="rounded-3xl bg-white dark:bg-[#0A1226] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              {!solveResult ? (
                <div className="py-10 text-center space-y-2 text-sm text-slate-500 dark:text-slate-400">
                  <Sigma className="w-8 h-8 mx-auto text-blue-500/70" />
                  <p>
                    {isFa
                      ? 'معادله، نامعادله یا دستگاه معادلات خود را وارد کرده و دکمه «حل» را بزنید تا پاسخ و مراحل گام‌به‌گام نمایش داده شود.'
                      : 'Enter an equation, system, or inequality and press Solve to compute verified step-by-step solutions.'}
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-medium text-blue-600 dark:text-blue-400">
                      {solveResult.equationType}
                    </span>
                    {solveResult.verification.verified && (
                      <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {t.verifiedTrue}
                      </span>
                    )}
                  </div>

                  {solveResult.error ? (
                    <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-sm">
                      {solveResult.error}
                    </div>
                  ) : (
                    <>
                      <div>
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                          {t.solutions}:
                        </h3>
                        <div
                          data-testid="solver-solutions"
                          className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950/80 border border-slate-200 dark:border-slate-800 flex flex-wrap gap-6"
                          dir="ltr"
                        >
                          {solveResult.solutions.map((sol, idx) => (
                            <span
                              key={idx}
                              className="font-mono text-xl font-bold text-slate-900 dark:text-white"
                            >
                              {sol}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div>
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
                          {t.steps}:
                        </h3>
                        <div className="space-y-3" dir="ltr">
                          {solveResult.steps.map((step, i) => (
                            <div
                              key={i}
                              className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800"
                            >
                              <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                                {i + 1}. {step.title}
                              </div>
                              <div className="my-2 text-slate-800 dark:text-blue-200 overflow-x-auto">
                                <KatexFormula latex={step.expression} />
                              </div>
                              <div className="text-xs text-slate-600 dark:text-slate-400">
                                {step.explanation}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="text-xs font-mono text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800" dir="ltr">
                        {t.verification}: {solveResult.verification.details}
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      ) : (
        /* Expression & Calculus / Algebra / Matrix Lab */
        <div className="space-y-4">
          {/* Sub-tabs */}
          <div className="flex flex-wrap gap-2">
            {(
              [
                { id: 'basic', label: t.tabBasic },
                { id: 'calculus', label: t.tabCalculus },
                { id: 'algebra', label: t.tabAlgebra },
                { id: 'matrix', label: t.tabMatrix },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setExprTab(tab.id)}
                className={`px-4 py-2 rounded-xl text-sm font-medium border transition-colors ${
                  exprTab === tab.id
                    ? 'text-white border-transparent'
                    : 'bg-white dark:bg-[#0A1226] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
                style={exprTab === tab.id ? { backgroundColor: 'var(--calc-accent)' } : undefined}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {exprTab === 'matrix' ? (
            <div className="rounded-3xl bg-white dark:bg-[#0A1226] border border-slate-200 dark:border-slate-800 p-5 space-y-5">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  {t.tabMatrix} ({matSize}×{matSize})
                </span>
                <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                  {([2, 3] as const).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => resizeMatrix(sz)}
                      className={`px-3 py-1 rounded-lg text-xs font-mono font-semibold ${
                        matSize === sz
                          ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                          : 'text-slate-500'
                      }`}
                    >
                      {sz}×{sz}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6" dir="ltr">
                {[
                  { label: 'Matrix A', data: matA, setter: setMatA },
                  { label: 'Matrix B', data: matB, setter: setMatB },
                ].map((m) => (
                  <div key={m.label} className="space-y-2">
                    <div className="text-xs font-mono font-semibold text-slate-500 dark:text-slate-400">
                      {m.label}
                    </div>
                    <div
                      className="grid gap-2"
                      style={{ gridTemplateColumns: `repeat(${matSize}, minmax(0, 1fr))` }}
                    >
                      {m.data.slice(0, matSize).map((row, rIdx) =>
                        row.slice(0, matSize).map((val, cIdx) => (
                          <input
                            key={`${rIdx}-${cIdx}`}
                            type="number"
                            value={val}
                            aria-label={`${m.label} row ${rIdx + 1} col ${cIdx + 1}`}
                            onChange={(e) => {
                              const nextVal = Number(e.target.value);
                              m.setter((prev) =>
                                prev.map((r, ri) =>
                                  ri === rIdx
                                    ? r.map((c, ci) => (ci === cIdx ? nextVal : c))
                                    : r
                                )
                              );
                            }}
                            className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-center text-slate-900 dark:text-white"
                          />
                        ))
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-2" dir="ltr">
                {(
                  [
                    ['add', 'A + B'],
                    ['sub', 'A − B'],
                    ['mul', 'A × B'],
                    ['det', 'det(A)'],
                    ['inv', 'A⁻¹'],
                    ['transpose', 'Aᵀ'],
                    ['rank', 'rank(A)'],
                    ['eigs', 'Eigenvalues(A)'],
                  ] as const
                ).map(([op, label]) => (
                  <button
                    key={op}
                    type="button"
                    onClick={() => handleMatrixOp(op)}
                    className="px-3.5 py-2 rounded-xl text-xs font-mono font-semibold text-white shadow-sm"
                    style={{ backgroundColor: 'var(--calc-accent)' }}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {exprError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-sm">
                  {exprError}
                </div>
              )}

              {matOutput && (
                <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2" dir="ltr">
                  <div className="text-xs font-mono text-blue-500 font-semibold">{matOutput.label}</div>
                  {matOutput.scalar && (
                    <div className="text-2xl font-mono font-bold text-slate-900 dark:text-white">
                      {matOutput.scalar}
                    </div>
                  )}
                  {matOutput.vectors && (
                    <div className="text-lg font-mono font-semibold text-slate-900 dark:text-white">
                      {matOutput.vectors.join(' , ')}
                    </div>
                  )}
                  {matOutput.matrix && (
                    <div className="inline-grid gap-2 p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
                      style={{ gridTemplateColumns: `repeat(${matOutput.matrix[0]?.length || 2}, minmax(48px, auto))` }}>
                      {matOutput.matrix.flat().map((v, i) => (
                        <span key={i} className="font-mono text-center px-2 py-1 text-slate-900 dark:text-white tabular-nums">
                          {v}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-3xl bg-white dark:bg-[#0A1226] border border-slate-200 dark:border-slate-800 p-5 space-y-4">
              {exprTab === 'calculus' && (
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-2" dir="ltr">
                  {(
                    [
                      ['integral', '∫ dx'],
                      ['double-integral', '∬'],
                      ['derivative', 'd/dx'],
                      ['partial', '∂/∂x'],
                      ['limit', 'lim'],
                      ['sum', 'Σ'],
                      ['taylor', 'Taylor'],
                      ['vector', '∇f / ∇·F'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setCalcOp(id)}
                      className={`h-10 rounded-xl font-mono text-xs font-semibold border transition-colors ${
                        calcOp === id
                          ? 'text-white border-transparent'
                          : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                      style={calcOp === id ? { backgroundColor: 'var(--calc-accent)' } : undefined}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}

              {/* Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3" dir="ltr">
                <div className="sm:col-span-6">
                  <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                    {calcOp === 'vector' && exprTab === 'calculus' ? 'f(x, y, z) / Fx' : 'Expression f(x)'}
                  </label>
                  <input
                    type="text"
                    value={calcExpr}
                    onChange={(e) => setCalcExpr(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-sm text-slate-900 dark:text-white"
                  />
                </div>

                {exprTab === 'calculus' && (calcOp === 'integral' || calcOp === 'double-integral' || calcOp === 'sum') && (
                  <>
                    <div className="sm:col-span-3">
                      <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                        Lower (a / k₀)
                      </label>
                      <input
                        type="text"
                        value={boundA}
                        onChange={(e) => setBoundA(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-sm text-slate-900 dark:text-white"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                        Upper (b / n)
                      </label>
                      <input
                        type="text"
                        value={boundB}
                        onChange={(e) => setBoundB(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-sm text-slate-900 dark:text-white"
                      />
                    </div>
                  </>
                )}

                {exprTab === 'calculus' && calcOp === 'double-integral' && (
                  <>
                    <div className="sm:col-span-3">
                      <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">y min</label>
                      <input
                        type="text"
                        value={boundYMin}
                        onChange={(e) => setBoundYMin(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-sm text-slate-900 dark:text-white"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">y max</label>
                      <input
                        type="text"
                        value={boundYMax}
                        onChange={(e) => setBoundYMax(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-sm text-slate-900 dark:text-white"
                      />
                    </div>
                  </>
                )}

                {exprTab === 'calculus' && (calcOp === 'limit' || calcOp === 'taylor') && (
                  <div className="sm:col-span-3">
                    <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                      {calcOp === 'limit' ? 'x → target (or inf)' : 'Center x₀'}
                    </label>
                    <input
                      type="text"
                      value={boundA}
                      onChange={(e) => setBoundA(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-sm text-slate-900 dark:text-white"
                    />
                  </div>
                )}

                {exprTab === 'calculus' && calcOp === 'vector' && (
                  <>
                    <div className="sm:col-span-3">
                      <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Fy</label>
                      <input
                        type="text"
                        value={vecFy}
                        onChange={(e) => setVecFy(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-sm text-slate-900 dark:text-white"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">Fz</label>
                      <input
                        type="text"
                        value={vecFz}
                        onChange={(e) => setVecFz(e.target.value)}
                        className="w-full px-3 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-sm text-slate-900 dark:text-white"
                      />
                    </div>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={handleRunExpression}
                className="w-full sm:w-auto px-6 py-2.5 rounded-xl text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-md"
                style={{ backgroundColor: 'var(--calc-accent)' }}
              >
                <Play className="w-4 h-4" />
                <span>{t.evaluate}</span>
              </button>

              {exprError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-500 text-sm">
                  {exprError}
                </div>
              )}

              {exprOutput && (
                <div className="p-5 rounded-2xl bg-slate-100 dark:bg-[#070E20] border border-slate-200 dark:border-slate-800 space-y-2" dir="ltr">
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <Sigma className="w-3.5 h-3.5 text-blue-500" />
                    <span>{exprOutput.label}</span>
                  </div>
                  {exprOutput.latex && (
                    <div className="text-lg text-slate-900 dark:text-blue-200 overflow-x-auto">
                      <KatexFormula latex={exprOutput.latex} displayMode />
                    </div>
                  )}
                  <div className="text-2xl font-mono font-bold text-slate-900 dark:text-white text-right">
                    {exprOutput.value}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
