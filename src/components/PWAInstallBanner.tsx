import { useEffect, useState } from 'react';
import { Download, WifiOff } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia?.('(display-mode: standalone)');
    const mqFull = window.matchMedia?.('(display-mode: fullscreen)');
    if (mq?.matches || mqFull?.matches) {
      setIsInstalled(true);
    }

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const onAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    window.addEventListener('appinstalled', onAppInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('appinstalled', onAppInstalled);
    };
  }, []);

  const install = async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    setDeferredPrompt(null);
    return outcome === 'accepted';
  };

  return { canInstall: Boolean(deferredPrompt) && !isInstalled, install };
}

export function PWAInstallButton({ isFa }: { isFa: boolean }) {
  const { canInstall, install } = usePWAInstall();
  if (!canInstall) return null;

  return (
    <button
      type="button"
      onClick={install}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold shadow-sm transition-colors"
    >
      <Download className="w-3.5 h-3.5" />
      <span>{isFa ? 'نصب برنامه (PWA)' : 'Install App'}</span>
    </button>
  );
}

export function OfflineIndicator({ isFa }: { isFa: boolean }) {
  const [offline, setOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const goOffline = () => setOffline(true);
    const goOnline = () => setOffline(false);
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div className="rounded-2xl bg-amber-950/75 border border-amber-500/40 px-4 py-2 flex items-center gap-2 text-xs text-amber-200">
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>
        {isFa
          ? 'حالت آفلاین فعال است — تمام محاسبه‌گرها، نمودارها و حل معادلات بدون اینترنت کار می‌کنند.'
          : 'Offline mode active — all built-in calculators, graphing, and equation solvers remain ready.'}
      </span>
    </div>
  );
}
