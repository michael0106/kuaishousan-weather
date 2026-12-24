import { useMemo } from 'react';
import { useTheme } from 'next-themes';

// Colors for canvas/SVG/Recharts/Leaflet libraries that cannot parse CSS variables.
// Read live CSS custom properties on every access so theme switches update immediately.
const TOKEN_MAP = {
  chart1: '--chart-1',
  chart2: '--chart-2',
  chart3: '--chart-3',
  chart4: '--chart-4',
  chart5: '--chart-5',
  background: '--bg-grouped',
  card: '--card',
  foreground: '--foreground',
  muted: '--muted-foreground',
  border: '--separator',
  primary: '--accent-fill',
  primaryIcon: '--accent',
  accentText: '--accent-text',
} as const;

export interface ChartPalette {
  chart1: string;
  chart2: string;
  chart3: string;
  chart4: string;
  chart5: string;
  background: string;
  card: string;
  foreground: string;
  muted: string;
  border: string;
  primary: string;
  primaryIcon: string;
  accentText: string;
  grid: string;
  tooltipBg: string;
}

function readToken(varName: string, fallback: string): string {
  if (typeof window === 'undefined' || typeof document === 'undefined') return fallback;
  const value = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  return value || fallback;
}

function buildChartPalette(isDark?: boolean): ChartPalette {
  const resolvedDark =
    isDark ?? (typeof document !== 'undefined' ? document.documentElement.classList.contains('dark') : true);
  return {
    chart1: readToken(TOKEN_MAP.chart1, '#0071ec'),
    chart2: readToken(TOKEN_MAP.chart2, '#bf3000'),
    chart3: readToken(TOKEN_MAP.chart3, '#0a6e8c'),
    chart4: readToken(TOKEN_MAP.chart4, '#8e44ad'),
    chart5: readToken(TOKEN_MAP.chart5, '#1e7e34'),
    background: readToken(TOKEN_MAP.background, '#f2f2f7'),
    card: readToken(TOKEN_MAP.card, '#ffffff'),
    foreground: readToken(TOKEN_MAP.foreground, '#000000'),
    muted: readToken(TOKEN_MAP.muted, 'rgba(60,60,67,0.73)'),
    border: readToken(TOKEN_MAP.border, 'rgba(60,60,67,0.16)'),
    primary: readToken(TOKEN_MAP.primary, '#0071ec'),
    primaryIcon: readToken(TOKEN_MAP.primaryIcon, '#007aff'),
    accentText: readToken(TOKEN_MAP.accentText, '#0062ce'),
    grid: resolvedDark ? 'rgba(235, 235, 245, 0.08)' : 'rgba(60, 60, 67, 0.08)',
    tooltipBg: resolvedDark ? 'rgba(44, 44, 46, 0.96)' : 'rgba(255, 255, 255, 0.96)',
  };
}

/**
 * Live color table for Recharts / Leaflet props.
 * Accessing CHART_COLORS.primary inside JSX or render functions resolves the current theme token.
 */
export const CHART_COLORS = new Proxy({} as ChartPalette, {
  get(_target, prop: string) {
    return buildChartPalette()[prop as keyof ChartPalette];
  },
});

export function useChartPalette(): ChartPalette {
  const { resolvedTheme } = useTheme();
  return useMemo(() => buildChartPalette(resolvedTheme === 'dark'), [resolvedTheme]);
}

export const RAIN_COLORS = ['#3B82F6', '#3B82F6', '#22D3EE', '#34D399', '#FACC15', '#FB923C', '#EF4444'] as const;

export const RAIN_COLORS_COLORBLIND = ['#0072B2', '#0072B2', '#56B4E9', '#009E73', '#F0E442', '#E69F00', '#D55E00'] as const;

export const RAIN_LEVEL_LABELS = ['无回波', '0.1–0.5', '0.5–2.5', '2.5–8', '8–16', '16–50', '≥50'] as const;

export const MAP_COLORS = {
  amapAttribution: '#6F8B95',
} as const;
