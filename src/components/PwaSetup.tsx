import { useEffect } from 'react';

function prependLink(rel: string, href: string, extra?: Record<string, string>) {
  const existing = document.head.querySelector(`link[rel="${rel}"][data-sky-pwa="true"]`);
  if (existing) return;
  const link = document.createElement('link');
  link.rel = rel;
  link.href = href;
  link.dataset.skyPwa = 'true';
  for (const [key, value] of Object.entries(extra ?? {})) {
    link.setAttribute(key, value);
  }
  document.head.appendChild(link);
}

function resolveBase() {
  const configured = (import.meta.env.MIAODA_CLIENT_BASE_PATH || '/').replace(/\/?$/, '/');
  if (import.meta.env.STANDALONE_BUILD === 'true') {
    // Standalone builds use relative assets: derive the deployment directory from the entry module URL,
    // so the same package works at a domain root or under a sub-path without rebuilding.
    const script = document.querySelector<HTMLScriptElement>('script[type="module"][src]');
    if (script?.src) {
      try {
        const url = new URL('../', script.src);
        if (url.origin === window.location.origin) return url.pathname.replace(/\/?$/, '/');
      } catch {
        // Fall back to the configured base.
      }
    }
  }
  return configured;
}

export default function PwaSetup() {
  useEffect(() => {
    const base = resolveBase();
    prependLink('manifest', `${base}manifest.webmanifest`);
    prependLink('apple-touch-icon', `${base}icons/icon-180.png`, { sizes: '180x180' });
    prependLink('icon', `${base}icons/icon-32.png`, { sizes: '32x32', type: 'image/png' });

    const ensureMeta = (name: string, content: string, overwrite = true) => {
      let meta = document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
      if (!meta) {
        meta = document.createElement('meta');
        meta.name = name;
        document.head.appendChild(meta);
      }
      if (overwrite || !meta.content) meta.content = content;
    };
    ensureMeta('theme-color', document.documentElement.classList.contains('dark') ? '#000000' : '#f2f2f7', false);
    ensureMeta('apple-mobile-web-app-capable', 'yes');
    ensureMeta('apple-mobile-web-app-status-bar-style', 'black-translucent');
    ensureMeta('apple-mobile-web-app-title', '快收伞');
    ensureMeta('mobile-web-app-capable', 'yes');

    const capacitor = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
    if (capacitor?.isNativePlatform?.()) {
      document.documentElement.classList.add('native-shell');
    }

    const isNativeBuild = import.meta.env.CAPACITOR_BUILD === 'true';
    if (import.meta.env.PROD && !isNativeBuild && 'serviceWorker' in navigator) {
      let registration: ServiceWorkerRegistration | null = null;
      let lastCheckedAt = 0;
      const UPDATE_INTERVAL_MS = 30 * 60 * 1000;
      const maybeUpdate = () => {
        if (document.hidden || !registration) return;
        const now = Date.now();
        if (now - lastCheckedAt < UPDATE_INTERVAL_MS) return;
        lastCheckedAt = now;
        // Silent background update check: never force reload an open page or pop update prompts.
        registration.update().catch(() => undefined);
      };
      const register = () => {
        navigator.serviceWorker
          .register(`${base}sw.js`, { scope: base })
          .then((reg) => {
            registration = reg;
            lastCheckedAt = Date.now();
          })
          .catch(() => {
            // PWA shell registration is progressive enhancement; the app still runs online without it.
          });
      };
      document.addEventListener('visibilitychange', maybeUpdate);
      if (document.readyState === 'complete') register();
      else window.addEventListener('load', register, { once: true });
      return () => {
        document.removeEventListener('visibilitychange', maybeUpdate);
        window.removeEventListener('load', register);
      };
    }
  }, []);

  return null;
}
