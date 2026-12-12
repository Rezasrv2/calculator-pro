import { useState } from 'react';
import {
  Check,
  HelpCircle,
  Moon,
  ShieldCheck,
  Sun,
  Trash2,
} from 'lucide-react';
import {
  AccentTheme,
  AppSettings,
  ButtonSize,
  FontFamilyOption,
  LanguageCode,
  NumeralFormat,
} from '../types/calculator';
import {
  SUPPORTED_LANGUAGES,
  getTranslation,
} from '../i18n/translations';

interface SettingsViewProps {
  settings: AppSettings;
  onUpdateSettings: (patch: Partial<AppSettings>) => void;
  onWipeLocalData: () => void;
  helpTextOverride?: string;
}

const ACCENTS: Array<{ id: AccentTheme; label: string; color: string }> = [
  { id: 'cobalt', label: 'Cobalt', color: '#2563EB' },
  { id: 'emerald', label: 'Emerald', color: '#059669' },
  { id: 'amber', label: 'Amber', color: '#D97706' },
  { id: 'violet', label: 'Violet', color: '#7C3AED' },
  { id: 'crimson', label: 'Crimson', color: '#E11D48' },
];

export function SettingsView({
  settings,
  onUpdateSettings,
  onWipeLocalData,
  helpTextOverride,
}: SettingsViewProps) {
  const t = getTranslation(settings.language);
  const [wipedBanner, setWipedBanner] = useState(false);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <div className="lg:col-span-7 space-y-5">
        {/* Language Selector (All 14 Languages) */}
        <section className="rounded-3xl bg-white dark:bg-[#0A1226] border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            {t.settingLanguage} (14)
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {SUPPORTED_LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => onUpdateSettings({ language: lang.code as LanguageCode })}
                className={`px-3 py-2.5 rounded-xl text-xs font-medium border flex items-center justify-between transition-colors ${
                  settings.language === lang.code
                    ? 'text-white border-transparent'
                    : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-blue-500/40'
                }`}
                style={
                  settings.language === lang.code
                    ? { backgroundColor: 'var(--calc-accent)' }
                    : undefined
                }
              >
                <span>{lang.nativeName}</span>
                {settings.language === lang.code && <Check className="w-3.5 h-3.5 shrink-0" />}
              </button>
            ))}
          </div>
        </section>

        {/* Theme, Accent & Typography */}
        <section className="rounded-3xl bg-white dark:bg-[#0A1226] border border-slate-200 dark:border-slate-800 p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              {t.settingTheme}
            </span>
            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'dark' })}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
                  settings.theme === 'dark'
                    ? 'bg-slate-800 text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>{t.themeDark}</span>
              </button>
              <button
                type="button"
                onClick={() => onUpdateSettings({ theme: 'light' })}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
                  settings.theme === 'light'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>{t.themeLight}</span>
              </button>
            </div>
          </div>

          {/* Accent Color */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              {t.settingAccent}
            </span>
            <div className="flex items-center gap-2">
              {ACCENTS.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  aria-label={`Accent ${acc.label}`}
                  onClick={() => onUpdateSettings({ accent: acc.id })}
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-transform ${
                    settings.accent === acc.id ? 'ring-2 ring-offset-2 ring-slate-400 scale-110' : ''
                  }`}
                  style={{ backgroundColor: acc.color }}
                >
                  {settings.accent === acc.id && <Check className="w-4 h-4 text-white" />}
                </button>
              ))}
            </div>
          </div>

          {/* Numeral Format */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-sm font-semibold text-slate-900 dark:text-white">
              {t.settingNumeral}
            </span>
            <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
              {(
                [
                  ['latin', '123 (Latin)'],
                  ['persian', '۱۲۳ (Persian)'],
                  ['arabic', '١٢٣ (Arabic)'],
                ] as Array<[NumeralFormat, string]>
              ).map(([fmt, label]) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => onUpdateSettings({ numeralFormat: fmt })}
                  className={`px-3 py-1 rounded-lg text-xs font-medium ${
                    settings.numeralFormat === fmt
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          {/* Button Size & Font */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                {t.settingButtonSize}
              </label>
              <select
                value={settings.buttonSize}
                onChange={(e) => onUpdateSettings({ buttonSize: e.target.value as ButtonSize })}
                className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
              >
                <option value="compact">Compact</option>
                <option value="standard">Standard</option>
                <option value="large">Large</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                {t.settingFont}
              </label>
              <select
                value={settings.fontFamily}
                onChange={(e) => onUpdateSettings({ fontFamily: e.target.value as FontFamilyOption })}
                className="w-full px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white"
              >
                <option value="sans">Modern Sans (Vazirmatn / Plus Jakarta)</option>
                <option value="mono">Technical Mono (JetBrains Mono)</option>
                <option value="editorial">Editorial Serif</option>
              </select>
            </div>
          </div>

          {/* Precision Slider */}
          <div>
            <div className="flex justify-between text-xs font-medium mb-1">
              <span className="text-slate-700 dark:text-slate-300">{t.settingPrecision}</span>
              <span className="font-mono text-blue-500">{settings.precision} digits</span>
            </div>
            <input
              type="range"
              min={2}
              max={15}
              value={settings.precision}
              onChange={(e) => onUpdateSettings({ precision: Number(e.target.value) })}
              className="w-full accent-blue-600"
            />
          </div>

          {/* Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { key: 'soundEnabled' as const, label: t.settingSound },
              { key: 'hapticEnabled' as const, label: t.settingHaptic },
              { key: 'showBackdropArt' as const, label: t.settingBackdrop },
            ].map((toggle) => (
              <label
                key={toggle.key}
                className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 cursor-pointer"
              >
                <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                  {toggle.label}
                </span>
                <input
                  type="checkbox"
                  checked={settings[toggle.key]}
                  onChange={(e) => onUpdateSettings({ [toggle.key]: e.target.checked })}
                  className="rounded accent-blue-600"
                />
              </label>
            ))}
          </div>
        </section>
      </div>

      {/* Privacy & Help Guide */}
      <div className="lg:col-span-5 space-y-5">
        <section className="rounded-3xl bg-white dark:bg-[#0A1226] border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>{t.settingPrivacy}</span>
          </h3>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            {t.offlineReady}. All standard, scientific, graphing, equation solving, calculus, matrix, and engineering calculations execute locally in your browser without requiring an account or transmitting data.
          </p>
          <button
            type="button"
            onClick={() => {
              onWipeLocalData();
              setWipedBanner(true);
              setTimeout(() => setWipedBanner(false), 3000);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 hover:bg-rose-500/20"
          >
            <Trash2 className="w-4 h-4" />
            <span>{t.clearAllLocalData}</span>
          </button>
          {wipedBanner && (
            <div className="text-xs text-emerald-500 font-medium">{t.dataCleared}</div>
          )}
        </section>

        <section className="rounded-3xl bg-white dark:bg-[#0A1226] border border-slate-200 dark:border-slate-800 p-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <HelpCircle className="w-4 h-4 text-blue-500" />
            <span>{t.helpGuideTitle}</span>
          </h3>
          <ul className="text-xs text-slate-600 dark:text-slate-400 space-y-2 leading-relaxed">
            {helpTextOverride && (
              <li className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-600 dark:text-sky-300 font-medium">
                {helpTextOverride}
              </li>
            )}
            <li>• Standard &amp; Scientific: Live real-time automatic calculation (`= ...` / `≈ ...`), BigNumber precision, exact rational/surd previews, complex numbers (`3+2i`), `Deg/Rad/Gra`, and `MC/MR/M+/M-/MS`.</li>
            <li>• Graphing: Multi-curve 2D plotting with roots, extrema, inflections, intersections, crosshair trace, PNG export, and interactive 3D surface plotting.</li>
            <li>• Math &amp; Solver: Step-by-step linear/quadratic/cubic/system/inequality solver, symbolic derivatives, definite &amp; double integrals, limits, Taylor series, and matrix linear algebra.</li>
            <li>• Tools &amp; Physics: 25 specialized offline modules covering units, finance, statistics/regression, primes, bases, geometry, Jalali date, electrical circuits, mechanical engineering, and physics.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
