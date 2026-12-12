import { useCallback, useEffect, useState } from 'react';
import {
  BookmarkPlus,
  Check,
  Copy,
  Delete,
  FlaskConical,
} from 'lucide-react';
import {
  AngleUnit,
  AppSettings,
  CalcMode,
  DisplayBackgroundConfig,
  HistoryItem,
  SavedFormula,
} from '../types/calculator';
import { evaluateExpression, evaluateLiveExpression } from '../utils/mathEngine';
import { formatDigits, formatDisplayNumber, getTranslation } from '../i18n/translations';
import { triggerKeyFeedback } from '../utils/feedback';
import { KatexFormula } from './KatexFormula';
import { MoonlitBackdrop } from './MoonlitBackdrop';
import { IconCalculator, IconHistory, IconMathAi, IconScientific } from './AppIcons';

const DEFAULT_COSMOS_BACKDROP = '/src/assets/images/calc_display_cosmos_1797062472470.jpg';

interface CalculatorViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onAddHistory: (item: Omit<HistoryItem, 'id' | 'timestamp' | 'favorite'>) => void;
  onSaveFormula: (name: string, expression: string) => void;
  onAskAi?: (expression: string) => void;
  onOpenSolver?: (equation: string) => void;
  recentHistory: HistoryItem[];
  savedFormulas?: SavedFormula[];
  initialExpression?: string;
  onClearInitialExpression?: () => void;
  displayBackground?: DisplayBackgroundConfig;
}

export function CalculatorView({
  settings,
  onUpdateSettings,
  onAddHistory,
  onSaveFormula,
  onAskAi,
  onOpenSolver,
  recentHistory,
  savedFormulas = [],
  initialExpression,
  onClearInitialExpression,
  displayBackground,
}: CalculatorViewProps) {
  const t = getTranslation(settings.language);
  const isFa = settings.language === 'fa' || settings.language === 'ar';
  const [mode, setMode] = useState<CalcMode>('standard');
  const [expression, setExpression] = useState<string>('');
  const [result, setResult] = useState<string>('0');
  const [lastAns, setLastAns] = useState<string>('0');
  const [exactResult, setExactResult] = useState<string | undefined>(undefined);
  const [latexPreview, setLatexPreview] = useState<string | undefined>(undefined);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [memory, setMemory] = useState<number>(0);
  const [hasMemory, setHasMemory] = useState<boolean>(false);
  const [secondLayer, setSecondLayer] = useState<boolean>(false);
  const [hypLayer, setHypLayer] = useState<boolean>(false);
  const [copied, setCopied] = useState<boolean>(false);
  const [showSavePrompt, setShowSavePrompt] = useState<boolean>(false);
  const [formulaTitle, setFormulaTitle] = useState<string>('');
  const [lastEvaluated, setLastEvaluated] = useState<boolean>(false);
  const [isPartialLive, setIsPartialLive] = useState<boolean>(false);
  const [backdropFailed, setBackdropFailed] = useState<boolean>(false);

  const resolveAnsTokens = useCallback(
    (raw: string) => raw.replace(/\bAns\b/gi, `(${lastAns || '0'})`),
    [lastAns]
  );

  useEffect(() => {
    if (initialExpression) {
      setExpression(initialExpression);
      const evalRes = evaluateExpression(initialExpression, {
        angleUnit: settings.angleUnit,
        precision: settings.precision,
        scientificThreshold: settings.scientificThreshold,
      });
      if (evalRes.ok) {
        setResult(evalRes.value);
        setExactResult(evalRes.exact);
        setLatexPreview(evalRes.latex);
        setErrorMsg(null);
      }
      onClearInitialExpression?.();
    }
  }, [
    initialExpression,
    onClearInitialExpression,
    settings.angleUnit,
    settings.precision,
    settings.scientificThreshold,
  ]);

  // Real-time live evaluation on every expression keystroke or button press
  useEffect(() => {
    const live = evaluateLiveExpression(resolveAnsTokens(expression), {
      angleUnit: settings.angleUnit,
      precision: settings.precision,
      scientificThreshold: settings.scientificThreshold,
    });

    if (live.ok) {
      setResult(live.value);
      setExactResult(live.exact);
      setLatexPreview(live.latex);
      setIsPartialLive(live.isPartial);
      setErrorMsg(null);
    } else if (live.errorCode === 'DIV_ZERO' || live.errorCode === 'OVERFLOW') {
      setErrorMsg(
        live.errorCode === 'DIV_ZERO' ? t.errorDivByZero : t.errorInvalidInput
      );
      setIsPartialLive(false);
    }
  }, [
    expression,
    resolveAnsTokens,
    settings.angleUnit,
    settings.precision,
    settings.scientificThreshold,
    t.errorDivByZero,
    t.errorInvalidInput,
  ]);

  const runEvaluate = useCallback(
    (exprToRun: string, commitToHistory: boolean) => {
      const res = evaluateExpression(resolveAnsTokens(exprToRun), {
        angleUnit: settings.angleUnit,
        precision: settings.precision,
        scientificThreshold: settings.scientificThreshold,
      });

      if (res.ok) {
        setResult(res.value);
        setLastAns(res.value);
        setExactResult(res.exact);
        setLatexPreview(res.latex);
        setIsPartialLive(false);
        setErrorMsg(null);
        if (commitToHistory && settings.autoSaveHistory && exprToRun.trim()) {
          onAddHistory({
            expression: exprToRun,
            result: res.value,
            exactResult: res.exact,
            latex: res.latex,
            category: mode,
          });
        }
      } else if (commitToHistory) {
        setErrorMsg(
          res.errorCode === 'DIV_ZERO' ? t.errorDivByZero : t.errorInvalidInput
        );
      }
      return res;
    },
    [
      mode,
      onAddHistory,
      settings.angleUnit,
      settings.autoSaveHistory,
      settings.precision,
      settings.scientificThreshold,
      t.errorDivByZero,
      t.errorInvalidInput,
    ]
  );

  const appendToken = useCallback(
    (token: string, isOperator = false) => {
      triggerKeyFeedback(settings.soundEnabled, settings.hapticEnabled, false);
      setErrorMsg(null);
      setExpression((prev) => {
        if (lastEvaluated && isOperator && result && !errorMsg) {
          setLastEvaluated(false);
          return result + token;
        }
        if (lastEvaluated && !isOperator && !['(', ')', '^', '%', '!'].includes(token)) {
          setLastEvaluated(false);
          return token;
        }
        setLastEvaluated(false);
        if (prev === '0' && /^\d$/.test(token)) {
          return token;
        }
        return prev + token;
      });
    },
    [errorMsg, lastEvaluated, result, settings.hapticEnabled, settings.soundEnabled]
  );

  const handleClear = useCallback(() => {
    triggerKeyFeedback(settings.soundEnabled, settings.hapticEnabled, false);
    setExpression('');
    setResult('0');
    setExactResult(undefined);
    setLatexPreview(undefined);
    setErrorMsg(null);
    setLastEvaluated(false);
    setIsPartialLive(false);
  }, [settings.hapticEnabled, settings.soundEnabled]);

  const handleBackspace = useCallback(() => {
    triggerKeyFeedback(settings.soundEnabled, settings.hapticEnabled, false);
    setErrorMsg(null);
    setLastEvaluated(false);
    setExpression((prev) => prev.slice(0, -1));
  }, [settings.hapticEnabled, settings.soundEnabled]);

  const handleEquals = useCallback(() => {
    if (!expression.trim()) return;
    triggerKeyFeedback(settings.soundEnabled, settings.hapticEnabled, true);
    const res = runEvaluate(expression, true);
    if (res.ok) {
      setLastEvaluated(true);
    }
  }, [expression, runEvaluate, settings.hapticEnabled, settings.soundEnabled]);

  const handleToggleSign = () => {
    triggerKeyFeedback(settings.soundEnabled, settings.hapticEnabled, false);
    setExpression((prev) => {
      if (!prev) return '-';
      if (prev.startsWith('-(') && prev.endsWith(')')) return prev.slice(2, -1);
      if (prev.startsWith('-')) return prev.slice(1);
      return `-(${prev})`;
    });
  };

  const handleMemory = (action: 'MC' | 'MR' | 'M+' | 'M-' | 'MS') => {
    triggerKeyFeedback(settings.soundEnabled, settings.hapticEnabled, false);
    const numericResult = Number(result);
    if (action === 'MC') {
      setMemory(0);
      setHasMemory(false);
    } else if (action === 'MR') {
      if (hasMemory) {
        appendToken(String(memory));
      }
    } else if (action === 'MS' && Number.isFinite(numericResult)) {
      setMemory(numericResult);
      setHasMemory(true);
    } else if (action === 'M+' && Number.isFinite(numericResult)) {
      setMemory((m) => m + numericResult);
      setHasMemory(true);
    } else if (action === 'M-' && Number.isFinite(numericResult)) {
      setMemory((m) => m - numericResult);
      setHasMemory(true);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (/^[0-9.()]$/.test(e.key)) {
        e.preventDefault();
        appendToken(e.key);
      } else if (e.key === '+') {
        e.preventDefault();
        appendToken(' + ', true);
      } else if (e.key === '-') {
        e.preventDefault();
        appendToken(' - ', true);
      } else if (e.key === '*') {
        e.preventDefault();
        appendToken(' × ', true);
      } else if (e.key === '/') {
        e.preventDefault();
        appendToken(' ÷ ', true);
      } else if (e.key === '^') {
        e.preventDefault();
        appendToken('^', true);
      } else if (e.key === '%') {
        e.preventDefault();
        appendToken('%', true);
      } else if (e.key === 'Enter' || e.key === '=') {
        e.preventDefault();
        handleEquals();
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        handleClear();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [appendToken, handleBackspace, handleClear, handleEquals]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(result);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  const keyHeightClass =
    settings.buttonSize === 'compact'
      ? 'h-12 text-base'
      : settings.buttonSize === 'large'
        ? 'h-16 text-xl'
        : 'h-14 sm:h-[60px] text-lg sm:text-xl';

  const sciKeyClass =
    settings.buttonSize === 'compact'
      ? 'h-9 text-xs'
      : settings.buttonSize === 'large'
        ? 'h-12 text-sm'
        : 'h-10 text-xs sm:text-sm';

  const displayFormatted = formatDisplayNumber(result, settings.numeralFormat, true);
  const exprFormatted = expression ? formatDigits(expression, settings.numeralFormat) : '';

  const angleOptions: AngleUnit[] = ['deg', 'rad', 'gra'];

  const customBgImage = displayBackground?.imageUrl;
  const useCosmosArt =
    !customBgImage &&
    settings.showBackdropArt &&
    settings.theme === 'dark' &&
    !backdropFailed;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Main Precision Calculator Stage */}
      <div className="lg:col-span-7 xl:col-span-8 flex flex-col gap-3.5">
        {/* Top Mode & Memory Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center p-1 rounded-2xl bg-slate-200/80 dark:bg-[#0B1326] border border-slate-300/80 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setMode('standard')}
              className={`px-4 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap shrink-0 ${
                mode === 'standard'
                  ? 'bg-white dark:bg-[#172544] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <IconCalculator className="w-4 h-4" />
              <span>{t.modeStandard}</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('scientific')}
              className={`px-4 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center gap-2 whitespace-nowrap shrink-0 ${
                mode === 'scientific'
                  ? 'bg-white dark:bg-[#172544] text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <IconScientific className="w-4 h-4" />
              <span>{t.modeScientific}</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            {hasMemory && (
              <span className="text-xs font-mono tabular-nums text-blue-600 dark:text-blue-300">
                M = {formatDisplayNumber(String(memory), settings.numeralFormat)}
              </span>
            )}
            <button
              type="button"
              onClick={() => setShowSavePrompt((s) => !s)}
              aria-label={t.saveFormula}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-white dark:bg-[#0B1326] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-blue-500/50 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <BookmarkPlus className="w-3.5 h-3.5 text-blue-500" />
              <span>{t.saveFormula}</span>
            </button>
          </div>
        </div>

        {/* Save Formula Inline Drawer */}
        {showSavePrompt && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!expression.trim()) return;
              onSaveFormula(formulaTitle.trim() || expression, expression);
              setFormulaTitle('');
              setShowSavePrompt(false);
            }}
            className="flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-slate-100 dark:bg-[#0B1326] border border-slate-200 dark:border-slate-800"
          >
            <input
              type="text"
              value={formulaTitle}
              onChange={(e) => setFormulaTitle(e.target.value)}
              placeholder={t.formulaName}
              className="flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl text-sm font-semibold text-white transition-colors"
              style={{ backgroundColor: 'var(--calc-accent)' }}
            >
              {t.saveFormula}
            </button>
          </form>
        )}

        {/* Primary 8K Instrument Display Panel */}
        <div
          className="instrument-panel relative overflow-hidden rounded-3xl border border-slate-200 dark:border-slate-700/70 bg-white dark:bg-[#050811]"
          style={
            displayBackground?.bgColor
              ? { backgroundColor: displayBackground.bgColor }
              : undefined
          }
        >
          {customBgImage ? (
            <>
              <img
                src={customBgImage}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full pointer-events-none select-none"
                style={{
                  objectFit: displayBackground.fit || 'cover',
                  objectPosition: displayBackground.position || 'center',
                  opacity: displayBackground.opacity ?? 0.78,
                }}
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#050811]/90 via-[#050811]/45 to-[#050811]/20 pointer-events-none"
              />
            </>
          ) : useCosmosArt ? (
            <>
              <img
                src={DEFAULT_COSMOS_BACKDROP}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                onError={() => setBackdropFailed(true)}
                className="absolute inset-0 w-full h-full object-cover object-center opacity-70 pointer-events-none select-none"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#050811]/92 via-[#050811]/55 to-[#050811]/25 pointer-events-none"
              />
            </>
          ) : (
            settings.showBackdropArt &&
            settings.theme === 'dark' && (
              <MoonlitBackdrop className="absolute inset-0 w-full h-full opacity-90" />
            )
          )}

          <div className="relative z-10 p-5 sm:p-6 flex flex-col justify-between min-h-[188px] sm:min-h-[214px]">
            {/* Telemetry Header Row (Clean Unboxed Typography) */}
            <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-300">
              <div className="flex items-center gap-2.5">
                {mode === 'scientific' && (
                  <span className="font-mono uppercase tracking-wider text-blue-600 dark:text-sky-300 font-semibold flex items-center gap-1">
                    <FlaskConical className="w-3.5 h-3.5" />
                    {settings.angleUnit.toUpperCase()}
                  </span>
                )}
                {exactResult && (
                  <span className="font-mono text-emerald-600 dark:text-emerald-300">
                    {t.exactForm}: {exactResult}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {expression.trim() && onAskAi && (
                  <button
                    type="button"
                    onClick={() =>
                      onAskAi(
                        expression.includes('=')
                          ? expression
                          : `${expression} = ${result}`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/30 text-sky-700 dark:text-sky-200 transition-colors font-medium"
                  >
                    <IconMathAi className="w-4 h-4" />
                    <span>{isFa ? 'توضیح با AI' : 'Explain AI'}</span>
                  </button>
                )}
                {expression.includes('=') && onOpenSolver && (
                  <button
                    type="button"
                    onClick={() => onOpenSolver(expression)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-indigo-500/20 border border-indigo-400/35 text-indigo-700 dark:text-indigo-200 font-medium"
                  >
                    <span>{t.solve}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCopy}
                  aria-label={t.copyResult}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-200/80 dark:bg-white/10 hover:bg-slate-300/80 dark:hover:bg-white/20 text-slate-800 dark:text-slate-100 transition-colors font-medium"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? t.copied : t.copyResult}</span>
                </button>
              </div>
            </div>

            {/* Editable Formula + KaTeX Preview */}
            <div className="mt-3 flex flex-col items-end gap-1.5" dir="ltr">
              {mode === 'scientific' && latexPreview && expression.trim() && (
                <div className="text-slate-600 dark:text-sky-200/90 text-base sm:text-lg max-w-full overflow-x-auto">
                  <KatexFormula latex={latexPreview} />
                </div>
              )}

              <input
                type="text"
                value={exprFormatted}
                placeholder={formatDigits('0', settings.numeralFormat)}
                aria-label="Expression input"
                onChange={(e) => {
                  setLastEvaluated(false);
                  setErrorMsg(null);
                  setExpression(e.target.value);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleEquals();
                  }
                }}
                className="w-full bg-transparent text-right font-mono text-xl sm:text-2xl text-slate-700 dark:text-slate-200 placeholder:text-slate-400/60 focus:outline-none"
              />
            </div>

            {/* Real-Time Automatic Live Result Readout */}
            <div className="mt-2 flex items-baseline justify-end gap-2" dir="ltr">
              {errorMsg ? (
                <p className="text-rose-600 dark:text-rose-400 text-lg sm:text-xl font-semibold">
                  {errorMsg}
                </p>
              ) : (
                <output
                  key={displayFormatted}
                  data-testid="calc-result"
                  className={`animate-calc-result font-mono tabular-nums font-bold tracking-tight break-all text-right ${
                    lastEvaluated || !expression.trim()
                      ? 'text-4xl sm:text-5xl text-slate-900 dark:text-white'
                      : 'text-3xl sm:text-4xl text-slate-800 dark:text-slate-100'
                  }`}
                >
                  {expression.trim() && (
                    <span className="text-blue-600 dark:text-sky-400 mr-2 font-normal">
                      {isPartialLive ? '≈' : '='}
                    </span>
                  )}
                  {displayFormatted}
                </output>
              )}
            </div>
          </div>
        </div>

        {/* Memory Row (Standard) or Angle Unit Bar (Scientific) */}
        {mode === 'standard' ? (
          <div className="grid grid-cols-5 gap-2" dir="ltr">
            {(['MC', 'MR', 'M+', 'M-', 'MS'] as const).map((memBtn) => (
              <button
                key={memBtn}
                type="button"
                onClick={() => handleMemory(memBtn)}
                className="keycap-fn h-10 rounded-xl font-mono text-xs sm:text-sm font-semibold border border-slate-200/80 dark:border-slate-700/70 text-slate-700 dark:text-slate-200"
              >
                {memBtn}
              </button>
            ))}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2" dir="ltr">
            <div className="grid grid-cols-3 gap-1.5 flex-1 min-w-[200px] p-1 rounded-xl bg-slate-100 dark:bg-[#0B1326] border border-slate-200 dark:border-slate-800">
              {angleOptions.map((u) => (
                <button
                  key={u}
                  type="button"
                  onClick={() => onUpdateSettings({ angleUnit: u })}
                  className={`py-1.5 rounded-lg text-xs sm:text-sm font-semibold capitalize transition-colors ${
                    settings.angleUnit === u
                      ? 'text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                  style={
                    settings.angleUnit === u
                      ? { backgroundColor: 'var(--calc-accent)' }
                      : undefined
                  }
                >
                  {u === 'deg' ? 'Deg' : u === 'rad' ? 'Rad' : 'Gra'}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => appendToken('Ans', false)}
                className="keycap-fn px-3 py-2 rounded-xl text-xs font-mono font-semibold border border-slate-200 dark:border-slate-700/70 text-sky-700 dark:text-sky-300"
              >
                Ans
              </button>
              <button
                type="button"
                onClick={() => setSecondLayer((s) => !s)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                  secondLayer
                    ? 'text-white border-transparent'
                    : 'keycap-fn border-slate-200 dark:border-slate-700/70 text-slate-700 dark:text-slate-200'
                }`}
                style={secondLayer ? { backgroundColor: 'var(--calc-accent)' } : undefined}
              >
                2nd
              </button>
              <button
                type="button"
                onClick={() => setHypLayer((s) => !s)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors ${
                  hypLayer
                    ? 'text-white border-transparent'
                    : 'keycap-fn border-slate-200 dark:border-slate-700/70 text-slate-700 dark:text-slate-200'
                }`}
                style={hypLayer ? { backgroundColor: 'var(--calc-accent)' } : undefined}
              >
                Hyp
              </button>
            </div>
          </div>
        )}

        {/* Scientific Function Pad */}
        {mode === 'scientific' && (
          <div className="grid grid-cols-5 gap-2" dir="ltr">
            {(
              [
                {
                  label: hypLayer ? (secondLayer ? 'asinh' : 'sinh') : secondLayer ? 'sin⁻¹' : 'sin',
                  token: hypLayer ? (secondLayer ? 'asinh(' : 'sinh(') : secondLayer ? 'asin(' : 'sin(',
                },
                {
                  label: hypLayer ? (secondLayer ? 'acosh' : 'cosh') : secondLayer ? 'cos⁻¹' : 'cos',
                  token: hypLayer ? (secondLayer ? 'acosh(' : 'cosh(') : secondLayer ? 'acos(' : 'cos(',
                },
                {
                  label: hypLayer ? (secondLayer ? 'atanh' : 'tanh') : secondLayer ? 'tan⁻¹' : 'tan',
                  token: hypLayer ? (secondLayer ? 'atanh(' : 'tanh(') : secondLayer ? 'atan(' : 'tan(',
                },
                { label: secondLayer ? '10ˣ' : 'log', token: secondLayer ? '10^(' : 'log(' },
                { label: secondLayer ? 'eˣ' : 'ln', token: secondLayer ? 'e^(' : 'ln(' },

                { label: secondLayer ? 'nPr' : '√', token: secondLayer ? 'nPr(' : 'sqrt(' },
                { label: secondLayer ? 'nCr' : 'x²', token: secondLayer ? 'nCr(' : '^2' },
                { label: secondLayer ? 'n!' : 'x³', token: secondLayer ? '!' : '^3' },
                { label: secondLayer ? '|x|' : '³√', token: secondLayer ? 'abs(' : 'nthRoot(' },
                { label: secondLayer ? '1/x' : 'xʸ', token: secondLayer ? '1/(' : '^' },

                { label: 'e', token: 'e' },
                { label: 'π', token: 'π' },
                { label: '(', token: '(' },
                { label: ')', token: ')' },
                { label: secondLayer ? 'i' : 'EE', token: secondLayer ? 'i' : 'e' },
              ] as Array<{ label: string; token: string }>
            ).map((btn) => (
              <button
                key={btn.label}
                type="button"
                onClick={() => appendToken(btn.token, false)}
                className={`keycap-fn ${sciKeyClass} rounded-xl font-mono font-medium border border-slate-200/80 dark:border-slate-700/70 text-slate-800 dark:text-slate-100`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        )}

        {/* Primary 3D Sculpted Keypad */}
        <div className="grid grid-cols-4 gap-2.5 sm:gap-3" dir="ltr">
          <button
            type="button"
            onClick={handleClear}
            className={`keycap-fn ${keyHeightClass} rounded-2xl font-bold border border-indigo-200 dark:border-indigo-500/40 text-indigo-700 dark:text-indigo-200`}
          >
            C
          </button>
          <button
            type="button"
            onClick={handleToggleSign}
            className={`keycap-fn ${keyHeightClass} rounded-2xl font-semibold border border-slate-200 dark:border-slate-700/70 text-slate-800 dark:text-slate-100`}
          >
            ±
          </button>
          <button
            type="button"
            onClick={() => appendToken('%', true)}
            className={`keycap-fn ${keyHeightClass} rounded-2xl font-semibold border border-slate-200 dark:border-slate-700/70 text-slate-800 dark:text-slate-100`}
          >
            %
          </button>
          <button
            type="button"
            onClick={() => appendToken(' ÷ ', true)}
            aria-label="Divide"
            className={`keycap-op ${keyHeightClass} rounded-2xl font-bold text-white`}
          >
            ÷
          </button>

          {['7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => appendToken(d)}
              className={`keycap-num ${keyHeightClass} rounded-2xl font-mono font-bold border border-slate-200/90 dark:border-slate-700/70 text-slate-900 dark:text-white`}
            >
              {formatDigits(d, settings.numeralFormat)}
            </button>
          ))}
          <button
            type="button"
            onClick={() => appendToken(' × ', true)}
            aria-label="Multiply"
            className={`keycap-op ${keyHeightClass} rounded-2xl font-bold text-white`}
          >
            ×
          </button>

          {['4', '5', '6'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => appendToken(d)}
              className={`keycap-num ${keyHeightClass} rounded-2xl font-mono font-bold border border-slate-200/90 dark:border-slate-700/70 text-slate-900 dark:text-white`}
            >
              {formatDigits(d, settings.numeralFormat)}
            </button>
          ))}
          <button
            type="button"
            onClick={() => appendToken(' - ', true)}
            aria-label="Subtract"
            className={`keycap-op ${keyHeightClass} rounded-2xl font-bold text-white`}
          >
            −
          </button>

          {['1', '2', '3'].map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => appendToken(d)}
              className={`keycap-num ${keyHeightClass} rounded-2xl font-mono font-bold border border-slate-200/90 dark:border-slate-700/70 text-slate-900 dark:text-white`}
            >
              {formatDigits(d, settings.numeralFormat)}
            </button>
          ))}
          <button
            type="button"
            onClick={() => appendToken(' + ', true)}
            aria-label="Add"
            className={`keycap-op ${keyHeightClass} rounded-2xl font-bold text-white`}
          >
            +
          </button>

          <button
            type="button"
            onClick={() => appendToken('0')}
            className={`keycap-num ${keyHeightClass} rounded-2xl font-mono font-bold border border-slate-200/90 dark:border-slate-700/70 text-slate-900 dark:text-white`}
          >
            {formatDigits('0', settings.numeralFormat)}
          </button>
          <button
            type="button"
            onClick={() => appendToken('.')}
            className={`keycap-num ${keyHeightClass} rounded-2xl font-mono font-bold border border-slate-200/90 dark:border-slate-700/70 text-slate-900 dark:text-white`}
          >
            .
          </button>
          <button
            type="button"
            onClick={handleBackspace}
            aria-label={t.backspace}
            className={`keycap-num ${keyHeightClass} rounded-2xl flex items-center justify-center border border-slate-200/90 dark:border-slate-700/70 text-slate-700 dark:text-slate-200`}
          >
            <Delete className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={handleEquals}
            aria-label="Equals"
            className={`keycap-op ${keyHeightClass} rounded-2xl font-bold text-white`}
          >
            =
          </button>
        </div>

        {/* Quick parentheses + Ans strip for standard mode */}
        {mode === 'standard' && (
          <div className="grid grid-cols-5 gap-2" dir="ltr">
            {[
              { label: '(', token: '(' },
              { label: ')', token: ')' },
              { label: '√(', token: 'sqrt(' },
              { label: 'xʸ', token: '^' },
              { label: 'Ans', token: 'Ans' },
            ].map((b) => (
              <button
                key={b.label}
                type="button"
                onClick={() => appendToken(b.token)}
                className="keycap-fn h-10 rounded-xl font-mono text-xs font-semibold border border-slate-200/80 dark:border-slate-700/70 text-slate-700 dark:text-slate-200"
              >
                {b.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Desktop Side Tape: Live History + Real Scientific Constants / User Formulas */}
      <aside className="lg:col-span-5 xl:col-span-4 flex flex-col gap-4">
        <div className="instrument-panel rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#081022] p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <IconHistory className="w-4 h-4" />
              <span>{t.historyTitle}</span>
            </h2>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {recentHistory.length}
            </span>
          </div>

          {recentHistory.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
              {t.noHistory}
            </p>
          ) : (
            <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
              {recentHistory.slice(0, 12).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setExpression(item.expression);
                    setResult(item.result);
                    setExactResult(item.exactResult);
                    setErrorMsg(null);
                  }}
                  className="w-full text-left p-3 rounded-xl bg-slate-50 dark:bg-[#0D162D] border border-slate-200/70 dark:border-slate-800 hover:border-blue-500/40 transition-colors"
                  dir="ltr"
                >
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
                    {item.expression}
                  </div>
                  <div className="text-base font-mono font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    = {formatDisplayNumber(item.result, settings.numeralFormat)}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Scientific Constants Pad & User-Saved Formulas */}
        <div className="instrument-panel rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#081022] p-4 sm:p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            {isFa ? 'ثابت‌های استاندارد علمی' : 'Scientific Constants'}
          </h3>
          <div className="grid grid-cols-2 gap-2" dir="ltr">
            {[
              { symbol: 'π', name: 'Pi', token: 'π' },
              { symbol: 'e', name: 'Euler', token: 'e' },
              { symbol: 'φ', name: 'Golden', token: '1.6180339887' },
              { symbol: 'c', name: 'Light m/s', token: '299792458' },
            ].map((c) => (
              <button
                key={c.symbol}
                type="button"
                onClick={() => appendToken(c.token)}
                className="px-3 py-2 rounded-xl text-left bg-slate-50 dark:bg-[#0D162D] border border-slate-200/80 dark:border-slate-800 hover:border-blue-500/40 transition-colors flex items-center justify-between gap-2"
              >
                <span className="font-mono font-bold text-blue-600 dark:text-sky-400 text-sm">
                  {c.symbol}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {c.name}
                </span>
              </button>
            ))}
          </div>

          {savedFormulas.length > 0 && (
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                {t.savedFormulasTitle}
              </div>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {savedFormulas.slice(0, 6).map((sf) => (
                  <button
                    key={sf.id}
                    type="button"
                    onClick={() => setExpression(sf.expression)}
                    className="w-full text-start px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-[#0D162D] border border-slate-200/80 dark:border-slate-800 hover:border-blue-500/40 truncate"
                  >
                    <span className="font-semibold text-slate-800 dark:text-slate-100">
                      {sf.name}
                    </span>
                    <span className="block font-mono text-[11px] text-blue-500 truncate" dir="ltr">
                      {sf.expression}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
