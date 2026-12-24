import { useWeather } from '@/context/weather-context';
import { CHART_COLORS } from '@/lib/chart-colors';
import { roundTemperature } from '@/lib/weather';
import WeeklyTrendChart from '@/pages/ForecastPage/sections/WeeklyTrendChart';

export default function WeeklyForecastPanel() {
  const { daily, tempMode } = useWeather();
  if (daily.length === 0) return null;

  const highs = daily.map((day) => (tempMode === 'feels' ? day.apparentMax : day.max));
  const lows = daily.map((day) => (tempMode === 'feels' ? day.apparentMin : day.min));
  const weekMax = Math.max(...highs);
  const weekMin = Math.min(...lows);
  const maxProb = Math.max(...daily.map((day) => day.precipitationProbability));
  const totalPrecip = daily.reduce((sum, day) => sum + day.precipitationSum, 0);
  const hottest = daily[highs.indexOf(weekMax)];
  const coldest = daily[lows.indexOf(weekMin)];

  return (
    <section className="min-w-0 rounded-[26px] border border-border bg-card p-5 sm:p-6 lg:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-display text-[11px] font-semibold tracking-normal text-muted-foreground">
            WEEKLY OUTLOOK
          </p>
          <h2 className="mt-1.5 text-xl font-semibold sm:text-2xl">未来 7 天趋势</h2>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {tempMode === 'feels' ? '体感温度' : '平均气温'}口径 · 最高、均温、最低三条趋势线；逐日范围带见下方列表
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="h-[2px] w-5 rounded-full" style={{ backgroundColor: CHART_COLORS.chart2 }} />
            最高
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-[2px] w-5 rounded-full" style={{ backgroundColor: CHART_COLORS.chart1 }} />
            均温
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-[2px] w-5 rounded-full" style={{ backgroundColor: CHART_COLORS.chart3 }} />
            最低
          </span>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        <div className="rounded-2xl bg-[var(--fill-1)] px-3.5 py-3">
          <p className="text-[11px] text-muted-foreground">本周最高</p>
          <p className="tabular-nums mt-1 font-display text-[26px] font-semibold leading-none">
            {roundTemperature(weekMax)}°
            <span className="ml-1.5 text-[11px] font-medium text-muted-foreground">{hottest?.dayLabel}</span>
          </p>
        </div>
        <div className="rounded-2xl bg-[var(--fill-1)] px-3.5 py-3">
          <p className="text-[11px] text-muted-foreground">本周最低</p>
          <p className="tabular-nums mt-1 font-display text-[26px] font-semibold leading-none">
            {roundTemperature(weekMin)}°
            <span className="ml-1.5 text-[11px] font-medium text-muted-foreground">{coldest?.dayLabel}</span>
          </p>
        </div>
        <div className="rounded-2xl bg-[var(--fill-1)] px-3.5 py-3">
          <p className="text-[11px] text-muted-foreground">最大降水概率</p>
          <p className="tabular-nums mt-1 font-display text-[26px] font-semibold leading-none">
            {maxProb}
            <span className="ml-0.5 text-xs font-medium text-muted-foreground">%</span>
          </p>
        </div>
        <div className="rounded-2xl bg-[var(--fill-1)] px-3.5 py-3">
          <p className="text-[11px] text-muted-foreground">7 天累计降水</p>
          <p className="tabular-nums mt-1 font-display text-[26px] font-semibold leading-none">
            {totalPrecip.toFixed(1)}
            <span className="ml-1 text-xs font-medium text-muted-foreground">mm</span>
          </p>
        </div>
      </div>

      <div className="mt-5 min-w-0 rounded-[22px] border border-border/70 bg-[var(--fill-1)] p-3 sm:p-5">
        <WeeklyTrendChart daily={daily} tempMode={tempMode} />
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
        7 天趋势来自 Open-Meteo 主预报；短临与逐时变化会随每 15 分钟快照更新，长期预报请关注模式间差异。
      </p>
    </section>
  );
}