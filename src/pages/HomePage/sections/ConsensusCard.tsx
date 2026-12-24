import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, ChevronDown, Compass, GitCompareArrows, ShieldAlert, Sparkles } from 'lucide-react';
import { useWeather } from '@/context/weather-context';
import { buildCurrentModelSummary } from '@/lib/consensus';
import { parseCityTime, roundTemperature } from '@/lib/weather';
import { cn } from '@/lib/utils';
import type { IModelPoint, IModelSeries } from '@/types/snapshot';
import type { IHourlyPoint } from '@/types/weather';

const CORE_IDS: Array<IModelSeries['id']> = ['ecmwf', 'gfs', 'icon'];

export default function ConsensusCard() {
  const { aiBrief, models, consensus, hourly, alerts, forecast, tempMode, primarySource } = useWeather();
  const [expanded, setExpanded] = useState(false);

  const currentEpoch = forecast ? parseCityTime(forecast.current.time, forecast.utc_offset_seconds) : (hourly[0]?.epoch ?? 0);
  const modelSummary = useMemo(() => buildCurrentModelSummary(models, currentEpoch), [models, currentEpoch]);
  const coreCount = models.filter((model) => CORE_IDS.includes(model.id)).length;

  const startIndex = Math.max(
    0,
    hourly.findIndex((point) => point.epoch >= currentEpoch - 30 * 60 * 1000),
  );
  const tableHours = hourly.slice(startIndex, startIndex + 7);

  const modelMaps = useMemo(() => {
    const maps = new Map<IModelSeries['id'], Map<number, IModelPoint>>();
    for (const model of models) {
      const map = new Map<number, IModelPoint>();
      for (const point of model.points) map.set(Math.round(point.epoch / 1000), point);
      maps.set(model.id, map);
    }
    return maps;
  }, [models]);

  const consensusMap = useMemo(() => {
    const map = new Map<number, { temp: number | null; feelsLike: number | null; tempSpread: number | null }>();
    for (const point of consensus) {
      map.set(Math.round(point.epoch / 1000), {
        temp: point.temp,
        feelsLike: point.feelsLike,
        tempSpread: point.tempSpread,
      });
    }
    return map;
  }, [consensus]);

  if (!aiBrief) return null;

  const alertHeadline = alerts.length > 0 ? `官方预警生效：${alerts[0].title}` : null;
  const next24 = hourly.slice(startIndex, startIndex + 24);
  const peakProb = next24.reduce((max, point) => Math.max(max, point.probability), 0);
  const maxWind = next24.reduce((max, point) => Math.max(max, point.windSpeed), 0);
  const modelRisk =
    !alertHeadline && (peakProb >= 70 || maxWind >= 50)
      ? peakProb >= 70
        ? `模型提示（非官方预警）：未来 24 小时降水概率峰值 ${Math.round(peakProb)}%，请结合临近更新判断。`
        : `模型提示（非官方预警）：未来 24 小时最大风速约 ${Math.round(maxWind)} km/h，户外活动请留意。`
      : null;

  const modelField = (point: IModelPoint | undefined, mode: typeof tempMode) => {
    if (!point) return null;
    return mode === 'feels' ? point.feelsLike : point.temp;
  };

  return (
    <section className="relative min-w-0 overflow-hidden sky-card p-5 sm:p-6">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-28 size-72 rounded-full bg-[color-mix(in_srgb,var(--accent-fill)_10%,var(--card))] blur-3xl"
      />
      <div className="relative">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 font-display text-[11px] font-semibold tracking-normal text-accent-text">
              <Sparkles className="size-3.5" strokeWidth={1.9} />
              多源共识摘要
            </p>
            <h2 className="mt-2 text-lg font-semibold leading-snug sm:text-[21px]">{aiBrief.headline}</h2>
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1.5">
            <span
              className="rounded-full border border-primary/25 bg-[color-mix(in_srgb,var(--accent-fill)_10%,var(--card))] px-2.5 py-1 text-[10px] font-medium text-accent-text"
              title="当前为本地模板会商，未配置 LLM Key；只读本周期结构化快照，不改数字、不造预警"
            >
              自动摘要 · 规则引擎
            </span>
            <span className="text-[11px] text-muted-foreground">{aiBrief.confidenceLabel}</span>
          </div>
        </div>

        <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">{aiBrief.body}</p>

        {alertHeadline ? (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-warning/35 bg-warning/8 px-3 py-2.5 text-xs leading-relaxed text-foreground/90">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-warning" />
            <span>
              <span className="font-medium text-warning">官方预警</span> · {alertHeadline}
            </span>
          </div>
        ) : modelRisk ? (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-border/80 bg-[var(--fill-1)] px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-chart-2" />
            <span>{modelRisk}</span>
          </div>
        ) : null}

        <div className="mt-4 flex flex-wrap gap-2">
          {modelSummary.length > 0 ? (
            modelSummary.map((item) => {
              const isCore = CORE_IDS.includes(item.id as IModelSeries['id']);
              return (
                <div
                  key={item.id}
                  className={cn(
                    'flex min-w-[104px] flex-1 items-center justify-between gap-2 rounded-xl border px-3 py-2',
                    isCore ? 'border-border/85 bg-[var(--fill-1)]' : 'border-dashed border-border/75 bg-transparent',
                  )}
                  title={item.label}
                >
                  <span className="text-[11px] font-medium tracking-normal text-muted-foreground">{item.shortName}</span>
                  <span className="tabular-nums font-display text-lg font-semibold leading-none">
                    {item.temp === null ? '—' : `${roundTemperature(item.temp)}°`}
                  </span>
                </div>
              );
            })
          ) : (
            <span className="rounded-xl border border-dashed border-border px-3 py-2 text-xs text-muted-foreground">
              独立模式数据暂不可用
            </span>
          )}
          {modelSummary.length > 0 ? (
            <p className="w-full text-[10px] leading-relaxed text-muted-foreground">
              当前时段模式气温：{primarySource === 'qweather' ? '和风天气实况 + Open-Meteo 时序基线' : 'Open-Meteo 兼容模式'}；AIFS 仅作 AI 模式对照，不计入共识。
            </p>
          ) : null}
        </div>

        <div className="mt-4 grid gap-4 border-t border-[var(--separator)] pt-4 md:grid-cols-2 md:gap-6">
          <div>
            <p className="flex items-center gap-1.5 font-display text-[10px] font-semibold tracking-normal text-muted-foreground">
              <GitCompareArrows className="size-3.5" />
              模式差异
            </p>
            <p className="mt-2 text-sm leading-relaxed text-foreground/86">{aiBrief.divergence}</p>
          </div>
          <div className="md:border-l md:border-[var(--separator)] md:pl-6">
            <p className="flex items-center gap-1.5 font-display text-[10px] font-semibold tracking-normal text-muted-foreground">
              <Compass className="size-3.5" />
              出行建议
            </p>
            <p className="mt-2 text-sm leading-relaxed text-foreground/86">{aiBrief.advice}</p>
          </div>
        </div>

        <div className="mt-4 border-t border-[var(--separator)] pt-3">
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
            className="flex w-full items-center justify-between gap-3 rounded-lg py-1 text-left text-xs font-medium text-foreground transition-colors hover:text-accent-text"
          >
            <span>
              {expanded ? '收起逐小时比对' : `展开未来 7 小时多模式比对（${coreCount} 个独立模式 + AIFS）`}
              <span className="ml-2 text-[11px] font-normal text-muted-foreground">
                口径：{tempMode === 'feels' ? '体感温度' : '平均气温'}
              </span>
            </span>
            <ChevronDown className={cn('size-4 shrink-0 transition-transform', expanded && 'rotate-180')} />
          </button>

          {expanded ? (
            <div className="mt-2 overflow-x-auto rounded-xl border border-border/70">
              <table className="w-full min-w-[620px] border-collapse text-left text-xs">
                <thead>
                  <tr className="bg-[var(--fill-1)] text-[10px] font-medium tracking-normal text-muted-foreground">
                    <th className="px-3 py-2.5 font-medium">时间</th>
                    <th className="px-3 py-2.5 font-medium">主预报</th>
                    <th className="px-3 py-2.5 font-medium">独立共识</th>
                    <th className="px-3 py-2.5 font-medium">ECMWF</th>
                    <th className="px-3 py-2.5 font-medium">GFS</th>
                    <th className="px-3 py-2.5 font-medium">ICON</th>
                    <th className="px-3 py-2.5 font-medium">模式温差</th>
                  </tr>
                </thead>
                <tbody>
                  {tableHours.map((hour: IHourlyPoint) => {
                    const key = Math.round(hour.epoch / 1000);
                    const consensusPoint = consensusMap.get(key);
                    const primaryValue = tempMode === 'feels' ? hour.apparentTemperature : hour.temperature;
                    const consensusValue =
                      tempMode === 'feels' ? consensusPoint?.feelsLike ?? null : consensusPoint?.temp ?? null;
                    const cell = (id: IModelSeries['id']) => {
                      const value = modelField(modelMaps.get(id)?.get(key), tempMode);
                      return value === null || value === undefined ? '—' : `${roundTemperature(value)}°`;
                    };
                    return (
                      <tr key={hour.epoch} className="border-t border-[var(--separator)]">
                        <td className="whitespace-nowrap px-3 py-2.5 font-medium text-foreground">
                          {hour.dayLabel} {hour.hourLabel}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-display text-base font-semibold text-accent-text">
                          {roundTemperature(primaryValue)}°
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 font-display text-base text-foreground">
                          {consensusValue === null ? '—' : `${roundTemperature(consensusValue)}°`}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-foreground">{cell('ecmwf')}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-foreground">{cell('gfs')}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-foreground">{cell('icon')}</td>
                        <td className="whitespace-nowrap px-3 py-2.5 text-muted-foreground">
                          {consensusPoint?.tempSpread === null || consensusPoint?.tempSpread === undefined
                            ? '—'
                            : `±${consensusPoint.tempSpread.toFixed(1)}°`}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : null}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-[var(--separator)] pt-3 text-[10px] leading-relaxed text-muted-foreground">
          <span>摘要只读本周期结构化快照，不改数字、不造预警；模式分歧不等同于官方预报结论。</span>
          <Link to="/forecast" className="inline-flex shrink-0 items-center gap-0.5 text-accent-text hover:text-foreground">
            分时与模型视图
            <ArrowUpRight className="size-3" />
          </Link>
        </div>
      </div>
    </section>
  );
}