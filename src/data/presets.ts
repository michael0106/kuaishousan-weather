import type { ILocation } from '@/types/weather';

export const PRESET_LOCATIONS: ILocation[] = [
  { id: 'preset-beijing', name: '北京', admin1: '北京市', country: '中国', latitude: 39.9075, longitude: 116.39723 },
  { id: 'preset-shanghai', name: '上海', admin1: '上海市', country: '中国', latitude: 31.22222, longitude: 121.45806 },
  { id: 'preset-guangzhou', name: '广州', admin1: '广东省', country: '中国', latitude: 23.11667, longitude: 113.25 },
  { id: 'preset-shenzhen', name: '深圳', admin1: '广东省', country: '中国', latitude: 22.54554, longitude: 114.0683 },
  { id: 'preset-hangzhou', name: '杭州', admin1: '浙江省', country: '中国', latitude: 30.29365, longitude: 120.16142 },
  { id: 'preset-chengdu', name: '成都', admin1: '四川省', country: '中国', latitude: 30.66667, longitude: 104.06667 },
];

export const DEFAULT_LOCATION: ILocation = PRESET_LOCATIONS[0];