import { useWeather } from '@/context/weather-context';
import { cn } from '@/lib/utils';
import type { TemperatureMode } from '@/types/snapshot';

interface TemperatureModeToggleProps {
  className?: string;
  compact?: boolean;
}

const OPTIONS: Array<{ value: TemperatureMode; label: string; longLabel: string }> = [
  { value: 'average', label: '气温', longLabel: '平均气温' },
  { value: 'feels', label: '体感', longLabel: '体感温度' },
];

export default function TemperatureModeToggle({ className, compact = false }: TemperatureModeToggleProps) {
  const { tempMode, setTempMode } = useWeather();
  return (
    <div
      role="group"
      aria-label="温度口径"
      className={cn(
        'inline-flex shrink-0 items-center rounded-full border border-border/80 bg-background/45 p-0.5',
        className,
      )}
    >
      {OPTIONS.map((option) => {
        const active = tempMode === option.value;
        return (
          <button
            key={option.value}
            type="button"
            aria-pressed={active}
            onClick={() => setTempMode(option.value)}
            className={cn(
              'rounded-full font-medium transition-colors',
              compact ? 'px-2.5 py-1 text-[11px]' : 'px-3 py-1.5 text-xs',
              active
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:bg-secondary hover:text-foreground',
            )}
          >
            {compact ? option.label : option.longLabel}
          </button>
        );
      })}
    </div>
  );
}