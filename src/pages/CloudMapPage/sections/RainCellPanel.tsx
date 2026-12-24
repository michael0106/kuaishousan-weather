import { ArrowUp, CloudRain, LoaderCircle, RefreshCw, TriangleAlert } from 'lucide-react';
import { RAIN_COLORS, RAIN_COLORS_COLORBLIND } from '@/lib/chart-colors';
import { formatLocalDateTime } from '@/lib/cycle';
import { cn } from '@/lib/utils';
import type { IRainCell, IRainFrame } from '@/types/radar';

interface RainCellPanelProps {
  frame: IRainFrame | null;
  cells: IRainCell[];
  selectedCellId: string | null;
  colorBlind: boolean;
  analyzing: boolean;
  timelineStatus: 'loading' | 'ready' | 'error';
  timelineError: string | null;
  partialError: string | null;
  onSelectCell: (cellId: string | null) => void;
  onRetry: () => void;
}

function cellKindSuffix(frame: IRainFrame | null, cell: IRainCell): string {
  return frame?.kind === 'extrapolated' || cell.kind === 'extrapolated' ? '外推' : '';
}

export default function RainCellPanel({
  frame,
  cells,
  selectedCellId,
  colorBlind,
  analyzing,
  timelineStatus,
  timelineError,
  partialError,
  onSelectCell,
  onRetry,
}: RainCellPanelProps) {
  const palette = colorBlind ? RAIN_COLORS_COLORBLIND : RAIN_COLORS;
  const selectedCell = cells.find((cell) => cell.id === selectedCellId) ?? null;
  const isFuture = frame?.kind === 'extrapolated';

  return (
    <aside className="flex min-h-0 min-w-0 flex-col sky-card p-4 sm:p-5 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)]">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-display text-[10px] font-semibold tracking-normal text-accent-text">
            正在下雨的云团
          </p>
          <h2 className="mt-1 text-base font-semibold sm:text-lg">
            {frame ? `${formatLocalDateTime(frame.displayTime)} 雨团` : '雨团分析'}
          </h2>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {frame
              ? isFuture
                ? '外推估计：以最新实况雨团为基准按移动速度平移'
                : `雷达实况帧 ${formatLocalDateTime(frame.radarTime ?? frame.displayTime)}`
              : '只展示达到面积阈值的降水回波'}
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-border bg-[var(--fill-1)] px-2.5 py-1 font-display text-[11px] text-foreground">
          {cells.length} 个
        </span>
      </div>

      {partialError ? (
        <div className="mt-3 flex items-start gap-2 rounded-xl border border-warning/35 bg-warning/8 px-3 py-2 text-[11px] leading-relaxed text-foreground">
          <TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" />
          <span>最新实况帧分析失败：{partialError}。当前显示其余可用实况帧，未来外推暂不可用。</span>
        </div>
      ) : null}

      <div className="mt-4 min-h-0 flex-1 lg:overflow-y-auto lg:pr-1">
        {timelineStatus === 'error' ? (
          <div className="rounded-2xl border border-destructive/30 bg-destructive/8 px-4 py-5 text-center">
            <CloudRain className="mx-auto size-6 text-destructive" strokeWidth={1.7} />
            <p className="mt-2 text-sm font-semibold">雨团分析暂时不可用</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{timelineError ?? '雷达数据加载失败'}</p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-border bg-[var(--fill-1)] px-3 py-1.5 text-xs font-medium text-foreground hover:bg-secondary"
            >
              <RefreshCw className="size-3.5" />
              重新分析
            </button>
          </div>
        ) : analyzing && cells.length === 0 ? (
          <div className="rounded-2xl border border-border/70 bg-[var(--fill-1)] px-4 py-6 text-center">
            <LoaderCircle className="mx-auto size-6 motion-safe:animate-spin text-accent-text" />
            <p className="mt-2 text-sm font-medium">正在分析雷达回波…</p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
              当前先解析最新实况帧的成规模雨区，随后补齐过去 2 小时并生成未来 60 分钟外推。
            </p>
          </div>
        ) : frame?.status === 'error' ? (
          <div className="rounded-2xl border border-destructive/30 bg-destructive/8 px-4 py-5 text-center text-xs text-muted-foreground">
            <p className="font-medium text-foreground">这一帧雷达回波无法加载</p>
            <p className="mt-1">{frame.error ?? '请切换其他时间或重试'}</p>
          </div>
        ) : cells.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border bg-[var(--fill-1)] px-4 py-6 text-center">
            <CloudRain className="mx-auto size-6 text-muted-foreground" strokeWidth={1.6} />
            <p className="mt-2 text-sm font-medium">当前视野内没有成规模的降雨回波</p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted-foreground">
              {isFuture
                ? '外推帧只平移最新实况雨团；若实况没有成规模雨区，这里不会生成新雨团。'
                : '这里只显示正在下雨的云团，不用整张灰阶云图占位；可拖动时间轴回看过去 2 小时或切到未来外推。'}
            </p>
            {frame ? (
              <p className="mt-2 text-[10px] text-muted-foreground">
                当前帧：{formatLocalDateTime(frame.displayTime)} · {isFuture ? '外推估计' : '雷达实况'}
              </p>
            ) : null}
          </div>
        ) : (
          <div className="space-y-2.5">
            {cells.map((cell) => {
              const selected = cell.id === selectedCellId;
              const color = palette[cell.level] ?? palette[1];
              const future = cellKindSuffix(frame, cell);
              const motionText =
                cell.motion.speedKmh > 0
                  ? `向${cell.motion.directionLabel} ${Math.round(cell.motion.speedKmh)} km/h`
                  : '暂无明显移动 / 样本不足';
              return (
                <div
                  key={cell.id}
                  className={cn(
                    'rounded-2xl border bg-[var(--fill-1)] transition-colors',
                    selected ? 'border-[var(--accent)] bg-[color-mix(in_srgb,var(--accent-fill)_10%,var(--card))]' : 'border-border/70 hover:border-border',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onSelectCell(selected ? null : cell.id)}
                    aria-expanded={selected}
                    className="w-full px-3.5 py-3 text-left"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                        <span className="truncate text-sm font-semibold">{cell.name}</span>
                        <span className="shrink-0 rounded-full border border-border/80 bg-card/60 px-2 py-0.5 text-[10px] text-foreground">
                          {cell.grade}
                        </span>
                        {future ? (
                          <span className="shrink-0 rounded-full border border-chart-2/35 bg-chart-2/8 px-2 py-0.5 text-[10px] font-medium text-chart-2">
                            {future}
                          </span>
                        ) : null}
                      </span>
                      <span className="flex shrink-0 items-center gap-1.5 text-[10px] text-muted-foreground">
                        <ArrowUp
                          className="size-3.5"
                          strokeWidth={2}
                          style={{
                            transform: `rotate(${cell.motion.directionDeg}deg)`,
                            opacity: cell.motion.speedKmh > 0 ? 0.9 : 0.3,
                          }}
                        />
                        {motionText}
                      </span>
                    </div>

                    <div className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
                      <div>
                        <p className="text-[10px] text-muted-foreground">面积</p>
                        <p className="tabular-nums mt-0.5 font-display text-lg font-semibold leading-none">
                          {cell.areaKm2.toLocaleString('zh-CN')}
                          <span className="ml-0.5 text-[10px] font-medium text-muted-foreground">km²</span>
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground">最大雨强</p>
                        <p className="tabular-nums mt-0.5 font-display text-lg font-semibold leading-none text-chart-2">
                          {cell.maxRate.toFixed(1)}
                          <span className="ml-0.5 text-[10px] font-medium text-muted-foreground">mm/h</span>
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground">平均雨强</p>
                        <p className="tabular-nums mt-0.5 font-display text-lg font-semibold leading-none">
                          {cell.avgRate.toFixed(1)}
                          <span className="ml-0.5 text-[10px] font-medium text-muted-foreground">mm/h</span>
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-muted-foreground">最大跨度</p>
                        <p className="tabular-nums mt-0.5 font-display text-lg font-semibold leading-none">
                          {Math.round(cell.spanKm)}
                          <span className="ml-0.5 text-[10px] font-medium text-muted-foreground">km</span>
                        </p>
                      </div>
                    </div>
                  </button>

                  {selected ? (
                    <div className="border-t border-[var(--separator)] px-3.5 py-3 text-[11px] leading-relaxed text-muted-foreground">
                      <p>
                        {cell.motion.speedKmh > 0
                          ? `若移动速度与方向保持，未来 1 小时中心约移动 ${Math.round(cell.motion.speedKmh)} km；地图上已按设置显示 +30 / +60 分钟外推轮廓。`
                          : '相邻帧不足以估计移动向量，当前仅展示雨团位置与雨强，不做位移外推。'}
                      </p>
                      <p className="mt-1.5">
                        质心 {cell.centroid[0].toFixed(2)}°N, {cell.centroid[1].toFixed(2)}°E · 雨强为依据雷达回波颜色的估测 mm/h；云团覆盖面积不在此处估算，待卫星云顶数据接入后展示。
                      </p>
                    </div>
                  ) : null}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <p className="mt-3 border-t border-[var(--separator)] pt-3 text-[10px] leading-relaxed text-muted-foreground">
        {selectedCell
          ? '已选中雨团：地图上显示轮廓与未来外推范围，再次点击可取消选择。'
          : '点选地图上的雨团或上方列表，查看移动方向、面积与雨强估测。'}
      </p>
    </aside>
  );
}