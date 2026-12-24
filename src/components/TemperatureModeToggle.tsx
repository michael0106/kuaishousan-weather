import { useWeather } from '@/context/weather-context';
import { cn } from '@/lib/utils';
import type { TemperatureMode } from '@/types/snapshot';

interface TemperatureModeToggleProps {
  className?: string;
  compact?: boolean;
  onSky?: boolean;
}

const OPTIONS: Array<{ value: TemperatureMode; label: string; longLabel: string }> = [
  { value: 'average', label: '气温', longLabel: '气温' },
  { value: 'feels', label: '体感', longLabel: '体感' },
];

export default function TemperatureModeToggle({
  className,
  compact = false,
  onSky = false,
}: TemperatureModeToggleProps) {
  const { tempMode, setTempMode } = useWeather();
  return (
    <div
      role="group"
      aria-label="温度口径"
      className={cn(
        'apple-segmented shrink-0',
        onSky && 'apple-segmented--on-sky',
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
              'apple-segment',
              compact ? 'px-2.5 py-1 text-[12px]' : 'px-3.5 py-1.5 text-[13px]',
            )}
          >
            {compact ? option.label : option.longLabel}
          </button>
        );
      })}
    </div>
  );
}
