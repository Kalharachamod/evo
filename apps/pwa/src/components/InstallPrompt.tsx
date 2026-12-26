import { useEffect, useState } from 'react';
import { Download, RefreshCw, X } from 'lucide-react';
import { useRegisterSW } from 'virtual:pwa-register/react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'evo-install-dismissed';

/** "Install EVO" banner (Chrome/Edge/Android) + "new version available" notice. */
export function InstallPrompt() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [hidden, setHidden] = useState(() => {
    try {
      return localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      return false;
    }
  });
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();

  useEffect(() => {
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onPrompt);
    return () => window.removeEventListener('beforeinstallprompt', onPrompt);
  }, []);

  if (needRefresh) {
    return (
      <div className="fixed inset-x-4 bottom-24 z-[70] mx-auto flex max-w-sm items-center gap-3 rounded-2xl bg-forest-900 p-3 text-sm text-white shadow-lg lg:bottom-6">
        <RefreshCw size={15} className="text-holo-400" />
        <span className="flex-1">A new version of EVO is ready.</span>
        <button onClick={() => updateServiceWorker(true)} className="rounded-lg bg-white px-3 py-1.5 font-semibold text-forest-900">
          Update
        </button>
      </div>
    );
  }

  if (!deferred || hidden) return null;

  const dismiss = () => {
    setHidden(true);
    try {
      localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="fixed inset-x-4 bottom-24 z-[70] mx-auto flex max-w-sm items-center gap-3 rounded-2xl border border-forest-100 bg-white p-3 shadow-lg lg:bottom-6">
      <img src="/icons/icon.svg" alt="" className="h-10 w-10" />
      <div className="flex-1 text-sm">
        <p className="font-semibold text-slate-800">Install EVO</p>
        <p className="text-xs text-slate-500">Use it like an app, even offline.</p>
      </div>
      <button
        onClick={async () => {
          await deferred.prompt();
          await deferred.userChoice;
          setDeferred(null);
        }}
        className="flex items-center gap-1 rounded-lg bg-forest-600 px-3 py-2 text-sm font-semibold text-white"
      >
        <Download size={14} /> Install
      </button>
      <button onClick={dismiss} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100" aria-label="Dismiss">
        <X size={15} />
      </button>
    </div>
  );
}
