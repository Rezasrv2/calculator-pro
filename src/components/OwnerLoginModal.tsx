import { FormEvent, useEffect, useState } from 'react';
import { Lock, ShieldCheck, X } from 'lucide-react';
import { LanguageCode } from '../types/calculator';
import { apiUrl } from '../utils/apiClient';

interface OwnerLoginModalProps {
  open: boolean;
  language: LanguageCode;
  onClose: () => void;
  onAuthenticated: (token: string) => void;
}

export function OwnerLoginModal({
  open,
  language,
  onClose,
  onAuthenticated,
}: OwnerLoginModalProps) {
  const isFa = language === 'fa' || language === 'ar';
  const [needsSetup, setNeedsSetup] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setPassword('');
    setLoadingStatus(true);
    fetch(apiUrl('/api/owner/auth-status'))
      .then((r) => r.json())
      .then((data: { needsSetup?: boolean }) => {
        setNeedsSetup(Boolean(data.needsSetup));
      })
      .catch(() => {
        setNeedsSetup(false);
      })
      .finally(() => setLoadingStatus(false));
  }, [open]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!username.trim() || !password) {
      setError(
        isFa ? 'لطفاً نام کاربری و رمز عبور را وارد کنید.' : 'Please enter username and password.'
      );
      return;
    }

    setSubmitting(true);
    try {
      if (needsSetup) {
        const setupRes = await fetch(apiUrl('/api/owner/setup'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username: username.trim(), password }),
        });
        const setupData = (await setupRes.json()) as { ok?: boolean; error?: string };
        if (!setupRes.ok) {
          setError(setupData.error || (isFa ? 'تنظیم اولیه ناموفق بود.' : 'Initial setup failed.'));
          setSubmitting(false);
          return;
        }
        setNeedsSetup(false);
      }

      const loginRes = await fetch(apiUrl('/api/owner/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: username.trim(), password }),
      });
      const loginData = (await loginRes.json()) as { token?: string; error?: string };
      if (!loginRes.ok || !loginData.token) {
        setError(loginData.error || (isFa ? 'نام کاربری یا رمز عبور نادرست است.' : 'Invalid credentials.'));
        return;
      }

      setPassword('');
      onAuthenticated(loginData.token);
    } catch {
      setError(isFa ? 'خطا در ارتباط با سرور.' : 'Server connection error.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="owner-auth-title"
    >
      <div className="w-full max-w-sm rounded-3xl bg-slate-900 border border-slate-700/80 shadow-2xl p-6 text-slate-100">
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400">
              {needsSetup ? <ShieldCheck className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
            </div>
            <div>
              <h2 id="owner-auth-title" className="text-base font-bold">
                {needsSetup
                  ? isFa
                    ? 'تنظیم رمز اولیه مالک'
                    : 'Initial Owner Setup'
                  : isFa
                    ? 'ورود امن مدیریت'
                    : 'Owner Sign In'}
              </h2>
              <p className="text-[11px] text-slate-400">
                {needsSetup
                  ? isFa
                    ? 'برای نخستین ورود، نام کاربری مالک و رمز دلخواه (حداقل ۸ کاراکتر) را ثبت کنید.'
                    : 'Set the initial owner password (min 8 chars) for first-run access.'
                  : isFa
                    ? 'دسترسی اختصاصی مالک سیستم'
                    : 'Private Owner Console Access'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isFa ? 'بستن' : 'Close'}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {loadingStatus ? (
          <div className="py-8 text-center text-sm text-slate-400">
            {isFa ? 'در حال بررسی وضعیت امنیتی...' : 'Checking security status...'}
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="owner-username"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                {isFa ? 'نام کاربری' : 'Username'}
              </label>
              <input
                id="owner-username"
                type="text"
                autoComplete="username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                dir="ltr"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label
                htmlFor="owner-password"
                className="block text-xs font-medium text-slate-300 mb-1.5"
              >
                {isFa ? 'رمز عبور' : 'Password'}
              </label>
              <input
                id="owner-password"
                type="password"
                autoComplete={needsSetup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                dir="ltr"
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-slate-100 text-sm focus:outline-none focus:border-blue-500"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-xl bg-rose-950/70 border border-rose-500/40 px-3 py-2 text-xs text-rose-200"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-semibold transition-colors"
            >
              {submitting
                ? isFa
                  ? 'در حال بررسی...'
                  : 'Verifying...'
                : needsSetup
                  ? isFa
                    ? 'ثبت رمز و ورود'
                    : 'Set Password & Sign In'
                  : isFa
                    ? 'ورود به پنل'
                    : 'Sign In'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
