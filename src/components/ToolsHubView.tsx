import { useEffect, useState, ComponentType } from 'react';
import {
  ArrowLeft,
  Percent,
  Activity,
  Dice5,
  Shapes,
  Superscript,
  Cpu,
  DollarSign,
} from 'lucide-react';
import { AppSettings } from '../types/calculator';
import { getTranslation } from '../i18n/translations';
import { apiUrl } from '../utils/apiClient';
import {
  IconCalculus,
  IconDate,
  IconElectrical,
  IconEquations,
  IconFinance,
  IconFractions,
  IconGeometry,
  IconGeometry3D,
  IconGraphing,
  IconMatrix,
  IconPhysics,
  IconPrimes,
  IconProgrammer,
  IconStats,
  IconTime,
  IconTrigonometry,
  IconUnits,
  IconVectors,
} from './AppIcons';
import {
  UNIT_CATALOG,
  UnitCategory,
  computeBMI,
  computeCircle,
  computeCompoundInterest,
  computeCone,
  computeCylinder,
  computeIdealGasPressure,
  computeLinearRegression,
  computeLoanInstallment,
  computeOhmsLaw,
  computePhysicsMechanics,
  computePythagorean,
  computeSphere,
  computeStatistics,
  computeVector3D,
  convertBase,
  convertUnit,
  gcdNumber,
  gregorianToJalali,
  isPrime,
  lcmNumber,
  primeFactorization,
} from '../utils/toolsEngine';

type ToolId =
  | 'unit'
  | 'currency'
  | 'date'
  | 'finance'
  | 'percentage'
  | 'primes'
  | 'matrix'
  | 'stats'
  | 'probability'
  | 'complex'
  | 'base'
  | 'fractions'
  | 'powers'
  | 'bmi'
  | 'geometry'
  | 'trigonometry'
  | 'vectors'
  | 'geometry3d'
  | 'time'
  | 'physics'
  | 'electrical'
  | 'engineering'
  | 'graphing_link'
  | 'solver_link'
  | 'calculus_link';

interface ToolsHubViewProps {
  settings: AppSettings;
  onOpenMatrixLab: () => void;
  onOpenGraphing?: () => void;
  onOpenSolver?: () => void;
}

export function ToolsHubView({
  settings,
  onOpenMatrixLab,
  onOpenGraphing,
  onOpenSolver,
}: ToolsHubViewProps) {
  const t = getTranslation(settings.language);
  const [activeTool, setActiveTool] = useState<ToolId | null>(null);
  const isFa = settings.language === 'fa' || settings.language === 'ar';

  const tools: Array<{
    id: ToolId;
    label: string;
    icon: ComponentType<{ className?: string }>;
    glow: string;
  }> = [
    { id: 'graphing_link', label: isFa ? 'نمودار دوبعدی و سه‌بعدی' : '2D & 3D Graphing', icon: IconGraphing, glow: 'from-emerald-500/20 to-sky-500/20' },
    { id: 'solver_link', label: isFa ? 'حل‌کننده معادلات' : 'Equation Solver', icon: IconEquations, glow: 'from-indigo-500/20 to-blue-500/20' },
    { id: 'calculus_link', label: isFa ? 'مشتق، انتگرال و حد' : 'Calculus & Limits', icon: IconCalculus, glow: 'from-sky-500/20 to-amber-500/20' },
    { id: 'fractions', label: isFa ? 'ماشین‌حساب کسری' : 'Fractions', icon: IconFractions, glow: 'from-blue-500/20 to-cyan-500/20' },
    { id: 'powers', label: isFa ? 'توان و ریشه' : 'Powers & Roots', icon: Superscript, glow: 'from-indigo-500/20 to-violet-500/20' },
    { id: 'percentage', label: isFa ? 'محاسبه درصد' : 'Percentage', icon: Percent, glow: 'from-amber-500/20 to-orange-500/20' },
    { id: 'finance', label: isFa ? 'مالی و اقساط وام' : 'Finance & Loan', icon: IconFinance, glow: 'from-amber-500/20 to-yellow-500/20' },
    { id: 'unit', label: t.toolUnit, icon: IconUnits, glow: 'from-sky-500/20 to-cyan-500/20' },
    { id: 'currency', label: t.toolCurrency, icon: DollarSign, glow: 'from-yellow-500/20 to-amber-500/20' },
    { id: 'date', label: t.toolDate, icon: IconDate, glow: 'from-rose-500/20 to-pink-500/20' },
    { id: 'time', label: t.toolTime, icon: IconTime, glow: 'from-slate-500/20 to-sky-500/20' },
    { id: 'primes', label: t.toolPrimes, icon: IconPrimes, glow: 'from-blue-500/20 to-indigo-500/20' },
    { id: 'matrix', label: t.toolMatrix, icon: IconMatrix, glow: 'from-indigo-500/20 to-emerald-500/20' },
    { id: 'stats', label: t.toolStats, icon: IconStats, glow: 'from-emerald-500/20 to-blue-500/20' },
    { id: 'probability', label: isFa ? 'احتمال و ترکیب' : 'Probability', icon: Dice5, glow: 'from-emerald-500/20 to-teal-500/20' },
    { id: 'complex', label: t.toolComplex, icon: Shapes, glow: 'from-purple-500/20 to-fuchsia-500/20' },
    { id: 'base', label: isFa ? 'برنامه‌نویسی و مبنا' : 'Programmer / Base', icon: IconProgrammer, glow: 'from-emerald-500/20 to-green-500/20' },
    { id: 'geometry', label: isFa ? 'هندسه دوبعدی' : '2D Geometry', icon: IconGeometry, glow: 'from-cyan-500/20 to-sky-500/20' },
    { id: 'geometry3d', label: isFa ? 'احجام سه‌بعدی' : '3D Solids', icon: IconGeometry3D, glow: 'from-blue-500/20 to-indigo-500/20' },
    { id: 'trigonometry', label: isFa ? 'مثلثات پیشرفته' : 'Trigonometry', icon: IconTrigonometry, glow: 'from-purple-500/20 to-pink-500/20' },
    { id: 'vectors', label: isFa ? 'بردارها و ماتریس فضایی' : 'Vectors 2D/3D', icon: IconVectors, glow: 'from-pink-500/20 to-sky-500/20' },
    { id: 'physics', label: t.toolPhysics, icon: IconPhysics, glow: 'from-violet-500/20 to-emerald-500/20' },
    { id: 'electrical', label: isFa ? 'برق و الکترونیک' : 'Electrical & Circuits', icon: IconElectrical, glow: 'from-amber-500/20 to-yellow-500/20' },
    { id: 'engineering', label: isFa ? 'مهندسی مکانیک و سیالات' : 'Mechanical Eng.', icon: Cpu, glow: 'from-slate-500/20 to-blue-500/20' },
    { id: 'bmi', label: t.toolBmi, icon: Activity, glow: 'from-teal-500/20 to-emerald-500/20' },
  ];

  if (activeTool === 'matrix') {
    onOpenMatrixLab();
    setActiveTool(null);
    return null;
  }

  return (
    <div className="space-y-4">
      {!activeTool ? (
        <div className="space-y-4">
          <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
            {tools.map((tool) => {
              const Icon = tool.icon;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => {
                    if (tool.id === 'matrix' || tool.id === 'calculus_link') {
                      onOpenMatrixLab();
                    } else if (tool.id === 'graphing_link') {
                      onOpenGraphing?.();
                    } else if (tool.id === 'solver_link') {
                      onOpenSolver?.();
                    } else {
                      setActiveTool(tool.id);
                    }
                  }}
                  className="instrument-panel group flex flex-col items-center justify-center gap-3 p-4 sm:p-5 rounded-3xl bg-white dark:bg-[#081022] border border-slate-200 dark:border-slate-800/90 hover:border-blue-500/50 active:scale-[0.98] transition-all"
                >
                  <span
                    className={`w-13 h-13 rounded-2xl bg-gradient-to-br ${tool.glow} border border-white/10 flex items-center justify-center shadow-inner group-hover:scale-105 transition-transform`}
                  >
                    <Icon className="w-7 h-7" />
                  </span>
                  <span className="text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 text-center leading-tight">
                    {tool.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <button
            type="button"
            onClick={() => setActiveTool(null)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm font-medium text-slate-700 dark:text-slate-200 hover:border-blue-500/40"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{t.backToTools}</span>
          </button>

          <div className="rounded-3xl bg-white dark:bg-[#0A1226] border border-slate-200 dark:border-slate-800 p-5 sm:p-6">
            {activeTool === 'unit' && <UnitToolPanel />}
            {activeTool === 'currency' && <CurrencyToolPanel />}
            {activeTool === 'date' && <DateToolPanel />}
            {activeTool === 'finance' && <FinanceToolPanel />}
            {activeTool === 'percentage' && <PercentageToolPanel />}
            {activeTool === 'primes' && <PrimeToolPanel />}
            {activeTool === 'stats' && <StatsToolPanel />}
            {activeTool === 'probability' && <ProbabilityToolPanel />}
            {activeTool === 'complex' && <ComplexToolPanel />}
            {activeTool === 'base' && <BaseToolPanel />}
            {activeTool === 'fractions' && <FractionToolPanel />}
            {activeTool === 'powers' && <PowerRootToolPanel />}
            {activeTool === 'bmi' && <BmiToolPanel />}
            {activeTool === 'geometry' && <GeometryToolPanel />}
            {activeTool === 'geometry3d' && <GeometryToolPanel />}
            {activeTool === 'trigonometry' && <TrigonometryToolPanel />}
            {activeTool === 'vectors' && <GeometryToolPanel />}
            {activeTool === 'time' && <TimeToolPanel />}
            {activeTool === 'physics' && <PhysicsToolPanel />}
            {activeTool === 'electrical' && <ElectricalToolPanel />}
            {activeTool === 'engineering' && <EngineeringToolPanel />}
          </div>
        </div>
      )}
    </div>
  );
}

function UnitToolPanel() {
  const categories = Object.keys(UNIT_CATALOG) as UnitCategory[];
  const [cat, setCat] = useState<UnitCategory>('length');
  const [fromId, setFromId] = useState('km');
  const [toId, setToId] = useState('m');
  const [val, setVal] = useState('1');

  const units = UNIT_CATALOG[cat];
  const result = (() => {
    const n = Number(val);
    if (!Number.isFinite(n)) return '—';
    try {
      return String(convertUnit(cat, n, fromId, toId));
    } catch {
      return '—';
    }
  })();

  return (
    <div className="space-y-4" dir="ltr">
      <div className="flex flex-wrap gap-1.5">
        {categories.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => {
              setCat(c);
              setFromId(UNIT_CATALOG[c][0].id);
              setToId(UNIT_CATALOG[c][1]?.id || UNIT_CATALOG[c][0].id);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-medium capitalize border ${
              cat === c
                ? 'text-white border-transparent'
                : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
            }`}
            style={cat === c ? { backgroundColor: 'var(--calc-accent)' } : undefined}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
        <div>
          <label className="block text-xs text-slate-500 mb-1">Value</label>
          <input
            type="number"
            value={val}
            onChange={(e) => setVal(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-slate-900 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">From</label>
          <select
            value={fromId}
            onChange={(e) => setFromId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
          >
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">To</label>
          <select
            value={toId}
            onChange={(e) => setToId(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
          >
            {units.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-2xl font-bold text-slate-900 dark:text-white">
        {val || 0} {fromId} = {result} {toId}
      </div>
    </div>
  );
}

function CurrencyToolPanel() {
  const [amount, setAmount] = useState('100');
  const [from, setFrom] = useState('USD');
  const [to, setTo] = useState('EUR');
  const [rates, setRates] = useState<Record<string, number>>({ USD: 1, EUR: 0.92, GBP: 0.79, JPY: 152.4, IRR: 685000 });
  const [source, setSource] = useState('loading');

  useEffect(() => {
    fetch(apiUrl(`/api/currency?base=${encodeURIComponent(from)}`))
      .then((r) => r.json())
      .then((data) => {
        if (data.rates) {
          setRates(data.rates);
          setSource(data.source || 'offline-reference');
        }
      })
      .catch(() => setSource('offline-reference'));
  }, [from]);

  const rate = rates[to] ?? 1;
  const converted = ((Number(amount) || 0) * rate).toFixed(2);
  const currencies = Object.keys(rates).slice(0, 30);

  return (
    <div className="space-y-4" dir="ltr">
      <div className="text-xs text-slate-500 dark:text-slate-400">
        Rate Source: <span className="font-mono text-blue-500">{source}</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input
          type="number"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-slate-900 dark:text-white"
        />
        <select
          value={from}
          onChange={(e) => setFrom(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
        >
          {['USD', 'EUR', 'GBP', 'TRY', 'AED', 'IRR', 'JPY', 'CNY'].map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
        <select
          value={to}
          onChange={(e) => setTo(e.target.value)}
          className="px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white"
        >
          {currencies.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>
      <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-2xl font-bold text-slate-900 dark:text-white">
        {amount} {from} = {converted} {to}
      </div>
    </div>
  );
}

function DateToolPanel() {
  const [d1, setD1] = useState('2025-03-21');
  const [d2, setD2] = useState('2026-03-21');
  const diffDays = Math.round(
    (new Date(d2).getTime() - new Date(d1).getTime()) / (1000 * 60 * 60 * 24)
  );
  const parts = d1.split('-').map(Number);
  const jalali =
    parts.length === 3 && parts.every((n) => !Number.isNaN(n))
      ? gregorianToJalali(parts[0], parts[1], parts[2])
      : [1404, 1, 1];

  return (
    <div className="space-y-4" dir="ltr">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-slate-500 mb-1">Start Date</label>
          <input
            type="date"
            value={d1}
            onChange={(e) => setD1(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-slate-900 dark:text-white"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">End Date</label>
          <input
            type="date"
            value={d2}
            onChange={(e) => setD2(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-slate-900 dark:text-white"
          />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500">Difference</div>
          <div className="text-2xl font-mono font-bold text-slate-900 dark:text-white">
            {Number.isFinite(diffDays) ? `${diffDays} days` : '—'}
          </div>
        </div>
        <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
          <div className="text-xs text-slate-500">Jalali / Persian Date (Start)</div>
          <div className="text-2xl font-mono font-bold text-slate-900 dark:text-white">
            {jalali[0]}/{String(jalali[1]).padStart(2, '0')}/{String(jalali[2]).padStart(2, '0')}
          </div>
        </div>
      </div>
    </div>
  );
}

function FinanceToolPanel() {
  const [principal, setPrincipal] = useState('10000');
  const [rate, setRate] = useState('12');
  const [years, setYears] = useState('5');
  const [months, setMonths] = useState('36');

  const ci = computeCompoundInterest(Number(principal) || 0, Number(rate) || 0, Number(years) || 0, 12);
  const loan = computeLoanInstallment(Number(principal) || 0, Number(rate) || 0, Math.max(1, Number(months) || 1));

  return (
    <div className="space-y-4" dir="ltr">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div>
          <label className="block text-xs text-slate-500 mb-1">Principal</label>
          <input type="number" value={principal} onChange={(e) => setPrincipal(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-slate-900 dark:text-white" />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Annual Rate (%)</label>
          <input type="number" value={rate} onChange={(e) => setRate(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-slate-900 dark:text-white" />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Compound Years</label>
          <input type="number" value={years} onChange={(e) => setYears(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-slate-900 dark:text-white" />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Loan Months</label>
          <input type="number" value={months} onChange={(e) => setMonths(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-slate-900 dark:text-white" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1 font-mono">
          <div className="text-xs text-blue-500 font-semibold">Compound Interest (Monthly)</div>
          <div className="text-xl font-bold text-slate-900 dark:text-white">Final: {ci.finalAmount.toLocaleString()}</div>
          <div className="text-sm text-slate-500">Interest: {ci.totalInterest.toLocaleString()}</div>
        </div>
        <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1 font-mono">
          <div className="text-xs text-emerald-500 font-semibold">Loan Installment</div>
          <div className="text-xl font-bold text-slate-900 dark:text-white">Monthly: {loan.monthlyPayment.toLocaleString()}</div>
          <div className="text-sm text-slate-500">Total Interest: {loan.totalInterest.toLocaleString()}</div>
        </div>
      </div>
    </div>
  );
}

function PrimeToolPanel() {
  const [n, setN] = useState('360');
  const [m, setM] = useState('48');
  const num = Math.max(1, Math.floor(Number(n) || 1));
  const num2 = Math.max(1, Math.floor(Number(m) || 1));
  const prime = isPrime(num);
  const factors = primeFactorization(num);

  return (
    <div className="space-y-4" dir="ltr">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-slate-500 mb-1">Number A</label>
          <input type="number" value={n} onChange={(e) => setN(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-slate-900 dark:text-white" />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Number B (for GCD/LCM)</label>
          <input type="number" value={m} onChange={(e) => setM(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-slate-900 dark:text-white" />
        </div>
      </div>
      <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 font-mono">
        <div className="text-lg font-bold text-slate-900 dark:text-white">
          {num} is {prime ? 'PRIME' : 'COMPOSITE'}
        </div>
        <div className="text-sm text-slate-600 dark:text-slate-300">
          Prime Factors: {factors.length ? factors.join(' × ') : '—'}
        </div>
        <div className="text-sm text-blue-500">
          GCD({num}, {num2}) = {gcdNumber(num, num2)} · LCM = {lcmNumber(num, num2)}
        </div>
      </div>
    </div>
  );
}

function StatsToolPanel() {
  const [raw, setRaw] = useState('2, 4, 4, 4, 5, 5, 7, 9');
  const [pointsRaw, setPointsRaw] = useState('1:3, 2:5, 3:7, 4:9');

  const nums = raw
    .split(/[,\s]+/)
    .map(Number)
    .filter((v) => Number.isFinite(v));

  const stats = nums.length > 0 ? computeStatistics(nums) : null;
  const pts = pointsRaw
    .split(',')
    .map((pair) => pair.trim().split(':').map(Number))
    .filter((p) => p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]))
    .map(([x, y]) => ({ x, y }));
  const reg = pts.length >= 2 ? computeLinearRegression(pts) : null;

  return (
    <div className="space-y-4" dir="ltr">
      <div>
        <label className="block text-xs text-slate-500 mb-1">Dataset (comma separated)</label>
        <input type="text" value={raw} onChange={(e) => setRaw(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-sm text-slate-900 dark:text-white" />
      </div>
      {stats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-sm">
          <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500">Mean</div>
            <div className="font-bold text-slate-900 dark:text-white">{stats.mean}</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500">Median</div>
            <div className="font-bold text-slate-900 dark:text-white">{stats.median}</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500">Std Dev (σ)</div>
            <div className="font-bold text-slate-900 dark:text-white">{stats.popStdDev}</div>
          </div>
          <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500">Sample SD (s)</div>
            <div className="font-bold text-slate-900 dark:text-white">{stats.sampleStdDev}</div>
          </div>
        </div>
      )}

      <div>
        <label className="block text-xs text-slate-500 mb-1">Linear Regression Points (x:y, ...)</label>
        <input type="text" value={pointsRaw} onChange={(e) => setPointsRaw(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-sm text-slate-900 dark:text-white" />
      </div>
      {reg && (
        <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-sm">
          <div className="font-bold text-slate-900 dark:text-white">{reg.equation}</div>
          <div className="text-blue-500">R² = {reg.rSquared}</div>
        </div>
      )}
    </div>
  );
}

function ComplexToolPanel() {
  const [a, setA] = useState('3');
  const [b, setB] = useState('4');
  const [c, setC] = useState('1');
  const [d, setD] = useState('-2');

  const re1 = Number(a) || 0, im1 = Number(b) || 0;
  const re2 = Number(c) || 0, im2 = Number(d) || 0;
  const mod = Math.hypot(re1, im1);
  const arg = ((Math.atan2(im1, re1) * 180) / Math.PI).toFixed(2);
  const prodRe = re1 * re2 - im1 * im2;
  const prodIm = re1 * im2 + im1 * re2;

  return (
    <div className="space-y-4" dir="ltr">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
        <input type="number" value={a} onChange={(e) => setA(e.target.value)} placeholder="Re(z1)" className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
        <input type="number" value={b} onChange={(e) => setB(e.target.value)} placeholder="Im(z1)" className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
        <input type="number" value={c} onChange={(e) => setC(e.target.value)} placeholder="Re(z2)" className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
        <input type="number" value={d} onChange={(e) => setD(e.target.value)} placeholder="Im(z2)" className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
      </div>
      <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono space-y-1.5 text-sm">
        <div className="text-slate-900 dark:text-white">|z₁| = {mod.toFixed(4)} · Polar = {mod.toFixed(3)} ∠ {arg}°</div>
        <div className="text-blue-500">z₁ + z₂ = {re1 + re2} {im1 + im2 >= 0 ? '+' : '-'} {Math.abs(im1 + im2)}i</div>
        <div className="text-emerald-500">z₁ × z₂ = {prodRe} {prodIm >= 0 ? '+' : '-'} {Math.abs(prodIm)}i</div>
      </div>
    </div>
  );
}

function BaseToolPanel() {
  const [val, setVal] = useState('255');
  const [base, setBase] = useState<2 | 8 | 10 | 16>(10);
  let res: ReturnType<typeof convertBase> | null = null;
  try {
    res = convertBase(val, base);
  } catch {
    res = null;
  }

  return (
    <div className="space-y-4" dir="ltr">
      <div className="flex gap-2">
        <input type="text" value={val} onChange={(e) => setVal(e.target.value)} className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-slate-900 dark:text-white" />
        <select value={base} onChange={(e) => setBase(Number(e.target.value) as 2 | 8 | 10 | 16)} className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-slate-900 dark:text-white">
          <option value={10}>DEC (10)</option>
          <option value={2}>BIN (2)</option>
          <option value={8}>OCT (8)</option>
          <option value={16}>HEX (16)</option>
        </select>
      </div>
      {res ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-sm">
          <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">BIN: <span className="font-bold text-slate-900 dark:text-white">{res.bin}</span></div>
          <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">OCT: <span className="font-bold text-slate-900 dark:text-white">{res.oct}</span></div>
          <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">DEC: <span className="font-bold text-slate-900 dark:text-white">{res.dec}</span></div>
          <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">HEX: <span className="font-bold text-slate-900 dark:text-white">{res.hex}</span></div>
        </div>
      ) : (
        <p className="text-sm text-rose-500">Invalid digit for base {base}</p>
      )}
    </div>
  );
}

function BmiToolPanel() {
  const [weight, setWeight] = useState('70');
  const [height, setHeight] = useState('175');
  let res: ReturnType<typeof computeBMI> | null = null;
  try {
    res = computeBMI(Number(weight), Number(height));
  } catch {
    res = null;
  }

  return (
    <div className="space-y-4" dir="ltr">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs text-slate-500 mb-1">Weight (kg)</label>
          <input type="number" value={weight} onChange={(e) => setWeight(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-slate-900 dark:text-white" />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Height (cm)</label>
          <input type="number" value={height} onChange={(e) => setHeight(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-slate-900 dark:text-white" />
        </div>
      </div>
      {res && (
        <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono">
          <div className="text-2xl font-bold text-slate-900 dark:text-white">
            BMI = {res.bmi} ({res.category})
          </div>
          <div className="text-sm text-slate-500 mt-1">
            Healthy weight range: {res.idealMinKg} kg – {res.idealMaxKg} kg
          </div>
        </div>
      )}
    </div>
  );
}

function GeometryToolPanel() {
  const [r, setR] = useState('5');
  const [h, setH] = useState('10');
  const [a, setA] = useState('3');
  const [b, setB] = useState('4');

  const rad = Number(r) || 0;
  const ht = Number(h) || 0;
  const circle = computeCircle(rad);
  const sphere = computeSphere(rad);
  const cyl = computeCylinder(rad, ht);
  const cone = computeCone(rad, ht);
  const tri = computePythagorean(Number(a) || 0, Number(b) || 0);
  const vec = computeVector3D([rad, ht, 1], [Number(a) || 0, Number(b) || 0, 2]);

  return (
    <div className="space-y-4" dir="ltr">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono">
        <div>
          <label className="block text-xs text-slate-500 mb-1">Radius r</label>
          <input type="number" value={r} onChange={(e) => setR(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Height h</label>
          <input type="number" value={h} onChange={(e) => setH(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Leg a</label>
          <input type="number" value={a} onChange={(e) => setA(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Leg b</label>
          <input type="number" value={b} onChange={(e) => setB(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-xs sm:text-sm">
        <div className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
          <div className="text-blue-500 font-semibold">Circle & Sphere (r={rad})</div>
          <div>Circle Area: {circle.area} · Circ: {circle.circumference}</div>
          <div>Sphere Vol: {sphere.volume} · Area: {sphere.surfaceArea}</div>
        </div>
        <div className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
          <div className="text-emerald-500 font-semibold">Cylinder & Cone (r={rad}, h={ht})</div>
          <div>Cylinder Vol: {cyl.volume} · Area: {cyl.surfaceArea}</div>
          <div>Cone Vol: {cone.volume} · Slant: {cone.slantHeight}</div>
        </div>
        <div className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
          <div className="text-amber-500 font-semibold">Pythagorean Triangle</div>
          <div>Hypotenuse c: {tri.hypotenuse} · Area: {tri.area}</div>
          <div>Angles: {tri.angleADeg}° , {tri.angleBDeg}°</div>
        </div>
        <div className="p-3.5 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
          <div className="text-purple-500 font-semibold">3D Vectors (r,h,1) & (a,b,2)</div>
          <div>Dot: {vec.dot} · Angle: {vec.angleDeg}°</div>
          <div>Cross: [{vec.cross.join(', ')}]</div>
        </div>
      </div>
    </div>
  );
}

function TimeToolPanel() {
  const [h1, setH1] = useState('2');
  const [m1, setM1] = useState('45');
  const [h2, setH2] = useState('1');
  const [m2, setM2] = useState('35');
  const totalMin = (Number(h1) || 0) * 60 + (Number(m1) || 0) + (Number(h2) || 0) * 60 + (Number(m2) || 0);
  const outH = Math.floor(totalMin / 60);
  const outM = totalMin % 60;

  return (
    <div className="space-y-4" dir="ltr">
      <div className="grid grid-cols-4 gap-2 font-mono">
        <input type="number" value={h1} onChange={(e) => setH1(e.target.value)} placeholder="H1" className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
        <input type="number" value={m1} onChange={(e) => setM1(e.target.value)} placeholder="M1" className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
        <input type="number" value={h2} onChange={(e) => setH2(e.target.value)} placeholder="H2" className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
        <input type="number" value={m2} onChange={(e) => setM2(e.target.value)} placeholder="M2" className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
      </div>
      <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-2xl font-bold text-slate-900 dark:text-white">
        Total: {outH}h {outM}m ({totalMin} min)
      </div>
    </div>
  );
}

function PhysicsToolPanel() {
  const [mass, setMass] = useState('10');
  const [vel, setVel] = useState('15');
  const [acc, setAcc] = useState('4');
  const [height, setHeight] = useState('20');
  const [volt, setVolt] = useState('12');
  const [curr, setCurr] = useState('3');
  const [moles, setMoles] = useState('1');
  const [tempK, setTempK] = useState('300');
  const [volM3, setVolM3] = useState('0.025');

  const mech = computePhysicsMechanics(Number(mass) || 0, Number(vel) || 0, Number(acc) || 0, Number(height) || 0);
  const elec = Number(curr) !== 0 ? computeOhmsLaw(Number(volt) || 0, Number(curr)) : null;
  const gas = Number(volM3) > 0 ? computeIdealGasPressure(Number(moles) || 0, Number(tempK) || 0, Number(volM3)) : null;

  return (
    <div className="space-y-5" dir="ltr">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono text-xs">
        <div>
          <label className="block text-slate-500 mb-1">Mass (kg)</label>
          <input type="number" value={mass} onChange={(e) => setMass(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
        </div>
        <div>
          <label className="block text-slate-500 mb-1">Velocity (m/s)</label>
          <input type="number" value={vel} onChange={(e) => setVel(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
        </div>
        <div>
          <label className="block text-slate-500 mb-1">Accel (m/s²)</label>
          <input type="number" value={acc} onChange={(e) => setAcc(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
        </div>
        <div>
          <label className="block text-slate-500 mb-1">Height (m)</label>
          <input type="number" value={height} onChange={(e) => setHeight(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
        </div>
      </div>

      <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-sm grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div>Force F = <span className="font-bold text-slate-900 dark:text-white">{mech.forceN} N</span></div>
        <div>KE = <span className="font-bold text-slate-900 dark:text-white">{mech.kineticEnergyJ} J</span></div>
        <div>PE = <span className="font-bold text-slate-900 dark:text-white">{mech.potentialEnergyJ} J</span></div>
        <div>p = <span className="font-bold text-slate-900 dark:text-white">{mech.momentumKgMs} kg·m/s</span></div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 font-mono text-xs">
          <div className="text-blue-500 font-semibold">Electricity (Ohm&apos;s Law V = I·R)</div>
          <div className="grid grid-cols-2 gap-2">
            <input type="number" value={volt} onChange={(e) => setVolt(e.target.value)} placeholder="V" className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
            <input type="number" value={curr} onChange={(e) => setCurr(e.target.value)} placeholder="I (A)" className="px-2.5 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
          </div>
          {elec && (
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              R = {elec.resistanceOhm} Ω · P = {elec.powerWatt} W
            </div>
          )}
        </div>

        <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 font-mono text-xs">
          <div className="text-emerald-500 font-semibold">Thermodynamics (PV = nRT)</div>
          <div className="grid grid-cols-3 gap-2">
            <input type="number" value={moles} onChange={(e) => setMoles(e.target.value)} placeholder="n" className="px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
            <input type="number" value={tempK} onChange={(e) => setTempK(e.target.value)} placeholder="T(K)" className="px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
            <input type="number" value={volM3} onChange={(e) => setVolM3(e.target.value)} placeholder="V(m³)" className="px-2 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
          </div>
          {gas && (
            <div className="text-sm font-bold text-slate-900 dark:text-white">
              P = {gas.pressurePa} Pa ({gas.pressureAtm} atm)
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function FractionToolPanel() {
  const [n1, setN1] = useState('1');
  const [d1, setD1] = useState('3');
  const [op, setOp] = useState<'+' | '-' | '*' | '/'>('+');
  const [n2, setN2] = useState('1');
  const [d2, setD2] = useState('6');

  const a = Math.trunc(Number(n1) || 0);
  const b = Math.trunc(Number(d1) || 1) || 1;
  const c = Math.trunc(Number(n2) || 0);
  const d = Math.trunc(Number(d2) || 1) || 1;

  let num = 0;
  let den = 1;
  if (op === '+') { num = a * d + c * b; den = b * d; }
  else if (op === '-') { num = a * d - c * b; den = b * d; }
  else if (op === '*') { num = a * c; den = b * d; }
  else { num = a * d; den = b * (c || 1); }

  const g = gcdNumber(num, den) || 1;
  const sNum = (den < 0 ? -num : num) / g;
  const sDen = Math.abs(den) / g;

  return (
    <div className="space-y-4" dir="ltr">
      <div className="flex flex-wrap items-center gap-3 font-mono">
        <div className="flex flex-col gap-1 w-20">
          <input type="number" value={n1} onChange={(e) => setN1(e.target.value)} className="px-2 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center text-slate-900 dark:text-white" />
          <div className="h-0.5 bg-slate-400" />
          <input type="number" value={d1} onChange={(e) => setD1(e.target.value)} className="px-2 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center text-slate-900 dark:text-white" />
        </div>
        <select value={op} onChange={(e) => setOp(e.target.value as '+' | '-' | '*' | '/')} className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-lg font-bold text-slate-900 dark:text-white">
          <option value="+">+</option>
          <option value="-">−</option>
          <option value="*">×</option>
          <option value="/">÷</option>
        </select>
        <div className="flex flex-col gap-1 w-20">
          <input type="number" value={n2} onChange={(e) => setN2(e.target.value)} className="px-2 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center text-slate-900 dark:text-white" />
          <div className="h-0.5 bg-slate-400" />
          <input type="number" value={d2} onChange={(e) => setD2(e.target.value)} className="px-2 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-center text-slate-900 dark:text-white" />
        </div>
      </div>
      <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono space-y-1">
        <div className="text-2xl font-bold text-slate-900 dark:text-white">
          Exact: {sDen === 1 ? sNum : `${sNum}/${sDen}`}
        </div>
        <div className="text-sm text-blue-500">Decimal: {(sNum / sDen).toFixed(8)}</div>
      </div>
    </div>
  );
}

function PowerRootToolPanel() {
  const [base, setBase] = useState('2');
  const [exp, setExp] = useState('10');
  const [radicand, setRadicand] = useState('144');
  const [rootN, setRootN] = useState('2');
  const bVal = Number(base) || 0;
  const eVal = Number(exp) || 0;
  const rVal = Number(radicand) || 0;
  const nVal = Number(rootN) || 2;
  const nthRes = nVal !== 0 ? Math.pow(rVal, 1 / nVal) : NaN;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-mono" dir="ltr">
      <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="text-xs text-blue-500 font-semibold">Power (xʸ)</div>
        <div className="grid grid-cols-2 gap-2">
          <input type="number" value={base} onChange={(e) => setBase(e.target.value)} placeholder="x" className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
          <input type="number" value={exp} onChange={(e) => setExp(e.target.value)} placeholder="y" className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
        </div>
        <div className="text-xl font-bold text-slate-900 dark:text-white">
          {bVal}^{eVal} = {Math.pow(bVal, eVal).toLocaleString()}
        </div>
      </div>
      <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="text-xs text-emerald-500 font-semibold">n-th Root (ⁿ√x)</div>
        <div className="grid grid-cols-2 gap-2">
          <input type="number" value={radicand} onChange={(e) => setRadicand(e.target.value)} placeholder="x" className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
          <input type="number" value={rootN} onChange={(e) => setRootN(e.target.value)} placeholder="n" className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
        </div>
        <div className="text-xl font-bold text-slate-900 dark:text-white">
          {nVal}√{rVal} = {Number.isFinite(nthRes) ? Number(nthRes.toFixed(8)) : 'Undefined'}
        </div>
      </div>
    </div>
  );
}

function PercentageToolPanel() {
  const [pct, setPct] = useState('15');
  const [total, setTotal] = useState('2400');
  const [fromV, setFromV] = useState('100');
  const [toV, setToV] = useState('125');

  const pVal = ((Number(pct) || 0) / 100) * (Number(total) || 0);
  const f = Number(fromV) || 1;
  const changePct = (((Number(toV) || 0) - f) / f) * 100;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-mono" dir="ltr">
      <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="text-xs text-blue-500 font-semibold">X% of Y</div>
        <div className="grid grid-cols-2 gap-2">
          <input type="number" value={pct} onChange={(e) => setPct(e.target.value)} className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
          <input type="number" value={total} onChange={(e) => setTotal(e.target.value)} className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
        </div>
        <div className="text-xl font-bold text-slate-900 dark:text-white">{pct}% × {total} = {Number(pVal.toFixed(4))}</div>
      </div>
      <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="text-xs text-emerald-500 font-semibold">Percentage Change</div>
        <div className="grid grid-cols-2 gap-2">
          <input type="number" value={fromV} onChange={(e) => setFromV(e.target.value)} className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
          <input type="number" value={toV} onChange={(e) => setToV(e.target.value)} className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
        </div>
        <div className="text-xl font-bold text-slate-900 dark:text-white">{changePct >= 0 ? '+' : ''}{changePct.toFixed(2)}%</div>
      </div>
    </div>
  );
}

function ProbabilityToolPanel() {
  const [n, setN] = useState('10');
  const [k, setK] = useState('3');
  const [p, setP] = useState('0.5');

  const nInt = Math.max(0, Math.min(100, Math.trunc(Number(n) || 0)));
  const kInt = Math.max(0, Math.min(nInt, Math.trunc(Number(k) || 0)));
  const pVal = Math.max(0, Math.min(1, Number(p) || 0));

  const comb = (nn: number, kk: number) => {
    let res = 1;
    for (let i = 1; i <= kk; i++) {
      res = (res * (nn - i + 1)) / i;
    }
    return Math.round(res);
  };
  const nCrVal = comb(nInt, kInt);
  const binomPmf = nCrVal * Math.pow(pVal, kInt) * Math.pow(1 - pVal, nInt - kInt);

  return (
    <div className="space-y-4 font-mono" dir="ltr">
      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="block text-xs text-slate-500 mb-1">Trials (n)</label>
          <input type="number" value={n} onChange={(e) => setN(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Successes (k)</label>
          <input type="number" value={k} onChange={(e) => setK(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
        </div>
        <div>
          <label className="block text-xs text-slate-500 mb-1">Prob (p)</label>
          <input type="number" step="0.05" value={p} onChange={(e) => setP(e.target.value)} className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
        </div>
      </div>
      <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1.5 text-sm">
        <div className="text-slate-900 dark:text-white font-bold">Binomial P(X = {kInt}) = {binomPmf.toFixed(6)}</div>
        <div className="text-blue-500">C({nInt}, {kInt}) = {nCrVal.toLocaleString()}</div>
        <div className="text-slate-500">Mean μ = {(nInt * pVal).toFixed(3)} · Std Dev σ = {Math.sqrt(nInt * pVal * (1 - pVal)).toFixed(4)}</div>
      </div>
    </div>
  );
}

function TrigonometryToolPanel() {
  const [angleDeg, setAngleDeg] = useState('30');
  const deg = Number(angleDeg) || 0;
  const rad = (deg * Math.PI) / 180;

  return (
    <div className="space-y-4 font-mono" dir="ltr">
      <div>
        <label className="block text-xs text-slate-500 mb-1">Angle (Degrees)</label>
        <input type="number" value={angleDeg} onChange={(e) => setAngleDeg(e.target.value)} className="w-full sm:w-64 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
        <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">sin = <span className="font-bold text-slate-900 dark:text-white">{Number(Math.sin(rad).toFixed(8))}</span></div>
        <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">cos = <span className="font-bold text-slate-900 dark:text-white">{Number(Math.cos(rad).toFixed(8))}</span></div>
        <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">tan = <span className="font-bold text-slate-900 dark:text-white">{Math.abs(Math.cos(rad)) < 1e-12 ? '∞' : Number(Math.tan(rad).toFixed(8))}</span></div>
        <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">rad = <span className="font-bold text-blue-500">{Number(rad.toFixed(8))}</span></div>
        <div className="p-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">grad = <span className="font-bold text-emerald-500">{Number(((deg * 10) / 9).toFixed(6))}</span></div>
      </div>
    </div>
  );
}

function ElectricalToolPanel() {
  const [v, setV] = useState('12');
  const [i, setI] = useState('2.5');
  const [r1, setR1] = useState('100');
  const [r2, setR2] = useState('220');

  const ohm = Number(i) !== 0 ? computeOhmsLaw(Number(v) || 0, Number(i)) : null;
  const rSeries = (Number(r1) || 0) + (Number(r2) || 0);
  const rParallel = (Number(r1) || 0) + (Number(r2) || 0) > 0 ? ((Number(r1) || 0) * (Number(r2) || 0)) / rSeries : 0;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-mono text-sm" dir="ltr">
      <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="text-xs text-blue-500 font-semibold">Ohm&apos;s Law & Power</div>
        <div className="grid grid-cols-2 gap-2">
          <input type="number" value={v} onChange={(e) => setV(e.target.value)} placeholder="V" className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
          <input type="number" value={i} onChange={(e) => setI(e.target.value)} placeholder="I (A)" className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
        </div>
        {ohm && <div className="font-bold text-slate-900 dark:text-white">R = {ohm.resistanceOhm} Ω · P = {ohm.powerWatt} W</div>}
      </div>
      <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="text-xs text-emerald-500 font-semibold">Series & Parallel Resistors (Ω)</div>
        <div className="grid grid-cols-2 gap-2">
          <input type="number" value={r1} onChange={(e) => setR1(e.target.value)} className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
          <input type="number" value={r2} onChange={(e) => setR2(e.target.value)} className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
        </div>
        <div className="font-bold text-slate-900 dark:text-white">Series: {rSeries} Ω · Parallel: {rParallel.toFixed(2)} Ω</div>
      </div>
    </div>
  );
}

function EngineeringToolPanel() {
  const [force, setForce] = useState('5000');
  const [areaMm2, setAreaMm2] = useState('250');
  const [torqueNm, setTorqueNm] = useState('120');
  const [rpm, setRpm] = useState('1500');

  const stressMPa = Number(areaMm2) > 0 ? (Number(force) || 0) / Number(areaMm2) : 0;
  const powerKw = ((Number(torqueNm) || 0) * (Number(rpm) || 0)) / 9548.8;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 font-mono text-sm" dir="ltr">
      <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="text-xs text-blue-500 font-semibold">Axial Stress (σ = F / A)</div>
        <div className="grid grid-cols-2 gap-2">
          <input type="number" value={force} onChange={(e) => setForce(e.target.value)} placeholder="Force (N)" className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
          <input type="number" value={areaMm2} onChange={(e) => setAreaMm2(e.target.value)} placeholder="Area (mm²)" className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
        </div>
        <div className="font-bold text-slate-900 dark:text-white">Stress σ = {stressMPa.toFixed(3)} MPa</div>
      </div>
      <div className="p-4 rounded-2xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="text-xs text-emerald-500 font-semibold">Shaft Power (kW = T·RPM / 9549)</div>
        <div className="grid grid-cols-2 gap-2">
          <input type="number" value={torqueNm} onChange={(e) => setTorqueNm(e.target.value)} placeholder="Torque (N·m)" className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
          <input type="number" value={rpm} onChange={(e) => setRpm(e.target.value)} placeholder="RPM" className="px-3 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white" />
        </div>
        <div className="font-bold text-slate-900 dark:text-white">Power = {powerKw.toFixed(3)} kW</div>
      </div>
    </div>
  );
}

