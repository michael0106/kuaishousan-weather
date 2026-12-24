import { useWeather } from '@/context/weather-context';
import { cn } from '@/lib/utils';
import type { ISourceStatus, SourceState } from '@/types/snapshot';

const STATE_LABEL: Record<SourceState, string> = {
  ok: '正常',
  fallback: '降级 / 回退',
  partial: '部分可用',
  error: '异常',
  unconfigured: '未配置',
};

function stateClass(state: SourceState): string {
  if (state === 'ok') return 'text-accent-text border-primary/25 bg-[color-mix(in_srgb,var(--accent-fill)_10%,var(--card))]';
  if (state === 'fallback') return 'text-chart-2 border-chart-2/25 bg-chart-2/8';
  if (state === 'partial') return 'text-warning border-warning/30 bg-warning/8';
  if (state === 'error') return 'text-destructive border-destructive/30 bg-destructive/8';
  return 'text-muted-foreground border-border bg-[var(--fill-1)]';
}

function dotClass(state: SourceState): string {
  if (state === 'ok') return 'bg-primary';
  if (state === 'fallback') return 'bg-chart-2';
  if (state === 'partial') return 'bg-warning';
  if (state === 'error') return 'bg-destructive';
  return 'bg-muted-foreground/55';
}

export default function DataSourceFooter({ sourceOverride }: { sourceOverride?: ISourceStatus[] }) {
  const { sources, primaryLabel } = useWeather();
  const list = sourceOverride ?? sources;

  return (
    <footer className="rounded-2xl border border-border/70 bg-card/45 px-4 py-3.5 text-[11px] leading-relaxed text-muted-foreground sm:px-5">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <span className="font-display text-[10px] font-semibold tracking-normal text-foreground/70">
          数据源状态
        </span>
        <span className="text-[11px] text-muted-foreground">当前主数据源：{primaryLabel}</span>
      </div>

      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {list.map((source) => (
          <span
            key={source.id}
            title={`${source.role}${source.note ? ` · ${source.note}` : ''}`}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-medium',
              stateClass(source.state),
            )}
          >
            <span className={cn('size-1.5 rounded-full', dotClass(source.state))} />
            {source.name}
            <span className="opacity-70">{STATE_LABEL[source.state]}</span>
          </span>
        ))}
      </div>

      <details className="mt-2.5 border-t border-[var(--separator)] pt-2.5">
        <summary className="cursor-pointer select-none font-medium text-foreground/75 hover:text-foreground">
          查看各源角色、降级方式与预警口径
        </summary>
        <ul className="mt-2 space-y-1.5">
          {list.map((source) => (
            <li key={source.id} className="flex flex-col gap-0.5 sm:flex-row sm:gap-2">
              <span className="w-28 shrink-0 font-medium text-foreground">{source.name}</span>
              <span>
                {source.role}
                {source.note ? ` —— ${source.note}` : ''}
              </span>
            </li>
          ))}
        </ul>
      </details>

      <p className="mt-2.5 border-t border-[var(--separator)] pt-2.5">
        统一快照每 15 分钟生成一次；同一周期内优先读取本地缓存，页面切到后台时暂停自动更新，回到页面或网络恢复后静默补齐（不弹窗提示，失败时保留当前数据并在页头显示待同步）。官方预警仅来自和风天气，未配置 Key 时只展示空态，不生成替代预警。地图底图为高德公开栅格瓦片（GCJ-02 对齐），降水雷达为 RainViewer 演示回退；本应用为独立功能复刻，不使用彩云天气专有数据与素材。
      </p>
    </footer>
  );
}