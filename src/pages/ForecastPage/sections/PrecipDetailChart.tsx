import { useTheme } from 'next-themes';
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { usePrefersReducedMotion } from '@/hooks/use-prefers-reduced-motion';
import { CHART_COLORS } from '@/lib/chart-colors';
import type { IMinutePoint } from '@/types/weather';

interface PrecipDetailChartProps {
  points: IMinutePoint[];
  activeMinutesFromNow?: number | null;
}

interface NowcastTooltipProps {
  active?: boolean;
  payload?: Array<{ payload?: IMinutePoint }>;
}

const TICKS = [0, 30, 60, 90, 120];

function formatTick(value: number): string {
  if (value === 0) return '现在';
  if (value === 120) return '2 小时';
  return `+${value} 分`;
}

function NowcastTooltip({ active, payload }: NowcastTooltipProps) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="rounded-xl border border-border bg-popover px-3.5 py-2.5 shadow-xl">
      <p className="font-display text-sm font-semibold tracking-normal text-foreground">
        {point.label} · +{point.minutesFromNow} 分
      </p>
      <div className="mt-2 space-y-1 text-xs">
        <p className="flex items-center justify-between gap-5">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span className="size-2 rounded-full" style={{ backgroundColor: CHART_COLORS.chart1 }} />
            降水强度
          </span>
          <span className="font-display text-sm font-semibold">{point.precipitation.toFixed(2)} mm/h</span>
        </p>
        <p className="flex items-center justify-between gap-5">
          <span className="flex items-center gap-1.5 text-muted-foreground">
            <span className="size-2 rounded-full" style={{ backgroundColor: CHART_COLORS.chart2 }} />
            降水概率
          </span>
          <span className="font-display text-sm font-semibold">{point.probability}%</span>
        </p>
        <p className="flex items-center justify-between gap-5">
          <span className="text-muted-foreground">气温</span>
          <span className="font-display text-sm font-semibold">{point.temperature.toFixed(1)}°</span>
        </p>
      </div>
    </div>
  );
}

export default function PrecipDetailChart({ points, activeMinutesFromNow = null }: PrecipDetailChartProps) {
  useTheme();
  const reducedMotion = usePrefersReducedMotion();
  const maxValue = Math.max(...points.map((point) => point.precipitation));
  const yMax = Math.max(0.6, Math.ceil(maxValue * 1.25 * 10) / 10);

  return (
    <div className="h-[230px] w-full sm:h-[270px]" role="img" aria-label="未来 120 分钟降水强度与降水概率曲线">
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={points} margin={{ top: 12, right: 2, left: -12, bottom: 0 }}>
          <defs>
            <linearGradient id="nowcastPrecipFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={CHART_COLORS.chart1} stopOpacity={0.45} />
              <stop offset="100%" stopColor={CHART_COLORS.chart1} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke={CHART_COLORS.border} strokeDasharray="3 6" vertical={false} />
          <XAxis
            dataKey="minutesFromNow"
            type="number"
            domain={[0, 120]}
            ticks={TICKS}
            tickFormatter={formatTick}
            axisLine={false}
            tickLine={false}
            tick={{ fill: CHART_COLORS.muted, fontSize: 11 }}
            tickMargin={10}
          />
          <YAxis
            yAxisId="precip"
            domain={[0, yMax]}
            width={42}
            axisLine={false}
            tickLine={false}
            tick={{ fill: CHART_COLORS.muted, fontSize: 10 }}
            tickFormatter={(value: number) => `${value.toFixed(1)}`}
          />
          <YAxis
            yAxisId="prob"
            orientation="right"
            domain={[0, 100]}
            ticks={[0, 50, 100]}
            width={40}
            axisLine={false}
            tickLine={false}
            tick={{ fill: CHART_COLORS.muted, fontSize: 10 }}
            tickFormatter={(value: number) => `${value}%`}
          />
          <Tooltip content={<NowcastTooltip />} cursor={{ stroke: CHART_COLORS.chart1, strokeWidth: 1, strokeDasharray: '4 4' }} />
          {activeMinutesFromNow !== null ? (
            <ReferenceLine
              x={activeMinutesFromNow}
              yAxisId="precip"
              stroke={CHART_COLORS.foreground}
              strokeOpacity={0.6}
              strokeDasharray="3 3"
            />
          ) : null}
          <Area
            yAxisId="precip"
            type="monotone"
            dataKey="precipitation"
            name="降水强度"
            isAnimationActive={!reducedMotion}
            stroke={CHART_COLORS.chart1}
            strokeWidth={2.4}
            fill="url(#nowcastPrecipFill)"
            dot={false}
            activeDot={{ r: 4, fill: CHART_COLORS.chart1, stroke: CHART_COLORS.background, strokeWidth: 2 }}
          />
          <Line
            yAxisId="prob"
            type="monotone"
            dataKey="probability"
            name="降水概率"
            isAnimationActive={!reducedMotion}
            stroke={CHART_COLORS.chart2}
            strokeWidth={1.8}
            strokeDasharray="5 5"
            dot={false}
            activeDot={{ r: 3.5, fill: CHART_COLORS.chart2, stroke: CHART_COLORS.background, strokeWidth: 2 }}
          />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}