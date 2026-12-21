import { RotateCcw } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { DEFAULT_CLOUD_SETTINGS } from '@/lib/storage';
import { cn } from '@/lib/utils';
import type { ICloudMapSettings } from '@/types/radar';

interface CloudSettingsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  settings: ICloudMapSettings;
  onChange: (next: ICloudMapSettings) => void;
}

const LEVEL_OPTIONS = [
  { value: 1, label: '1 微量' },
  { value: 2, label: '2 小雨' },
  { value: 3, label: '3 中雨' },
  { value: 4, label: '4 大雨' },
  { value: 5, label: '5 暴雨' },
];

const SPEED_OPTIONS = [
  { value: 0.5, label: '0.5×' },
  { value: 1, label: '1×' },
  { value: 2, label: '2×' },
];

function ToggleRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-border/55 py-3 last:border-b-0">
      <div className="min-w-0">
        <p className="text-sm font-medium text-foreground/90">{label}</p>
        <p className="mt-0.5 text-[11px] leading-relaxed text-muted-foreground">{hint}</p>
      </div>
      <Switch checked={checked} onCheckedChange={onChange} aria-label={label} className="mt-0.5" />
    </div>
  );
}

export default function CloudSettingsDialog({ open, onOpenChange, settings, onChange }: CloudSettingsDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88dvh] overflow-y-auto rounded-[26px] border-border bg-card p-5 sm:max-w-[480px]">
        <DialogHeader>
          <DialogTitle className="text-lg">云图显示设置</DialogTitle>
          <DialogDescription className="text-xs leading-relaxed">
            所有开关都会立即作用于地图。设置保存在本机，切换地区或刷新页面后继续保留。
          </DialogDescription>
        </DialogHeader>

        <div className="mt-1">
          <ToggleRow
            label="雷达回波图层"
            hint="显示 RainViewer 雷达降水回波瓦片；关闭后仍可看雨团轮廓。"
            checked={settings.showRadar}
            onChange={(checked) => onChange({ ...settings, showRadar: checked })}
          />
          <ToggleRow
            label="雨团轮廓"
            hint="在地图上绘制达到阈值的降水云团边界与雨强颜色。"
            checked={settings.showCells}
            onChange={(checked) => onChange({ ...settings, showCells: checked })}
          />
          <ToggleRow
            label="未来 30 分钟外推范围"
            hint="选中某个雨团后，用虚线显示按当前移动速度平移 30 分钟的位置。"
            checked={settings.showFuture30}
            onChange={(checked) => onChange({ ...settings, showFuture30: checked })}
          />
          <ToggleRow
            label="未来 60 分钟外推范围"
            hint="同上，平移 60 分钟；移动向量样本不足时不会生成外推轮廓。"
            checked={settings.showFuture60}
            onChange={(checked) => onChange({ ...settings, showFuture60: checked })}
          />
          <ToggleRow
            label="雨团标签"
            hint="在地图轮廓上显示雨团名称、等级与最大雨强估测。"
            checked={settings.showLabels}
            onChange={(checked) => onChange({ ...settings, showLabels: checked })}
          />
          <ToggleRow
            label="当前城市标签"
            hint="在地图上标出当前所选城市的位置与名称。"
            checked={settings.showCity}
            onChange={(checked) => onChange({ ...settings, showCity: checked })}
          />
          <ToggleRow
            label="显示我的位置"
            hint="一键定位后显示我的位置圆点、定位精度圈与 5 / 15 / 30 km 参考圈；关闭不会删除本次内存定位。"
            checked={settings.showMyLocation}
            onChange={(checked) => onChange({ ...settings, showMyLocation: checked })}
          />
          <ToggleRow
            label="显示最近雨带轨迹"
            hint="显示最近雨带高亮、过去实况实线、未来 60 分钟虚线、方向箭头与播放追雨标记。"
            checked={settings.showNearestTrack}
            onChange={(checked) => onChange({ ...settings, showNearestTrack: checked })}
          />
          <ToggleRow
            label="显示不确定走廊"
            hint="沿外推路径显示随预报时效变宽的可能影响走廊（+15 分钟 ±10 km，至 +60 分钟 ±40 km）。"
            checked={settings.showUncertainty}
            onChange={(checked) => onChange({ ...settings, showUncertainty: checked })}
          />
          <ToggleRow
            label="色盲友好色板"
            hint="把雨强颜色替换为 Okabe–Ito 色盲友好色阶，轮廓、标签与列表同步变化。"
            checked={settings.colorBlind}
            onChange={(checked) => onChange({ ...settings, colorBlind: checked })}
          />
        </div>

        <div className="mt-4 space-y-4 border-t border-border/60 pt-4">
          <div>
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-foreground/90">雷达回波透明度</p>
              <span className="font-display text-sm text-muted-foreground">{Math.round(settings.opacity * 100)}%</span>
            </div>
            <Slider
              className="mt-3"
              min={20}
              max={90}
              step={5}
              value={[Math.round(settings.opacity * 100)]}
              onValueChange={(value) => onChange({ ...settings, opacity: (value[0] ?? 55) / 100 })}
              aria-label="雷达回波透明度"
            />
          </div>

          <div>
            <p className="text-sm font-medium text-foreground/90">只显示此等级及以上的雨团</p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">阈值同时作用于地图轮廓与右侧雨团列表。</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {LEVEL_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={settings.minLevel === option.value}
                  onClick={() => onChange({ ...settings, minLevel: option.value })}
                  className={cn(
                    'rounded-full border px-2.5 py-1.5 text-[11px] font-medium transition-colors',
                    settings.minLevel === option.value
                      ? 'border-primary/45 bg-primary/12 text-primary'
                      : 'border-border bg-background/35 text-muted-foreground hover:text-foreground',
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-sm font-medium text-foreground/90">时间轴播放速度</p>
            <div className="mt-2 flex gap-1.5" role="group" aria-label="时间轴播放速度">
              {SPEED_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={settings.speed === option.value}
                  onClick={() => onChange({ ...settings, speed: option.value })}
                  className={cn(
                    'rounded-full border px-3 py-1.5 text-[11px] font-medium transition-colors',
                    settings.speed === option.value
                      ? 'border-primary/45 bg-primary/12 text-primary'
                      : 'border-border bg-background/35 text-muted-foreground hover:text-foreground',
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 border-t border-border/60 pt-4">
          <button
            type="button"
            onClick={() => onChange({ ...DEFAULT_CLOUD_SETTINGS })}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/35 px-3 py-1.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
          >
            <RotateCcw className="size-3.5" />
            恢复默认
          </button>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground transition-opacity hover:opacity-90"
          >
            完成
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
}