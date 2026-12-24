import type { ICloudMapSettings, IRainFrame } from '@/types/radar';
import type { IWeatherSnapshot, TemperatureMode } from '@/types/snapshot';
import type { ILocation } from '@/types/weather';

const NAMESPACE = 'caiyun-weather';
const LOCATION_KEY = 'selected-location';
const TEMP_MODE_KEY = 'temperature-mode';
const SNAPSHOT_PREFIX = 'snapshot:';
const RAIN_PREFIX = 'rain:';
const CLOUD_SETTINGS_KEY = 'cloud-settings';
const MAP_VIEW_PREFIX = 'map-view:';

function readJson<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(`${NAMESPACE}:${key}`);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(`${NAMESPACE}:${key}`, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function prunePrefix(prefix: string, maxEntries: number): void {
  try {
    const keys: Array<{ key: string; stamp: number }> = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(`${NAMESPACE}:${prefix}`)) continue;
      const raw = localStorage.getItem(key);
      let stamp = 0;
      try {
        const parsed = JSON.parse(raw ?? '{}') as { generatedAt?: number; cycleStart?: number; savedAt?: number };
        stamp = parsed.savedAt ?? parsed.generatedAt ?? parsed.cycleStart ?? 0;
      } catch {
        stamp = 0;
      }
      keys.push({ key, stamp });
    }
    if (keys.length <= maxEntries) return;
    keys.sort((a, b) => a.stamp - b.stamp);
    for (const item of keys.slice(0, keys.length - maxEntries)) {
      localStorage.removeItem(item.key);
    }
  } catch {
    // Storage may be unavailable; cache stays best-effort.
  }
}

export function readSavedLocation(): ILocation | null {
  const parsed = readJson<Partial<ILocation>>(LOCATION_KEY);
  if (!parsed) return null;
  if (
    typeof parsed.id !== 'string' ||
    typeof parsed.name !== 'string' ||
    typeof parsed.latitude !== 'number' ||
    typeof parsed.longitude !== 'number'
  ) {
    return null;
  }
  return {
    id: parsed.id,
    name: parsed.name,
    admin1: typeof parsed.admin1 === 'string' ? parsed.admin1 : undefined,
    country: typeof parsed.country === 'string' ? parsed.country : undefined,
    latitude: parsed.latitude,
    longitude: parsed.longitude,
  };
}

export function saveLocation(location: ILocation): void {
  writeJson(LOCATION_KEY, location);
}

export function readTemperatureMode(): TemperatureMode {
  const value = readJson<string>(TEMP_MODE_KEY);
  return value === 'feels' ? 'feels' : 'average';
}

export function saveTemperatureMode(mode: TemperatureMode): void {
  writeJson(TEMP_MODE_KEY, mode);
}

export function readSnapshot(locationId: string, cycleKey: string): IWeatherSnapshot | null {
  const snapshot = readJson<IWeatherSnapshot>(`${SNAPSHOT_PREFIX}${locationId}:${cycleKey}`);
  if (!snapshot || snapshot.version !== 1 || snapshot.cycleKey !== cycleKey || snapshot.location.id !== locationId) {
    return null;
  }
  return snapshot;
}

export function writeSnapshot(snapshot: IWeatherSnapshot): boolean {
  const ok = writeJson(`${SNAPSHOT_PREFIX}${snapshot.location.id}:${snapshot.cycleKey}`, snapshot);
  if (ok) prunePrefix(SNAPSHOT_PREFIX, 8);
  return ok;
}

export function readRainFrames(locationId: string, cycleKey: string): IRainFrame[] | null {
  const cached = readJson<{ savedAt: number; frames: IRainFrame[] }>(`${RAIN_PREFIX}${locationId}:${cycleKey}`);
  if (!cached || !Array.isArray(cached.frames) || cached.frames.length === 0) return null;
  return cached.frames;
}

export function writeRainFrames(locationId: string, cycleKey: string, frames: IRainFrame[]): void {
  const ok = writeJson(`${RAIN_PREFIX}${locationId}:${cycleKey}`, { savedAt: Date.now(), frames });
  if (ok) prunePrefix(RAIN_PREFIX, 6);
}

export const DEFAULT_CLOUD_SETTINGS: ICloudMapSettings = {
  showRadar: true,
  showCells: true,
  showFuture30: true,
  showFuture60: false,
  showLabels: true,
  showCity: true,
  showMyLocation: true,
  showNearestTrack: true,
  showUncertainty: true,
  minLevel: 1,
  opacity: 0.55,
  speed: 1,
  colorBlind: false,
};

export function readCloudSettings(): ICloudMapSettings {
  const parsed = readJson<Partial<ICloudMapSettings>>(CLOUD_SETTINGS_KEY);
  return { ...DEFAULT_CLOUD_SETTINGS, ...(parsed ?? {}) };
}

export function saveCloudSettings(settings: ICloudMapSettings): void {
  writeJson(CLOUD_SETTINGS_KEY, settings);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event('ksy-cloud-settings'));
  }
}

export interface IMapView {
  center: [number, number];
  zoom: number;
}

export function readMapView(locationId: string): IMapView | null {
  const parsed = readJson<Partial<IMapView>>(`${MAP_VIEW_PREFIX}${locationId}`);
  if (
    !parsed ||
    !Array.isArray(parsed.center) ||
    parsed.center.length !== 2 ||
    typeof parsed.center[0] !== 'number' ||
    typeof parsed.center[1] !== 'number' ||
    typeof parsed.zoom !== 'number'
  ) {
    return null;
  }
  return { center: [parsed.center[0], parsed.center[1]], zoom: parsed.zoom };
}

export function writeMapView(locationId: string, view: IMapView): void {
  writeJson(`${MAP_VIEW_PREFIX}${locationId}`, { ...view, savedAt: Date.now() });
}