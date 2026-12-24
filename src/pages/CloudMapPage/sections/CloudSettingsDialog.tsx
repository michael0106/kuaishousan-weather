import { Check, RotateCcw } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { RAIN_GRADES } from '@/lib/radar';
import { DEFAULT_CLOUD_SETTINGS } from '@/lib/storage';
import { cn } from '@/lib/utils';
import type { ICloudMapSettings } from '@/types/radar';

interface CloudSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: ICloudMapSettings;
  onChange: (next: ICloudMapSettings) => void;
  onReset?: () => void;
}

const SWITCH_GROUPS: Array<{
  title: string;
  items: Array<{ key: keyof ICloudMapSettings; label: string; hint?: string }>;
}> = [
  {
    title: '图层与标注',
    items: [
      { key: 'showRadar', label: '雷达回波图层', hint: 'RainViewer 拼接回波，约 15 分钟更新' },
      { key: 'showCells', label: '雨团范围圈', hint: '圈出达到面积与强度阈值的降雨回波' },
      { key: 'showLabels', label: '雨团标签', hint: '在地图标注雨团雨强等级' },
    ],
  },
  {
    title: '追雨与外推',
    items: [
      { key: 'showNearestTrack', label: '最近雨带轨迹', hint: '一键定位后显示连续历史与未来外推轨迹' },
      { key: 'showFuture30', label: '未来 30 分钟外推圈', hint: '显示 30 分钟外推位置轮廓' },
      { key: 'showFuture60', label: '未来 60 分钟外推圈', hint: '显示 60 分钟外推位置轮廓' },
      { key: 'showUncertainty', label: '不确定走廊', hint: '展示外推路径的不确定范围参考' },
    ],
  },
  {
    title: '城市与辅助',
    items: [
      { key: 'showCity', label: '城市标注', hint: '在地图上显示主要城市名称' },
      { key: 'showMyLocation', label: '我的位置标记', hint: '显示一键定位获取的位置点' },
      { key: 'colorBlind', label: '色盲友好色阶', hint: '使用 Okabe–Ito 高区分度配色', },
    ],
  },
];

const LEVEL_OPTIONS = [1, 2, 3, 4, 5].map((value) => ({
  value,
  label: RAIN_GRADES[value] ?? `等级 ${value}`,
  short: ['微量', '小雨', '中雨', '大雨', '暴雨'][value - 1],
}));

const SPEED_OPTIONS = [
  { value: 0.5, label: '0.5×' },
  { value: 1, label: '1×' },
  { value: 2, label: '2×' },
] as const;

export default function CloudSettingsDialog({
  open,
  onOpenChange,
  settings,
  onChange,
  onReset,
}: CloudSettingsDialogProps) {
  const patch = (partial: Partial<ICloudMapSettings>) => onChange({ ...settings, ...partial });
  const currentLevel = LEVEL_OPTIONS.find((option) => option.value === settings.minLevel);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] gap-0 overflow-hidden bg-[var(--bg-grouped)] p-0 sm:max-w-[480px]">
        <DialogHeader className="shrink-0 border-b border-[var(--separator)] bg-[var(--bg-grouped)] pb-4">
          <DialogTitle>云图显示</DialogTitle>
          <DialogDescription className="text-[13px]">
            图层、阈值与播放偏好即时生效，并保存在本机
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          {SWITCH_GROUPS.map((group) => (
            <section key={group.title} aria-label={group.title}>
              <p className="mb-2 px-3 text-[12px] font-medium text-muted-foreground">{group.title}</p>
              <div className="apple-list-group">
                {group.items.map((item) => {
                  const checked = Boolean(settings[item.key]);
                  return (
                    <div key={item.key} className="apple-list-row py-3">
                      <div className="min-w-0 pr-2">
                        <label
                          htmlFor={`cloud-setting-${item.key}`}
                          className="block cursor-pointer text-[15px] font-medium text-foreground"
                        >
                          {item.label}
                        </label>
                        {item.hint ? (
                          <p className="mt-0.5 text-[12px] leading-snug text-muted-foreground">{item.hint}</p>
                        ) : null}
                      </div>
                      <Switch
                        id={`cloud-setting-${item.key}`}
                        checked={checked}
                        onCheckedChange={(next) => patch({ [item.key]: next })}
                        aria-label={item.label}
                      />
                    </div>
                  );
                })}
              </div>
            </section>
          ))}

          <section aria-label="强度与透明度">
            <p className="mb-2 px-3 text-[12px] font-medium text-muted-foreground">回波筛选</p>
            <div className="apple-list-group divide-y divide-[var(--separator)]">
              <div className="px-4 py-4">
                <div className="flex items-center justify-between">
                  <p className="text-[15px] font-medium text-foreground">雷达图层不透明度</p>
                  <span className="text-[14px] font-semibold text-foreground tabular-nums">
                    {Math.round(settings.opacity * 100)}%
                  </span>
                </div>
                <Slider
                  value={[settings.opacity]}
                  min={0.15}
                  max={1}
                  step={0.05}
                  onValueChange={([next]) => patch({ opacity: next })}
                  aria-label="雷达图层不透明度"
                  className="mt-3"
                />
              </div>

              <div className="px-4 py-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[15px] font-medium text-foreground">最小显示雨强</p>
                  <span className="text-[12px] text-muted-foreground">{currentLevel?.label}</span>
                </div>
                <div
                  role="group"
                  aria-label="最小显示雨强"
                  className="mt-3 grid grid-cols-5 gap-0.5 rounded-[12px] bg-[var(--segment-track)] p-[2px]"
                >
                  {LEVEL_OPTIONS.map((option) => {
                    const active = settings.minLevel === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => patch({ minLevel: option.value })}
                        className={cn('apple-segment py-1.5 text-[12px]')}
                      >
                        {option.short}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-[11px] text-muted-foreground">低于所选等级的雨团与图例区间将被隐藏</p>
              </div>
            </div>
          </section>

          <section aria-label="回放设置">
            <p className="mb-2 px-3 text-[12px] font-medium text-muted-foreground">回放设置</p>
            <div className="apple-list-group">
              <div className="px-4 py-4">
                <p className="text-[15px] font-medium text-foreground">时间轴播放速度</p>
                <div
                  role="group"
                  aria-label="时间轴播放速度"
                  className="mt-3 grid grid-cols-3 gap-0.5 rounded-[12px] bg-[var(--segment-track)] p-[2px]"
                >
                  {SPEED_OPTIONS.map((option) => {
                    const active = settings.speed === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        aria-pressed={active}
                        onClick={() => patch({ speed: option.value })}
                        className="apple-segment py-1.5 text-[14px]"
                      >
                        {option.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>

          <div className="flex items-start gap-2.5 rounded-[14px] bg-[color-mix(in_srgb,var(--accent-fill)_9%,var(--bg-grouped))] px-3.5 py-3 text-[12px] leading-relaxed text-foreground">
            <Check className="mt-0.5 size-3.5 shrink-0 text-accent-text" strokeWidth={2.4} />
            <p>未来轨迹来自雷达外推估计，非官方实况；颜色越深代表回波强度越高。</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-[var(--separator)] bg-[var(--bg-grouped)] px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
          <Button
            variant="outline"
            onClick={() => (onReset ? onReset() : onChange({ ...DEFAULT_CLOUD_SETTINGS }))}
            className="gap-1.5"
          >
            <RotateCcw className="size-3.5" strokeWidth={2} />
            恢复默认
          </Button>
          <Button onClick={() => onOpenChange(false)} className="min-w-24">
            完成
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
