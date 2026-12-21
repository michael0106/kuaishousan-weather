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

export default function WeatherIcon({ code, isDay, className, strokeWidth = 1.6 }: WeatherIconProps) {
  const meta = getWeatherMeta(code, isDay);
  const Icon = ICON_MAP[meta.icon];
  return <Icon aria-hidden="true" strokeWidth={strokeWidth} className={cn('shrink-0', className)} />;
}