import { Clock3, CloudSun, Radar, type LucideIcon } from 'lucide-react';

export interface INavItem {
  to: string;
  label: string;
  end?: boolean;
  icon: LucideIcon;
}

export const NAV_ITEMS: INavItem[] = [
  { to: '/', label: '天气', end: true, icon: CloudSun },
  { to: '/cloudmap', label: '降水云图', icon: Radar },
  { to: '/forecast', label: '分时预报', icon: Clock3 },
];