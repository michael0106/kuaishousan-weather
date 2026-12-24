import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Moon,
  Sun,
  type LucideIcon,
} from 'lucide-react';
import { getWeatherMeta, type WeatherIconKey } from '@/lib/weather';
import { cn } from '@/lib/utils';

interface WeatherIconProps {
  code: number;
  isDay: boolean;
  className?: string;
  strokeWidth?: number;
  colored?: boolean;
}

const ICON_MAP: Record<WeatherIconKey, LucideIcon> = {
  sun: Sun,
  moon: Moon,
  'partly-day': CloudSun,
  'partly-night': CloudMoon,
  cloud: Cloud,
  fog: CloudFog,
  drizzle: CloudDrizzle,
  rain: CloudRain,
  snow: CloudSnow,
  sleet: CloudSnow,
  storm: CloudLightning,
};

function glyphColor(key: WeatherIconKey, colored: boolean | undefined): string | undefined {
  if (!colored) return undefined;
  switch (key) {
    case 'sun':
      return 'text-[#e68600] dark:text-[#ff9f0a]';
    case 'partly-day':
      return 'text-[#d97706] dark:text-[#ffd60a]';
    case 'moon':
      return 'text-[#4f6bed] dark:text-[#7d9bff]';
    case 'partly-night':
      return 'text-[#5b6ee1] dark:text-[#64d2ff]';
    case 'rain':
    case 'drizzle':
      return 'text-[#0071ec] dark:text-[#64d2ff]';
    case 'storm':
      return 'text-[#a832b4] dark:text-[#ff9f0a]';
    case 'snow':
    case 'sleet':
      return 'text-[#0a84ff] dark:text-[#64d2ff]';
    default:
      return 'text-[#6e6e73] dark:text-[#98989d]';
  }
}

export default function WeatherIcon({
  code,
  isDay,
  className,
  strokeWidth = 1.75,
  colored = false,
}: WeatherIconProps) {
  const meta = getWeatherMeta(code, isDay);
  const Icon = ICON_MAP[meta.icon];
  return (
    <Icon
      aria-hidden="true"
      strokeWidth={strokeWidth}
      className={cn('shrink-0', className, glyphColor(meta.icon, colored))}
    />
  );
}
