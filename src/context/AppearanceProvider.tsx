import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ThemeProvider, useTheme } from 'next-themes';
import { readCloudSettings, saveCloudSettings } from '@/lib/storage';

import { AppearanceContext, type AppearanceContextValue, type AppearanceTheme } from './appearance-context';

const REDUCE_MOTION_KEY = 'ksy-reduce-motion';
const THEME_STORAGE_KEY = 'ksy-color-scheme';

function readReduceMotion(): boolean {
  try {
    return window.localStorage.getItem(REDUCE_MOTION_KEY) === '1';
  } catch {
    return false;
  }
}

function syncMotionAttribute(reduceOverride: boolean) {
  const systemReduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduceOverride || systemReduce) {
    document.documentElement.setAttribute('data-reduced-motion', 'reduce');
  } else {
    document.documentElement.removeAttribute('data-reduced-motion');
  }
}

function AppearanceBridge({ children }: { children: ReactNode }) {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const [reduceMotion, setReduceMotionState] = useState<boolean>(() => readReduceMotion());
  const [colorBlind, setColorBlindState] = useState<boolean>(() => readCloudSettings().colorBlind);

  const normalizedTheme: AppearanceTheme =
    theme === 'light' || theme === 'dark' ? theme : 'system';

  // Keep native chrome meta tags synchronized with the resolved scheme.
  useEffect(() => {
    const applyMeta = () => {
      const isDark = document.documentElement.classList.contains('dark');
      document.documentElement.style.colorScheme = isDark ? 'dark' : 'light';
      const colorScheme = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]');
      if (colorScheme) colorScheme.setAttribute('content', isDark ? 'dark' : 'light');
      const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
      if (themeColor) themeColor.setAttribute('content', isDark ? '#000000' : '#f2f2f7');
    };
    applyMeta();
    const raf = requestAnimationFrame(applyMeta);
    return () => cancelAnimationFrame(raf);
  }, [resolvedTheme, theme]);

  // Apply reduce-motion attribute and react to OS preference changes.
  useEffect(() => {
    syncMotionAttribute(reduceMotion);
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => syncMotionAttribute(readReduceMotion());
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [reduceMotion]);

  // Cross-tab theme sync is handled natively by next-themes (state-only, without writing storage back).
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === REDUCE_MOTION_KEY || event.key === null) {
        setReduceMotionState(readReduceMotion());
      }
      setColorBlindState(readCloudSettings().colorBlind);
    };
    const onCloudSettings = () => setColorBlindState(readCloudSettings().colorBlind);
    window.addEventListener('storage', onStorage);
    window.addEventListener('ksy-cloud-settings', onCloudSettings);
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('ksy-cloud-settings', onCloudSettings);
    };
  }, []);

  const setAppearanceTheme = useCallback(
    (mode: AppearanceTheme) => {
      // next-themes stores "system" natively for follow-system mode and clears any light/dark override.
      // Storing "system" also avoids cross-tab storage write-back loops on remote tabs.
      setTheme(mode);
    },
    [setTheme],
  );

  const setReduceMotion = useCallback((value: boolean) => {
    setReduceMotionState(value);
    try {
      if (value) window.localStorage.setItem(REDUCE_MOTION_KEY, '1');
      else window.localStorage.removeItem(REDUCE_MOTION_KEY);
    } catch {
      // Ignore storage access errors.
    }
    syncMotionAttribute(value);
    window.dispatchEvent(new Event('ksy-motion-preference-change'));
  }, []);

  const setColorBlind = useCallback((value: boolean) => {
    setColorBlindState(value);
    const next = { ...readCloudSettings(), colorBlind: value };
    saveCloudSettings(next);
    window.dispatchEvent(new Event('ksy-cloud-settings'));
  }, []);

  const value: AppearanceContextValue = {
    theme: normalizedTheme,
    resolvedTheme: resolvedTheme === 'light' ? 'light' : 'dark',
    setAppearanceTheme,
    reduceMotion,
    setReduceMotion,
    colorBlind,
    setColorBlind,
  };

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function AppearanceProvider({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider
      attribute="class"
      defaultTheme="system"
      enableSystem
      enableColorScheme
      storageKey={THEME_STORAGE_KEY}
      themes={['light', 'dark']}
      disableTransitionOnChange={false}
    >
      <AppearanceBridge>{children}</AppearanceBridge>
    </ThemeProvider>
  );
}
