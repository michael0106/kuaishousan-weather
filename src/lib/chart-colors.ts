// Colors for canvas/SVG/Leaflet libraries that cannot parse CSS variables.
// These hex literals mirror the tokens in src/tailwind-theme.css one-for-one.
export const CHART_COLORS = {
  chart1: '#3EE0C4',
  chart2: '#F2B45E',
  chart3: '#5FB8E8',
  chart4: '#F07A66',
  chart5: '#8FCE7A',
  background: '#061219',
  card: '#0A1A22',
  foreground: '#E8F1F2',
  muted: '#86A0A9',
  border: '#1A333D',
  primary: '#3EE0C4',
  grid: 'rgba(232, 241, 242, 0.08)',
  tooltipBg: 'rgba(8, 22, 29, 0.94)',
} as const;

export const RAIN_COLORS = ['#3B82F6', '#3B82F6', '#22D3EE', '#34D399', '#FACC15', '#FB923C', '#EF4444'] as const;

export const RAIN_COLORS_COLORBLIND = ['#0072B2', '#0072B2', '#56B4E9', '#009E73', '#F0E442', '#E69F00', '#D55E00'] as const;

export const RAIN_LEVEL_LABELS = ['无回波', '0.1–0.5', '0.5–2.5', '2.5–8', '8–16', '16–50', '≥50'] as const;

export const MAP_COLORS = {
  amapAttribution: '#6F8B95',
} as const;