import { ChangeEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookmarkPlus,
  Camera,
  Check,
  CheckCircle2,
  Loader2,
  Copy,
  RefreshCw,
  Send,
  Trash2,
  WifiOff,
} from 'lucide-react';
import { AppSettings } from '../types/calculator';
import { getTranslation } from '../i18n/translations';
import { evaluateExpression } from '../utils/mathEngine';
import { solveEquation } from '../utils/mathSolver';
import { getOrCreateClientId } from '../utils/storage';
import { apiFetch } from '../utils/apiClient';
import { KatexFormula } from './KatexFormula';
import { IconMathAi } from './AppIcons';

export interface AiResponsePayload {
  problemType?: string;
  extractedFormula: string;
  latexFormula?: string;
  summary: string;
  steps: string[];
  alternativeMethod?: string;
  mistakeCheck?: string;
  finalAnswer: string;
}

interface ChatTurn {
  id: string;
  role: 'user' | 'model';
  mode: 'explain' | 'word-to-formula' | 'ocr' | 'verify-mistake';
  text: string;
  imagePreview?: string | null;
  aiPayload?: AiResponsePayload;
  verification?: {
    status: 'verified' | 'unverified';
    detail: string;
  } | null;
  error?: string;
  retryPrompt?: string;
  retryable?: boolean;
}

interface MathAiViewProps {
  settings: AppSettings;
  onSendToSolver: (formula: string) => void;
  onSendToCalculator: (formula: string) => void;
  onSaveFormula?: (name: string, expression: string) => void;
  initialPrompt?: string;
  onClearInitialPrompt?: () => void;
}

function hasAlgebraicVariable(expr: string): boolean {
  const withoutKnown = expr
    .replace(
      /\b(sin|cos|tan|cot|sec|csc|asin|acos|atan|sinh|cosh|tanh|sqrt|cbrt|abs|log|ln|exp|pi|tau|phi|deg|rad|mod|e)\b/gi,
      ''
    )
    .replace(/\d+(?:\.\d+)?e[+-]?\d+/gi, '');
  return /[a-zA-Z]/.test(withoutKnown);
}

function RichMathText({ text }: { text: string }) {
  const parts = text.split(/(\$\$[^$]+\$\$|\$[^$\n]+\$)/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith('$$') && part.endsWith('$$') && part.length > 4) {
          return (
            <KatexFormula
              key={idx}
              latex={part.slice(2, -2).trim()}
              displayMode
              className="my-1.5 text-slate-900 dark:text-white"
            />
          );
        }
        if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
          return (
            <KatexFormula
              key={idx}
              latex={part.slice(1, -1).trim()}
              className="mx-1 align-baseline text-slate-900 dark:text-white"
            />
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </>
  );
}

export function MathAiView({
  settings,
  onSendToSolver,
  onSendToCalculator,
  onSaveFormula,
  initialPrompt,
  onClearInitialPrompt,
}: MathAiViewProps) {
  const t = getTranslation(settings.language);
  const isFa = settings.language === 'fa' || settings.language === 'ar';
  const [mode, setMode] = useState<'explain' | 'word-to-formula' | 'ocr' | 'verify-mistake'>('explain');
  const [depth, setDepth] = useState<'detailed' | 'concise'>('detailed');
  const [prompt, setPrompt] = useState('');
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [imageMime, setImageMime] = useState<string>('image/png');
  const [loading, setLoading] = useState(false);
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [serverAiReady, setServerAiReady] = useState<boolean | null>(null);
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [savedId, setSavedId] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollEndRef = useRef<HTMLDivElement>(null);

  const checkHealth = useCallback(async () => {
    try {
      const res = await apiFetch('/api/health', { method: 'GET' }, 6000);
      if (res.ok) {
        const data = (await res.json()) as { aiConfigured?: boolean };
        setServerAiReady(Boolean(data.aiConfigured));
      }
    } catch {
      setServerAiReady(null);
    }
  }, []);

  useEffect(() => {
    checkHealth();
  }, [checkHealth]);

  useEffect(() => {
    if (initialPrompt) {
      setPrompt(initialPrompt);
      setMode('explain');
      onClearInitialPrompt?.();
      textareaRef.current?.focus();
    }
  }, [initialPrompt, onClearInitialPrompt]);

  useEffect(() => {
    const goOnline = () => {
      setIsOnline(true);
      checkHealth();
    };
    const goOffline = () => setIsOnline(false);
    window.addEventListener('online', goOnline);
    window.addEventListener('offline', goOffline);
    return () => {
      window.removeEventListener('online', goOnline);
      window.removeEventListener('offline', goOffline);
    };
  }, [checkHealth]);

  useEffect(() => {
    scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, loading]);

  const handleImageUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageMime(file.type || 'image/png');
    const reader = new FileReader();
    reader.onload = () => {
      setImagePreview(String(reader.result));
      setMode('ocr');
    };
    reader.readAsDataURL(file);
  };

  const verifyWithMathEngine = (
    formula: string
  ): { status: 'verified' | 'unverified'; detail: string } | null => {
    const clean = formula.trim();
    if (!clean) return null;

    if (clean.includes('=')) {
      const sides = clean.split('=').map((s) => s.trim());
      if (sides.length === 2 && sides[0] && sides[1] && !hasAlgebraicVariable(clean)) {
        const lhs = evaluateExpression(sides[0], {
          angleUnit: settings.angleUnit,
          precision: settings.precision,
        });
        const rhs = evaluateExpression(sides[1], {
          angleUnit: settings.angleUnit,
          precision: settings.precision,
        });
        if (lhs.ok && rhs.ok) {
          const lNum = Number(lhs.value.replace(/,/g, ''));
          const rNum = Number(rhs.value.replace(/,/g, ''));
          const equal =
            lhs.value === rhs.value ||
            (Number.isFinite(lNum) && Number.isFinite(rNum) && Math.abs(lNum - rNum) <= 1e-7);
          return equal
            ? {
                status: 'verified',
                detail: `${t.verifiedTrue}: ${lhs.value} = ${rhs.value}`,
              }
            : {
                status: 'unverified',
                detail: isFa
                  ? `عدم تطابق عددی: ${lhs.value} ≠ ${rhs.value}`
                  : `Numeric mismatch: ${lhs.value} ≠ ${rhs.value}`,
              };
        }
      }

      const solved = solveEquation(clean);
      if (solved.success && solved.solutions.length > 0) {
        const preview =
          solved.solutions.length > 6
            ? `${solved.solutions.slice(0, 6).join(', ')} (+${solved.solutions.length - 6})`
            : solved.solutions.join(', ');
        return {
          status: 'verified',
          detail: `${t.verifiedTrue}: ${preview}`,
        };
      }
      return {
        status: 'unverified',
        detail: isFa
          ? 'تأیید عددی قطعی برای این معادله ممکن نبود؛ مراحل را بررسی کنید.'
          : 'Not numerically verified by local solver — review steps carefully.',
      };
    }

    const evalRes = evaluateExpression(clean, {
      angleUnit: settings.angleUnit,
      precision: settings.precision,
    });
    if (evalRes.ok) {
      return {
        status: 'verified',
        detail: `${t.verifiedTrue}: = ${evalRes.value}`,
      };
    }

    return {
      status: 'unverified',
      detail: isFa
        ? 'عبارت نمادین است و با ارزیاب عددی محلی تطبیق مستقیم ندارد.'
        : 'Symbolic expression — not directly checked numerically.',
    };
  };

  const sendPrompt = async (overridePrompt?: string) => {
    const cleanPrompt = (overridePrompt ?? prompt).trim();
    if ((!cleanPrompt && !imagePreview) || loading) return;

    const userText =
      cleanPrompt ||
      (isFa
        ? 'فرمول ریاضی داخل تصویر را بخوان، استخراج کن و گام‌به‌گام حل کن.'
        : 'Read the mathematical formula in this image and solve it step by step.');

    const currentTurn: ChatTurn = {
      id: `u-${Date.now()}`,
      role: 'user',
      mode,
      text: userText,
      imagePreview: overridePrompt ? null : imagePreview,
    };

    const historyForApi = messages
      .filter((m) => !m.error)
      .slice(-10)
      .map((m) => ({
        role: m.role,
        text:
          m.role === 'user'
            ? m.text
            : m.aiPayload
              ? `Formula: ${m.aiPayload.extractedFormula}\nAnswer: ${m.aiPayload.finalAnswer}\nSummary: ${m.aiPayload.summary}`
              : m.text,
      }));

    const attachedImage = overridePrompt ? null : imagePreview;
    const attachedMime = imageMime;

    setMessages((prev) => [...prev, currentTurn]);
    if (!overridePrompt) {
      setPrompt('');
      setImagePreview(null);
    }
    setLoading(true);

    try {
      if (!isOnline) {
        throw new Error(
          isFa
            ? 'اتصال اینترنت برقرار نیست. هوش مصنوعی به اتصال آنلاین نیاز دارد، اما تمام محاسبه‌گرهای محلی برنامه آفلاین کار می‌کنند.'
            : 'You are currently offline. Online Math AI requires internet access, while all built-in calculators continue working offline.'
        );
      }

      const resp = await apiFetch(
        '/api/ai/math-solve',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-client-id': getOrCreateClientId(),
          },
          body: JSON.stringify({
            prompt: userText,
            mode,
            depth,
            language: settings.language,
            imageBase64: attachedImage,
            imageMimeType: attachedMime,
            chatHistory: historyForApi,
          }),
        },
        75_000
      );

      let data: Record<string, unknown> = {};
      try {
        data = (await resp.json()) as Record<string, unknown>;
      } catch {
        data = {};
      }

      if (!resp.ok) {
        const code = String(data.code || '');
        if (resp.status === 429 || code === 'RATE_LIMITED' || code === 'QUOTA_EXCEEDED') {
          throw new Error(
            isFa
              ? 'تعداد درخواست‌ها به سقف مجاز رسیده است. لطفاً چند ثانیه صبر کرده و دوباره تلاش کنید.'
              : String(data.error || 'Rate limit reached. Please wait a moment and try again.')
          );
        }
        if (code === 'NOT_CONFIGURED' || code === 'INVALID_KEY' || code === 'PERMISSION_DENIED') {
          setServerAiReady(false);
          throw new Error(
            isFa
              ? 'کلید سرویس هوش مصنوعی (GEMINI_API_KEY2) روی سرور تنظیم یا تأیید نشده است.'
              : String(data.error || 'Server Gemini API key (GEMINI_API_KEY2) is not configured or rejected.')
          );
        }
        throw new Error(
          String(
            data.error ||
              (isFa ? 'سرویس هوش مصنوعی در حال حاضر پاسخ نداد.' : 'AI service is unavailable.')
          )
        );
      }

      setServerAiReady(true);
      const payload = data as unknown as AiResponsePayload;
      const verification = payload.extractedFormula
        ? verifyWithMathEngine(payload.extractedFormula)
        : null;

      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: 'model',
          mode,
          text: payload.summary,
          aiPayload: payload,
          verification,
        },
      ]);
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      const friendlyMsg = isAbort
        ? isFa
          ? 'زمان پاسخ‌گویی سرور به پایان رسید. لطفاً اتصال اینترنت را بررسی کرده و دوباره تلاش کنید.'
          : 'Request timed out. Please check your connection and try again.'
        : err instanceof Error
          ? err.message
          : 'Request failed';

      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'model',
          mode,
          text: '',
          error: friendlyMsg,
          retryPrompt: userText,
          retryable: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleCopyAnswer = async (id: string, answer: string) => {
    try {
      await navigator.clipboard.writeText(answer);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSaveProblem = (id: string, payload: AiResponsePayload) => {
    if (!onSaveFormula || !payload.extractedFormula) return;
    onSaveFormula(
      payload.problemType || (isFa ? 'مسئله حل‌شده با AI' : 'AI Solved Problem'),
      payload.extractedFormula
    );
    setSavedId(id);
    setTimeout(() => setSavedId(null), 1800);
  };

  const modes = [
    { id: 'explain' as const, label: isFa ? 'آموزش و حل گام‌به‌گام' : 'Explain & Teach' },
    { id: 'word-to-formula' as const, label: isFa ? 'متن به فرمول' : 'Text → Formula' },
    { id: 'verify-mistake' as const, label: isFa ? 'بررسی اشتباه راه‌حل' : 'Check Calculation' },
    { id: 'ocr' as const, label: isFa ? 'خواندن فرمول از تصویر' : 'Image OCR' },
  ];

  const modeHint =
    mode === 'word-to-formula'
      ? isFa
        ? 'مسئله کلامی را بنویسید تا به فرمول ریاضی تبدیل و حل شود...'
        : 'Describe a word problem to convert into a formula and solve...'
      : mode === 'verify-mistake'
        ? isFa
          ? 'راه‌حل خود را همراه با مسئله بنویسید تا گام غلط بررسی و اصلاح شود...'
          : 'Paste your problem and steps to diagnose any mistake...'
        : mode === 'ocr'
          ? isFa
            ? 'تصویر معادله یا فرمول را آپلود کنید و در صورت نیاز توضیح اضافه بنویسید...'
            : 'Upload a formula photo and optionally add context...'
          : t.aiPlaceholder;

  return (
    <div className="space-y-4">
      {/* Studio Header Card */}
      <div className="instrument-panel rounded-3xl bg-white dark:bg-[#081022] border border-slate-200 dark:border-slate-800 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-sky-500/20 via-indigo-500/20 to-amber-500/15 border border-sky-500/40 flex items-center justify-center shadow-md shrink-0">
            <IconMathAi className="w-8 h-8" />
          </div>
          <div className="min-w-0">
            <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
              {t.aiTitle}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 truncate">
              {t.aiSubtitle}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Explanation Depth Selector */}
          <div className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setDepth('detailed')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                depth === 'detailed'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {isFa ? 'آموزش کامل' : 'Detailed'}
            </button>
            <button
              type="button"
              onClick={() => setDepth('concise')}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                depth === 'concise'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {isFa ? 'پاسخ سریع' : 'Concise'}
            </button>
          </div>

          {!isOnline ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-600 dark:text-amber-300">
              <WifiOff className="w-3.5 h-3.5" />
              <span>{isFa ? 'آفلاین' : 'Offline'}</span>
            </span>
          ) : serverAiReady === false ? (
            <span className="text-xs font-medium text-rose-500">
              {isFa ? 'کلید سرور تنظیم نشده' : 'Server key unset'}
            </span>
          ) : serverAiReady === true ? (
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              {isFa ? 'Gemini آماده پاسخ‌گویی' : 'Gemini Ready'}
            </span>
          ) : null}

          {messages.length > 0 && (
            <button
              type="button"
              onClick={() => setMessages([])}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 hover:border-rose-500/40 hover:text-rose-500 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{isFa ? 'پاک‌کردن گفتگو' : 'Clear Chat'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Mode Selector + Verification Disclosure */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {modes.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMode(m.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors whitespace-nowrap ${
                mode === m.id
                  ? 'text-white border-transparent shadow-sm'
                  : 'bg-white dark:bg-[#0B142A] border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:border-blue-500/40'
              }`}
              style={mode === m.id ? { backgroundColor: 'var(--calc-accent)' } : undefined}
            >
              {m.label}
            </button>
          ))}
        </div>
        <span className="text-[11px] text-slate-500 dark:text-slate-400">
          {t.aiVerifyNote}
        </span>
      </div>

      {/* Conversation Thread */}
      <div className="instrument-panel rounded-3xl bg-white dark:bg-[#081022] border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4 min-h-[260px] max-h-[540px] overflow-y-auto">
        {messages.length === 0 ? (
          <div className="py-10 text-center space-y-3 max-w-lg mx-auto">
            <IconMathAi className="w-12 h-12 mx-auto" />
            <div className="text-sm sm:text-base font-semibold text-slate-800 dark:text-slate-100">
              {isFa
                ? 'سؤال ریاضی، فیزیک، معادله یا تصویر فرمول خود را بفرستید'
                : 'Ask any math, physics, algebra, or calculus question'}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {isFa
                ? 'پاسخ‌ها به‌صورت امن از سرور و موتور Google Gemini دریافت شده و هر جا ممکن باشد با موتور عددی محلی تطبیق و تأیید می‌شوند.'
                : 'Responses run securely through the backend Gemini AI server and are cross-checked against our local mathematical engine whenever applicable.'}
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-2">
              {[
                {
                  mode: 'explain' as const,
                  label: isFa ? 'حل معادله و جبر' : 'Equations & Algebra',
                },
                {
                  mode: 'explain' as const,
                  label: isFa ? 'مشتق، انتگرال و حد' : 'Calculus & Limits',
                },
                {
                  mode: 'word-to-formula' as const,
                  label: isFa ? 'تبدیل مسئله متنی' : 'Word Problem → Formula',
                },
                {
                  mode: 'verify-mistake' as const,
                  label: isFa ? 'رفع اشکال راه‌حل' : 'Check My Steps',
                },
              ].map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    setMode(item.mode);
                    textareaRef.current?.focus();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 hover:border-blue-500/40 transition-colors"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col gap-2 ${
                msg.role === 'user' ? 'items-end' : 'items-start'
              }`}
            >
              {msg.role === 'user' ? (
                <div
                  className="max-w-[85%] rounded-2xl px-4 py-3 text-sm text-white shadow-sm space-y-2"
                  style={{ backgroundColor: 'var(--calc-accent)' }}
                >
                  {msg.imagePreview && (
                    <img
                      src={msg.imagePreview}
                      alt="Uploaded formula"
                      className="max-h-36 rounded-xl object-contain bg-black/20"
                    />
                  )}
                  <p
                    dir={/[\u0600-\u06FF]/.test(msg.text) ? 'auto' : 'ltr'}
                    className="leading-relaxed whitespace-pre-wrap"
                  >
                    {msg.text}
                  </p>
                </div>
              ) : msg.error ? (
                <div className="w-full rounded-2xl bg-rose-500/10 border border-rose-500/30 p-4 text-sm text-rose-600 dark:text-rose-300 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{msg.error}</span>
                  </div>
                  {msg.retryable && msg.retryPrompt && (
                    <button
                      type="button"
                      onClick={() => sendPrompt(msg.retryPrompt)}
                      disabled={loading}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-semibold hover:bg-rose-500"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>{isFa ? 'تلاش مجدد' : 'Retry'}</span>
                    </button>
                  )}
                </div>
              ) : msg.aiPayload ? (
                <div className="w-full rounded-2xl bg-slate-50 dark:bg-[#0D162D] border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-4">
                  {/* Problem Type & Verification Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-blue-600 dark:text-sky-400">
                      {msg.aiPayload.problemType || (isFa ? 'تحلیل ریاضی' : 'Math Solution')}
                    </span>

                    {msg.verification && (
                      <span
                        className={`inline-flex items-center gap-1.5 font-medium ${
                          msg.verification.status === 'verified'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-300'
                        }`}
                      >
                        {msg.verification.status === 'verified' ? (
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        )}
                        <span>{msg.verification.detail}</span>
                      </span>
                    )}
                  </div>

                  {/* Extracted Formula + KaTeX + Send Actions */}
                  {msg.aiPayload.extractedFormula && (
                    <div
                      className="p-3.5 rounded-2xl bg-white dark:bg-[#060C1C] border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3"
                      dir="ltr"
                    >
                      <div className="space-y-1 min-w-0">
                        {msg.aiPayload.latexFormula ? (
                          <KatexFormula
                            latex={msg.aiPayload.latexFormula}
                            className="text-base text-slate-900 dark:text-white"
                          />
                        ) : (
                          <code className="font-mono text-sm sm:text-base font-bold text-slate-900 dark:text-white break-all">
                            {msg.aiPayload.extractedFormula}
                          </code>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {msg.aiPayload.extractedFormula.includes('=') &&
                        hasAlgebraicVariable(msg.aiPayload.extractedFormula) ? (
                          <button
                            type="button"
                            onClick={() => onSendToSolver(msg.aiPayload!.extractedFormula)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-white"
                            style={{ backgroundColor: 'var(--calc-accent)' }}
                          >
                            <span>{t.aiConvertToFormula}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              const expr = msg.aiPayload!.extractedFormula.includes('=')
                                ? msg.aiPayload!.extractedFormula.split('=')[0].trim()
                                : msg.aiPayload!.extractedFormula;
                              onSendToCalculator(expr);
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold text-white"
                            style={{ backgroundColor: 'var(--calc-accent)' }}
                          >
                            <span>{t.evaluate}</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Summary */}
                  <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed whitespace-pre-wrap">
                    <RichMathText text={msg.aiPayload.summary} />
                  </p>

                  {/* Ordered Step-by-Step Guide */}
                  {msg.aiPayload.steps?.length > 0 && (
                    <ol className="space-y-2 list-decimal list-inside text-sm text-slate-700 dark:text-slate-300">
                      {msg.aiPayload.steps.map((step, idx) => (
                        <li key={idx} className="leading-relaxed">
                          <RichMathText text={step} />
                        </li>
                      ))}
                    </ol>
                  )}

                  {/* Mistake Diagnostics */}
                  {msg.aiPayload.mistakeCheck && (
                    <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs sm:text-sm text-amber-700 dark:text-amber-300">
                      <RichMathText text={msg.aiPayload.mistakeCheck} />
                    </div>
                  )}

                  {/* Alternative Method */}
                  {msg.aiPayload.alternativeMethod && (
                    <div className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800">
                      <RichMathText text={msg.aiPayload.alternativeMethod} />
                    </div>
                  )}

                  {/* Separate Final Answer Box + Copy / Save Controls */}
                  <div className="p-3.5 rounded-2xl bg-blue-500/10 dark:bg-sky-500/10 border border-blue-500/30 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-[11px] font-semibold uppercase tracking-wide text-blue-600 dark:text-sky-400">
                        {isFa ? 'پاسخ نهایی' : 'Final Answer'}
                      </div>
                      <div
                        className="text-base sm:text-lg font-mono font-bold text-slate-900 dark:text-white mt-0.5"
                        dir={/[\u0600-\u06FF]/.test(msg.aiPayload.finalAnswer) ? 'auto' : 'ltr'}
                      >
                        <RichMathText text={msg.aiPayload.finalAnswer} />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyAnswer(msg.id, msg.aiPayload!.finalAnswer)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200"
                      >
                        {copiedId === msg.id ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                        <span>{copiedId === msg.id ? t.copied : t.copyResult}</span>
                      </button>

                      {onSaveFormula && msg.aiPayload.extractedFormula && (
                        <button
                          type="button"
                          onClick={() => handleSaveProblem(msg.id, msg.aiPayload!)}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200"
                        >
                          {savedId === msg.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <BookmarkPlus className="w-3.5 h-3.5 text-blue-500" />
                          )}
                          <span>
                            {savedId === msg.id
                              ? isFa
                                ? 'ذخیره شد'
                                : 'Saved'
                              : t.saveFormula}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Interactive Follow-up Actions */}
                  <div className="flex flex-wrap gap-2 pt-1">
                    {(isFa
                      ? [
                          'این حل را ساده‌تر توضیح بده',
                          'یک مثال تمرینی مشابه طرح کن و حل کن',
                          'روش حل دوم را نشان بده',
                        ]
                      : [
                          'Explain this more simply',
                          'Create and solve a similar practice problem',
                          'Show an alternative method',
                        ]
                    ).map((followUp) => (
                      <button
                        key={followUp}
                        type="button"
                        disabled={loading}
                        onClick={() => sendPrompt(followUp)}
                        className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:border-blue-500/40 disabled:opacity-50"
                      >
                        {followUp}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ))
        )}

        {loading && (
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 py-2">
            <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
            <span>
              {isFa
                ? 'در حال ارتباط امن با سرور Gemini و تحلیل گام‌به‌گام...'
                : 'Connecting to Gemini AI and verifying steps...'}
            </span>
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      {/* Composer Bar */}
      <div className="instrument-panel rounded-3xl bg-white dark:bg-[#081022] border border-slate-200 dark:border-slate-800 p-4 space-y-3">
        {imagePreview && (
          <div className="flex items-center gap-3 p-2.5 rounded-2xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <img
              src={imagePreview}
              alt="Formula scan preview"
              className="w-16 h-12 object-cover rounded-xl"
            />
            <span className="text-xs text-slate-600 dark:text-slate-300 flex-1">
              {isFa ? 'تصویر فرمول پیوست شد' : 'Formula image attached'}
            </span>
            <button
              type="button"
              onClick={() => setImagePreview(null)}
              className="text-xs text-rose-500 hover:underline px-2"
            >
              {isFa ? 'حذف' : 'Remove'}
            </button>
          </div>
        )}

        <textarea
          ref={textareaRef}
          rows={2}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              sendPrompt();
            }
          }}
          placeholder={modeHint}
          className="w-full p-3.5 rounded-2xl bg-slate-100 dark:bg-[#050811] border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 cursor-pointer hover:border-blue-500/40">
            <Camera className="w-4 h-4 text-blue-500" />
            <span>{t.aiUploadImage}</span>
            <input
              type="file"
              accept="image/*"
              onChange={handleImageUpload}
              className="hidden"
            />
          </label>

          <button
            type="button"
            disabled={loading || (!prompt.trim() && !imagePreview)}
            onClick={() => sendPrompt()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-white font-semibold text-sm shadow-md disabled:opacity-50"
            style={{ backgroundColor: 'var(--calc-accent)' }}
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            <span>{t.aiSend}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
