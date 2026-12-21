import { useMemo, useState } from 'react';
import { AlertTriangle, ChevronDown, ShieldAlert } from 'lucide-react';
import { useWeather } from '@/context/weather-context';
import { formatLocalDateTime } from '@/lib/cycle';
import { cn } from '@/lib/utils';
import type { IAlertItem } from '@/types/snapshot';

function severityRank(level: string): number {
  if (/红/.test(level)) return 4;
  if (/橙/.test(level)) return 3;
  if (/黄/.test(level)) return 2;
  if (/蓝/.test(level)) return 1;
  return 2;
}

function severityClass(rank: number): string {
  if (rank >= 4) return 'border-destructive/45 bg-destructive/12';
  if (rank === 3) return 'border-warning/45 bg-warning/10';
  if (rank === 2) return 'border-chart-2/35 bg-chart-2/8';
  return 'border-chart-3/35 bg-chart-3/8';
}

export default function ExtremeAlertBanner() {
  const { alerts } = useWeather();
  const [expanded, setExpanded] = useState<string | null>(null);
  const sorted = useMemo(
    () => [...alerts].sort((a, b) => severityRank(b.level) - severityRank(a.level)),
    [alerts],
  );

  if (sorted.length === 0) return null;
  const primary: IAlertItem = sorted[0];
  const rank = severityRank(primary.level);
  const isOpen = expanded === primary.id;

  return (
    <section
      role="alert"
      aria-label="官方气象预警"
      className={cn('overflow-hidden rounded-[22px] border px-4 py-3.5 sm:px-5', severityClass(rank))}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-full border border-foreground/10 bg-background/40 text-warning">
            <ShieldAlert className="size-4.5" strokeWidth={1.9} />
          </span>
          <div className="min-w-0">
            <p className="font-display text-[10px] font-semibold tracking-[0.22em] text-foreground/70">
              OFFICIAL WARNING · 官方预警
            </p>
            <h2 className="mt-1 text-sm font-semibold leading-snug sm:text-base">{primary.title}</h2>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
              {primary.level}
              {primary.sender ? ` · ${primary.sender}` : ''} · 来源：{primary.source}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setExpanded(isOpen ? null : primary.id)}
          aria-expanded={isOpen}
          className="flex shrink-0 items-center gap-1 rounded-full border border-foreground/12 bg-background/35 px-3 py-1.5 text-[11px] font-medium text-foreground/85 transition-colors hover:bg-background/55"
        >
          {isOpen ? '收起详情' : '查看防御指南'}
          <ChevronDown className={cn('size-3.5 transition-transform', isOpen && 'rotate-180')} />
        </button>
      </div>

      {isOpen ? (
        <div className="mt-3 space-y-2 border-t border-foreground/10 pt-3 text-xs leading-relaxed text-foreground/85">
          <p className="whitespace-pre-line">{primary.description || '暂无预警正文，请以发布机构原文为准。'}</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted-foreground">
            {primary.publishedAt ? <span>发布时间 {formatLocalDateTime(primary.publishedAt)}</span> : null}
            {primary.startsAt ? <span>生效 {formatLocalDateTime(primary.startsAt)}</span> : null}
            {primary.endsAt ? <span>结束 {formatLocalDateTime(primary.endsAt)}</span> : null}
          </div>
        </div>
      ) : null}

      {sorted.length > 1 ? (
        <div className="mt-3 flex flex-wrap gap-2 border-t border-foreground/10 pt-2.5">
          {sorted.slice(1).map((alert) => (
            <span
              key={alert.id}
              className="inline-flex items-center gap-1.5 rounded-full border border-foreground/10 bg-background/30 px-2.5 py-1 text-[11px] text-foreground/80"
            >
              <AlertTriangle className="size-3 text-warning" />
              {alert.title}
            </span>
          ))}
        </div>
      ) : null}
    </section>
  );
}