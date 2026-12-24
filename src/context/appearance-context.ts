import { createContext, useContext } from 'react';

export type AppearanceTheme = 'system' | 'light' | 'dark';

export interface AppearanceContextValue {
  theme: AppearanceTheme;
  resolvedTheme: 'light' | 'dark';
  setAppearanceTheme: (mode: AppearanceTheme) => void;
  reduceMotion: boolean;
  setReduceMotion: (value: boolean) => void;
  colorBlind: boolean;
  setColorBlind: (value: boolean) => void;
}

export const AppearanceContext = createContext<AppearanceContextValue | null>(null);

export function useAppearance(): AppearanceContextValue {
  const ctx = useContext(AppearanceContext);
  if (!ctx) throw new Error('useAppearance must be used inside AppearanceProvider');
  return ctx;
}
