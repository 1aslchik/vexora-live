import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

declare global {
  interface Window {
    __vexoraDeferredInstallPrompt?: BeforeInstallPromptEvent | null;
  }
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(() =>
    typeof window !== 'undefined' ? window.__vexoraDeferredInstallPrompt ?? null : null
  );
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsInstalled(isStandalone);

    const userAgent = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(userAgent));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      const promptEvent = e as BeforeInstallPromptEvent;
      window.__vexoraDeferredInstallPrompt = promptEvent;
      setDeferredPrompt(promptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      window.__vexoraDeferredInstallPrompt = null;
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const install = async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    const activePrompt = deferredPrompt || window.__vexoraDeferredInstallPrompt;
    if (!activePrompt) return 'unavailable';
    await activePrompt.prompt();
    const { outcome } = await activePrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      window.__vexoraDeferredInstallPrompt = null;
      setDeferredPrompt(null);
      return 'accepted';
    }
    return 'dismissed';
  };

  const downloadLauncher = () => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;
    const targetUrl = window.location.origin;
    const safeHref = targetUrl.replace(/"/g, '&quot;');
    const safeJsUrl = JSON.stringify(targetUrl);

    const html = `<!doctype html>
<html lang="uz">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta http-equiv="refresh" content="0;url=${safeHref}" />
  <title>Vexora — Huquqiy va Kiber-Himoya Ilovasi</title>
  <style>
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#060913;color:#f8fafc;font-family:system-ui,-apple-system,sans-serif;text-align:center;padding:24px}
    .card{max-width:420px;width:100%;padding:32px;border-radius:20px;background:#0b1120;border:1px solid rgba(245,158,11,0.35);box-shadow:0 24px 60px rgba(0,0,0,0.6)}
    h1{margin:0 0 8px;font-size:24px;color:#f59e0b}
    p{margin:0 0 20px;font-size:14px;color:#cbd5e1;line-height:1.5}
    a{display:inline-block;padding:12px 24px;border-radius:12px;background:#f59e0b;color:#060913;font-weight:700;text-decoration:none}
  </style>
</head>
<body>
  <div class="card">
    <h1>Vexora</h1>
    <p>Huquqiy va Kiber-Himoya platformasi ochilmoqda...</p>
    <a href="${safeHref}">Vexora Ilovasini Ochish</a>
  </div>
  <script>window.location.replace(${safeJsUrl});</script>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'Vexora-App.html';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 4000);
  };

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    install,
    downloadLauncher,
  };
}
