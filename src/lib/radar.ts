import {
  bearingDegrees,
  bearingLabel,
  destinationPoint,
  distanceBetweenPolygonsKm,
  distancePointToPolygonKm,
  haversineKm,
  interpolatePolygon,
  polygonsOverlap,
} from '@/lib/geo';
import { fetchJsonWithDeadline, isAbortError } from '@/lib/http';
import type {
  ArrivalLevel,
  IArrivalForecast,
  IFrameBands,
  ILocalRainAnalysis,
  IMotionFit,
  IRainBand,
  IRainCell,
  IRainCellMotion,
  IRainFrame,
  IRainRadarFrameMeta,
  IRainRadarMeta,
  ISimulatedBand,
  ITrackPoint,
  IUncertaintyCorridor,
  RainConfidence,
  TrackGrade,
} from '@/types/radar';
import type { ILocation } from '@/types/weather';

export const RADAR_ZOOM = 5;
export const RADAR_PAST_SLOTS = 9;
export const RADAR_FUTURE_SLOTS = 4;
export const RADAR_SLOT_MINUTES = 15;
export const RADAR_COLOR_SCHEME = 2;
/** Physical sanity cap for storm motion; prevents centroid mis-matches from yielding impossible speeds. */
export const MAX_STORM_SPEED_KMH = 110;
export const LOCAL_ZOOM_TIERS = [7, 6, 5] as const;
export const LOCAL_BAND_MIN_AREA_KM2 = 80;
export const LOCAL_WEAK_MIN_AREA_KM2 = 30;
export const LOCAL_MERGE_GAP_KM = 20;
export const LOCAL_TRACK_MAX_GAP_KM = 30;
export const HEAD_BUFFER_KM = 3;
export const FUTURE_STEP_MINUTES = 5;
export const FUTURE_MAX_STEP_KM = (MAX_STORM_SPEED_KMH * FUTURE_STEP_MINUTES) / 60;

export const RAIN_GRADES = ['—', '微量降水', '小雨', '中雨', '大雨', '暴雨', '极端回波'];

export const RAIN_RATE_BY_LEVEL = [0, 0.4, 1.3, 4.8, 11, 26, 58];

export function radarTileUrl(host: string, path: string, z: number, x: number, y: number): string {
  return `${host}${path}/256/${z}/${x}/${y}/${RADAR_COLOR_SCHEME}/1_1.png`;
}

interface IRainViewerResponse {
  host?: string;
  generated?: number;
  radar?: {
    past?: IRainRadarFrameMeta[];
    nowcast?: IRainRadarFrameMeta[];
  };
}

async function fetchRainViewerMetaOnce(signal?: AbortSignal): Promise<IRainViewerResponse> {
  return fetchJsonWithDeadline<IRainViewerResponse>(
    'https://api.rainviewer.com/public/weather-maps.json',
    { signal, timeoutMs: 12000, cache: 'no-store', priority: 'low' },
  );
}

function abortableSleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason ?? new DOMException('Aborted', 'AbortError'));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason ?? new DOMException('Aborted', 'AbortError'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export async function fetchRainViewerMeta(signal?: AbortSignal): Promise<IRainRadarMeta> {
  // RainViewer 的元数据入口偶发握手超时；最多重试 3 次（可取消的短退避），外部取消时立即停止。
  let data: IRainViewerResponse | null = null;
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (signal?.aborted) throw signal.reason ?? new DOMException('Aborted', 'AbortError');
    try {
      data = await fetchRainViewerMetaOnce(signal);
      break;
    } catch (error) {
      lastError = error;
      if (signal?.aborted || isAbortError(error)) throw error;
      if (attempt < 2) await abortableSleep(700 * (attempt + 1), signal);
    }
  }
  if (!data) throw lastError instanceof Error ? lastError : new Error('RainViewer 元数据请求失败');
  const host = data.host || 'https://tilecache.rainviewer.com';
  const frames = (data.radar?.past ?? [])
    .filter((frame) => typeof frame.time === 'number' && typeof frame.path === 'string')
    .sort((a, b) => a.time - b.time);
  if (frames.length === 0) throw new Error('RainViewer 当前没有可用的雷达帧');
  const nowcast = (data.radar?.nowcast ?? [])
    .filter((frame) => typeof frame.time === 'number' && typeof frame.path === 'string')
    .sort((a, b) => a.time - b.time);
  return { host, generated: data.generated, frames, nowcast };
}

export function buildRainTimeline(meta: IRainRadarMeta): IRainFrame[] {
  const past = meta.frames;
  const latest = past[past.length - 1];
  const frames: IRainFrame[] = [];

  for (let i = 0; i < RADAR_PAST_SLOTS; i += 1) {
    const targetTime = latest.time * 1000 - (RADAR_PAST_SLOTS - 1 - i) * RADAR_SLOT_MINUTES * 60 * 1000;
    let nearest = past[0];
    let bestDistance = Infinity;
    for (const candidate of past) {
      const distance = Math.abs(candidate.time * 1000 - targetTime);
      if (distance < bestDistance) {
        bestDistance = distance;
        nearest = candidate;
      }
    }
    frames.push({
      index: frames.length,
      targetTime,
      displayTime: nearest.time * 1000,
      kind: 'observed',
      radarTime: nearest.time * 1000,
      radarPath: nearest.path,
      cells: [],
      status: 'loading',
    });
  }

  for (let i = 1; i <= RADAR_FUTURE_SLOTS; i += 1) {
    const targetTime = latest.time * 1000 + i * RADAR_SLOT_MINUTES * 60 * 1000;
    frames.push({
      index: frames.length,
      targetTime,
      displayTime: targetTime,
      kind: 'extrapolated',
      cells: [],
      status: 'loading',
    });
  }
  return frames;
}

function loadTileImageOnce(url: string, signal?: AbortSignal): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));
      return;
    }
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.decoding = 'async';
    const cleanup = () => {
      image.onload = null;
      image.onerror = null;
      window.clearTimeout(timer);
      signal?.removeEventListener('abort', onAbort);
    };
    const onAbort = () => {
      cleanup();
      image.src = '';
      reject(new DOMException('Aborted', 'AbortError'));
    };
    // 单个瓦片 18 秒未返回即视为本次失败，由外层重试；避免一张挂起瓦片拖垮整帧。
    const timer = setTimeout(() => {
      cleanup();
      image.src = '';
      reject(new Error('雷达瓦片加载超时'));
    }, 18000);
    image.onload = () => {
      cleanup();
      resolve(image);
    };
    image.onerror = () => {
      cleanup();
      reject(new Error('雷达瓦片加载失败'));
    };
    signal?.addEventListener('abort', onAbort, { once: true });
    image.src = url;
  });
}

async function loadTileImage(url: string, signal?: AbortSignal): Promise<HTMLImageElement> {
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    try {
      return await loadTileImageOnce(url, signal);
    } catch (error) {
      lastError = error;
      if (signal?.aborted || isAbortError(error)) throw error;
      if (attempt < 2) await abortableSleep(500 * (attempt + 1), signal);
    }
  }
  throw lastError instanceof Error ? lastError : new Error('雷达瓦片加载失败');
}

export function classifyRadarPixel(r: number, g: number, b: number, a: number): number {
  if (a < 90) return 0;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const sat = max === 0 ? 0 : (max - min) / max;
  if (max < 70 || sat < 0.25) return 0;
  if (r > 160 && g < 95 && b < 90) return 6;
  if (r > 170 && g >= 70 && g < 165 && b < 85 && r - g > 45) return 5;
  if (r > 180 && g >= 160 && b < 110) return 4;
  if (r > 150 && g > 100 && b < 110 && r - g < 80) return 4;
  if (g > r + 12 && g > b + 10) return 3;
  if (b > 130 && g > 140 && r < 170) return 2;
  if (b > r + 25 && b > 90) return 1;
  return 0;
}

function rateForLevel(level: number): number {
  return RAIN_RATE_BY_LEVEL[Math.max(0, Math.min(RAIN_RATE_BY_LEVEL.length - 1, level))];
}

export function levelFromRate(rate: number): number {
  if (rate >= 50) return 6;
  if (rate >= 16) return 5;
  if (rate >= 8) return 4;
  if (rate >= 2.5) return 3;
  if (rate >= 0.5) return 2;
  if (rate >= 0.1) return 1;
  return 0;
}

function cross(o: [number, number], a: [number, number], b: [number, number]): number {
  return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
}

function convexHull(points: [number, number][]): [number, number][] {
  if (points.length <= 2) return points;
  const unique = Array.from(new Set(points.map(([x, y]) => `${x},${y}`))).map((key) => key.split(',').map(Number) as [number, number]);
  unique.sort((a, b) => (a[0] === b[0] ? a[1] - b[1] : a[0] - b[0]));
  const lower: [number, number][] = [];
  for (const point of unique) {
    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], point) <= 0) lower.pop();
    lower.push(point);
  }
  const upper: [number, number][] = [];
  for (let i = unique.length - 1; i >= 0; i -= 1) {
    const point = unique[i];
    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], point) <= 0) upper.pop();
    upper.push(point);
  }
  lower.pop();
  upper.pop();
  return lower.concat(upper);
}

function tileToLatLng(tileX: number, tileY: number, zoom: number): [number, number] {
  const n = 2 ** zoom;
  const lng = (tileX / n) * 360 - 180;
  const lat = (180 / Math.PI) * Math.atan(Math.sinh(Math.PI * (1 - (2 * tileY) / n)));
  return [lat, lng];
}

function lngLatToTileFraction(lat: number, lng: number, zoom: number): [number, number] {
  const n = 2 ** zoom;
  const x = ((lng + 180) / 360) * n;
  const latRad = (lat * Math.PI) / 180;
  const y = ((1 - Math.asinh(Math.tan(latRad)) / Math.PI) / 2) * n;
  return [x, y];
}

export interface IRadarView {
  startX: number;
  startY: number;
  zoom: number;
}

export function getRadarViewport(location: { latitude: number; longitude: number }, zoom = RADAR_ZOOM): IRadarView {
  const [fx, fy] = lngLatToTileFraction(location.latitude, location.longitude, zoom);
  // The analysis canvas is 2x2 tiles; pick the tile origin whose region centre is closest to the city.
  return {
    startX: Math.round(fx - 1),
    startY: Math.round(fy - 1),
    zoom,
  };
}

const TILE_SIZE = 256;
const SAMPLE_STEP = 2;
const GRID = TILE_SIZE * 2 / SAMPLE_STEP;

function computeCellsFromCanvas(
  imageData: ImageData,
  view: IRadarView,
  centerLat: number,
  frameIndex: number,
  minAreaKm2 = 320,
  maxCells = 10,
): Omit<IRainCell, 'motion' | 'prevId' | 'kind' | 'frameIndex'>[] {
  const { data } = imageData;
  const levels = new Uint8Array(GRID * GRID);
  for (let gy = 0; gy < GRID; gy += 1) {
    for (let gx = 0; gx < GRID; gx += 1) {
      const px = gx * SAMPLE_STEP + 1;
      const py = gy * SAMPLE_STEP + 1;
      const index = (py * TILE_SIZE * 2 + px) * 4;
      const level = classifyRadarPixel(data[index], data[index + 1], data[index + 2], data[index + 3]);
      levels[gy * GRID + gx] = level;
    }
  }

  const totalPx = 2 ** view.zoom * TILE_SIZE;
  const degPerPixel = 360 / totalPx;
  const pixelAreaKm2 =
    degPerPixel * 111.32 * Math.max(0.2, Math.cos((centerLat * Math.PI) / 180)) * degPerPixel * 110.57;
  const sampledCellArea = pixelAreaKm2 * SAMPLE_STEP * SAMPLE_STEP;
  const visited = new Uint8Array(GRID * GRID);
  const queue = new Int32Array(GRID * GRID);
  const cells: Omit<IRainCell, 'motion' | 'prevId' | 'kind' | 'frameIndex'>[] = [];

  const toLatLng = (gx: number, gy: number): [number, number] => {
    const globalPx = view.startX * TILE_SIZE + (gx * SAMPLE_STEP + 1);
    const globalPy = view.startY * TILE_SIZE + (gy * SAMPLE_STEP + 1);
    return tileToLatLng(globalPx / TILE_SIZE, globalPy / TILE_SIZE, view.zoom);
  };

  for (let start = 0; start < levels.length; start += 1) {
    if (levels[start] === 0 || visited[start] === 1) continue;
    let head = 0;
    let tail = 0;
    queue[tail] = start;
    tail += 1;
    visited[start] = 1;
    let count = 0;
    let sumRate = 0;
    let maxLevel = 0;
    let sumGx = 0;
    let sumGy = 0;
    let minGx = GRID;
    let maxGx = 0;
    let minGy = GRID;
    let maxGy = 0;
    const hullPoints: [number, number][] = [];

    while (head < tail) {
      const current = queue[head];
      head += 1;
      const gx = current % GRID;
      const gy = Math.floor(current / GRID);
      const level = levels[current];
      count += 1;
      sumRate += rateForLevel(level);
      if (level > maxLevel) maxLevel = level;
      sumGx += gx;
      sumGy += gy;
      if (gx < minGx) minGx = gx;
      if (gx > maxGx) maxGx = gx;
      if (gy < minGy) minGy = gy;
      if (gy > maxGy) maxGy = gy;
      if (count % 3 === 1) hullPoints.push([gx, gy]);

      for (let dy = -1; dy <= 1; dy += 1) {
        for (let dx = -1; dx <= 1; dx += 1) {
          if (dx === 0 && dy === 0) continue;
          const nx = gx + dx;
          const ny = gy + dy;
          if (nx < 0 || nx >= GRID || ny < 0 || ny >= GRID) continue;
          const neighbor = ny * GRID + nx;
          if (visited[neighbor] === 1 || levels[neighbor] === 0) continue;
          visited[neighbor] = 1;
          queue[tail] = neighbor;
          tail += 1;
        }
      }
    }

    const areaKm2 = count * sampledCellArea;
    if (areaKm2 < minAreaKm2) continue;
    if (hullPoints.length < 3) continue;
    const hull = convexHull(hullPoints).map(([gx, gy]) => toLatLng(gx, gy));
    if (hull.length < 3) continue;

    const centroid = toLatLng(sumGx / count, sumGy / count);
    let spanKm = 0;
    for (let i = 0; i < hull.length; i += 1) {
      for (let j = i + 1; j < hull.length; j += 1) {
        spanKm = Math.max(spanKm, haversineKm(hull[i][0], hull[i][1], hull[j][0], hull[j][1]));
      }
    }
    const lats = hull.map((point) => point[0]);
    const lngs = hull.map((point) => point[1]);
    const maxRate = rateForLevel(maxLevel);
    const avgRate = Math.max(0.1, Math.round((sumRate / count) * 10) / 10);
    cells.push({
      id: `cell-${frameIndex}-${cells.length}`,
      name: '雨团',
      polygon: hull,
      centroid,
      bbox: [Math.min(...lats), Math.min(...lngs), Math.max(...lats), Math.max(...lngs)],
      areaKm2: Math.round(areaKm2),
      spanKm: Math.round(spanKm),
      maxRate,
      avgRate,
      grade: RAIN_GRADES[maxLevel] ?? '降雨',
      level: maxLevel,
    });
  }

  cells.sort((a, b) => b.areaKm2 - a.areaKm2);
  return cells.slice(0, maxCells).map((cell, index) => ({
    ...cell,
    id: `cell-${frameIndex}-${index}`,
    name: `雨团 ${String.fromCharCode(65 + index)}`,
  }));
}

export async function computeRainFrameCells(
  meta: IRainRadarMeta,
  frame: IRainFrame,
  location: ILocation,
  signal?: AbortSignal,
): Promise<IRainCell[]> {
  if (frame.kind !== 'observed' || !frame.radarPath) return [];
  const view = getRadarViewport(location, RADAR_ZOOM);
  const cells = await computeRadarCellsForView(meta, frame.radarPath, frame.index, view, signal, 320, 10);
  return cells.map((cell) => ({
    ...cell,
    frameIndex: frame.index,
    kind: 'observed' as const,
    motion: { dxKm: 0, dyKm: 0, speedKmh: 0, directionDeg: 0, directionLabel: '—' },
    prevId: null,
  }));
}

/** Load a 2×2 radar tile viewport and extract cells with a caller-defined area threshold. */
export async function computeRadarCellsForView(
  meta: IRainRadarMeta,
  radarPath: string,
  frameIndex: number,
  view: IRadarView,
  signal?: AbortSignal,
  minAreaKm2 = LOCAL_WEAK_MIN_AREA_KM2,
  maxCells = 12,
): Promise<Omit<IRainCell, 'motion' | 'prevId' | 'kind' | 'frameIndex'>[]> {
  const canvas = document.createElement('canvas');
  canvas.width = TILE_SIZE * 2;
  canvas.height = TILE_SIZE * 2;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('浏览器不支持雷达像素分析');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingEnabled = false;

  const jobs: Array<Promise<void>> = [];
  for (let ty = 0; ty < 2; ty += 1) {
    for (let tx = 0; tx < 2; tx += 1) {
      const tileX = view.startX + tx;
      const tileY = view.startY + ty;
      const url = radarTileUrl(meta.host, radarPath, view.zoom, tileX, tileY);
      jobs.push(
        loadTileImage(url, signal).then((image) => {
          ctx.drawImage(image, tx * TILE_SIZE, ty * TILE_SIZE, TILE_SIZE, TILE_SIZE);
        }),
      );
    }
  }
  const results = await Promise.allSettled(jobs);
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
  if (!results.some((result) => result.status === 'fulfilled')) {
    throw new Error('当前区域雷达瓦片加载失败');
  }

  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
  return computeCellsFromCanvas(imageData, view, viewCenterLat(view), frameIndex, minAreaKm2, maxCells);
}

function viewCenterLat(view: IRadarView): number {
  const [lat] = tileToLatLng(view.startX + 1, view.startY + 1, view.zoom);
  return lat;
}

/** Extract cells for one local viewport and merge adjacent cells into rain bands. */
export async function analyzeLocalFrameAtView(
  meta: IRainRadarMeta,
  radarPath: string,
  frameIndex: number,
  view: IRadarView,
  signal?: AbortSignal,
): Promise<IRainBand[]> {
  const cells = await computeRadarCellsForView(meta, radarPath, frameIndex, view, signal);
  const withFrame = cells.map((cell) => ({
    ...cell,
    frameIndex,
    kind: 'observed' as const,
    motion: NO_MOTION,
    prevId: null,
  }));
  return mergeRainBands(withFrame, frameIndex);
}

const NO_MOTION: IRainCellMotion = { dxKm: 0, dyKm: 0, speedKmh: 0, directionDeg: 0, directionLabel: '—' };

function motionBetween(previous: IRainCell | undefined, current: IRainCell, dtHours: number): IRainCellMotion {
  if (!previous || !(dtHours > 0)) return NO_MOTION;
  const meanLat = ((previous.centroid[0] + current.centroid[0]) / 2) * (Math.PI / 180);
  const dyKm = (current.centroid[0] - previous.centroid[0]) * 110.574;
  const dxKm = (current.centroid[1] - previous.centroid[1]) * 111.32 * Math.cos(meanLat);
  const distance = Math.hypot(dxKm, dyKm);
  // A storm centroid moving faster than ~110 km/h across adjacent radar frames is almost certainly a matching error.
  if (distance > MAX_STORM_SPEED_KMH * dtHours || distance < 0.2) return NO_MOTION;
  const directionDeg = (Math.atan2(dxKm, dyKm) * 180) / Math.PI;
  const normalized = (directionDeg + 360) % 360;
  return {
    dxKm: Math.round((dxKm / dtHours) * 10) / 10,
    dyKm: Math.round((dyKm / dtHours) * 10) / 10,
    speedKmh: Math.round((distance / dtHours) * 10) / 10,
    directionDeg: Math.round(normalized),
    directionLabel: bearingLabel(normalized),
  };
}

function majorityMotion(cells: IRainCell[]): IRainCellMotion {
  const moving = cells
    .map((cell) => cell.motion)
    .filter((motion) => motion.speedKmh > 0 && motion.speedKmh <= MAX_STORM_SPEED_KMH)
    .sort((a, b) => a.speedKmh - b.speedKmh);
  if (moving.length === 0) return NO_MOTION;
  // Use the median-speed motion vector so one noisy outlier cannot steer every unmatched cell.
  return moving[Math.floor(moving.length / 2)];
}

export function applyMotionAndExtrapolation(frames: IRainFrame[]): IRainFrame[] {
  const next = frames.map((frame) => ({
    ...frame,
    cells: frame.cells.map((cell) => ({ ...cell })),
  }));
  const observed = next.filter((frame) => frame.kind === 'observed' && frame.status === 'ready');

  for (let i = 1; i < observed.length; i += 1) {
    const current = observed[i];
    const previous = observed[i - 1];
    const dtHours = ((current.radarTime ?? 0) - (previous.radarTime ?? 0)) / 3600000;
    const maxMatchKm = MAX_STORM_SPEED_KMH * Math.max(0, dtHours);
    for (const cell of current.cells) {
      let match: IRainCell | undefined;
      let best = Infinity;
      for (const candidate of previous.cells) {
        const distance = haversineKm(cell.centroid[0], cell.centroid[1], candidate.centroid[0], candidate.centroid[1]);
        if (distance < best && distance <= maxMatchKm) {
          best = distance;
          match = candidate;
        }
      }
      cell.prevId = match?.id ?? null;
      cell.motion = motionBetween(match, cell, dtHours);
    }
  }

  const latestObserved = [...observed].reverse().find((frame) => frame.index === RADAR_PAST_SLOTS - 1);
  if (!latestObserved) return next;
  const latestCells = latestObserved.cells;
  const fallbackMotion = majorityMotion(latestCells);

  for (const frame of next) {
    if (frame.kind !== 'extrapolated') continue;
    const dtMinutes = Math.max(0, (frame.targetTime - latestObserved.targetTime) / 60000);
    const steps = dtMinutes / RADAR_SLOT_MINUTES;
    const decay = Math.pow(0.95, steps);
    const cells: IRainCell[] = [];
    for (const cell of latestCells) {
      const motion = cell.motion.speedKmh > 0 ? cell.motion : fallbackMotion;
      const dtHours = dtMinutes / 60;
      const dxKm = motion.dxKm * dtHours;
      const dyKm = motion.dyKm * dtHours;
      const polygon = cell.polygon.map(([lat, lng]) => destinationPoint(lat, lng, dyKm, dxKm));
      const [centroidLat, centroidLng] = destinationPoint(cell.centroid[0], cell.centroid[1], dyKm, dxKm);
      const lats = polygon.map((point) => point[0]);
      const lngs = polygon.map((point) => point[1]);
      const maxRate = Math.round(cell.maxRate * decay * 10) / 10;
      const avgRate = Math.round(cell.avgRate * decay * 10) / 10;
      const level = Math.min(cell.level, levelFromRate(maxRate));
      cells.push({
        ...cell,
        id: `${cell.id}-f${frame.index}`,
        frameIndex: frame.index,
        polygon,
        centroid: [centroidLat, centroidLng],
        bbox: [Math.min(...lats), Math.min(...lngs), Math.max(...lats), Math.max(...lngs)],
        maxRate,
        avgRate,
        level: Math.max(1, level),
        grade: RAIN_GRADES[Math.max(1, level)] ?? cell.grade,
        kind: 'extrapolated',
        prevId: cell.id,
        motion: { ...motion },
      });
    }
    frame.cells = cells;
    frame.status = 'ready';
  }
  return next;
}
// ── v1.2 一键定位追雨：雨带合并、轨迹匹配、连续外推与抵达判断 ──────────────────────

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function roundKm(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value);
}

function scalePolygonAround(
  polygon: [number, number][],
  center: [number, number],
  factor: number,
): [number, number][] {
  const cosLat = Math.max(0.05, Math.cos((center[0] * Math.PI) / 180));
  return polygon.map(([lat, lng]) => {
    const northKm = (lat - center[0]) * 110.574 * factor;
    const eastKm = (lng - center[1]) * 111.32 * cosLat * factor;
    return [
      center[0] + northKm / 110.574,
      center[1] + eastKm / (111.32 * cosLat),
    ];
  });
}

function bboxOf(polygon: [number, number][]): [number, number, number, number] {
  const lats = polygon.map((point) => point[0]);
  const lngs = polygon.map((point) => point[1]);
  return [Math.min(...lats), Math.min(...lngs), Math.max(...lats), Math.max(...lngs)];
}

function spanOf(polygon: [number, number][]): number {
  let span = 0;
  for (let i = 0; i < polygon.length; i += 1) {
    for (let j = i + 1; j < polygon.length; j += 1) {
      span = Math.max(span, haversineKm(polygon[i][0], polygon[i][1], polygon[j][0], polygon[j][1]));
    }
  }
  return span;
}

/** Merge cells whose polygons are ≤20 km apart into one rain band. */
export function mergeRainBands(cells: IRainCell[], frameIndex = 0): IRainBand[] {
  if (cells.length === 0) return [];
  const parent = cells.map((_, index) => index);
  const find = (index: number): number => {
    let cursor = index;
    while (parent[cursor] !== cursor) {
      parent[cursor] = parent[parent[cursor]];
      cursor = parent[cursor];
    }
    return cursor;
  };
  const union = (a: number, b: number) => {
    const rootA = find(a);
    const rootB = find(b);
    if (rootA !== rootB) parent[rootB] = rootA;
  };

  for (let i = 0; i < cells.length; i += 1) {
    for (let j = i + 1; j < cells.length; j += 1) {
      if (distanceBetweenPolygonsKm(cells[i].polygon, cells[j].polygon) <= LOCAL_MERGE_GAP_KM) {
        union(i, j);
      }
    }
  }

  const groups = new Map<number, IRainCell[]>();
  cells.forEach((cell, index) => {
    const root = find(index);
    const group = groups.get(root) ?? [];
    group.push(cell);
    groups.set(root, group);
  });

  const bands: IRainBand[] = [];
  for (const group of groups.values()) {
    const polygon = convexHull(group.flatMap((cell) => cell.polygon));
    if (polygon.length < 3) continue;
    const areaSum = group.reduce((sum, cell) => sum + cell.areaKm2, 0);
    if (areaSum <= 0) continue;
    const centroid: [number, number] = [
      group.reduce((sum, cell) => sum + cell.centroid[0] * cell.areaKm2, 0) / areaSum,
      group.reduce((sum, cell) => sum + cell.centroid[1] * cell.areaKm2, 0) / areaSum,
    ];
    const maxLevel = Math.max(...group.map((cell) => cell.level));
    const maxRate = Math.max(...group.map((cell) => cell.maxRate));
    const avgRate = group.reduce((sum, cell) => sum + cell.avgRate * cell.areaKm2, 0) / areaSum;
    bands.push({
      id: `band-${frameIndex}-${bands.length}`,
      name: '雨团',
      polygon,
      centroid,
      bbox: bboxOf(polygon),
      areaKm2: Math.round(areaSum),
      spanKm: Math.round(spanOf(polygon)),
      maxRate: round1(maxRate),
      avgRate: round1(Math.max(0.1, avgRate)),
      grade: RAIN_GRADES[maxLevel] ?? '降雨',
      level: maxLevel,
      cellCount: group.length,
    });
  }

  bands.sort((a, b) => b.areaKm2 - a.areaKm2);
  return bands.map((band, index) => ({
    ...band,
    id: `band-${frameIndex}-${index}`,
    name: `雨团 ${String.fromCharCode(65 + index)}`,
  }));
}

/** Pick the nearest eligible band by polygon-boundary distance (not centroid distance). */
export function selectNearestBand(
  location: { latitude: number; longitude: number },
  bands: IRainBand[],
): { band: IRainBand | null; distanceKm: number; bearingDeg: number; bearingLabel: string; weakOnly: boolean } {
  const standard = bands.filter((band) => band.areaKm2 >= LOCAL_BAND_MIN_AREA_KM2);
  const weak = bands.filter((band) => band.areaKm2 >= LOCAL_WEAK_MIN_AREA_KM2 && band.areaKm2 < LOCAL_BAND_MIN_AREA_KM2);
  const candidates = standard.length > 0 ? standard : weak;
  const weakOnly = standard.length === 0 && weak.length > 0;
  if (candidates.length === 0) {
    return { band: null, distanceKm: Infinity, bearingDeg: 0, bearingLabel: '—', weakOnly: false };
  }
  const userPoint: [number, number] = [location.latitude, location.longitude];
  let best = candidates[0];
  let bestDistance = distancePointToPolygonKm(userPoint, best.polygon);
  for (const candidate of candidates.slice(1)) {
    const distance = distancePointToPolygonKm(userPoint, candidate.polygon);
    if (distance < bestDistance - 0.001 || (Math.abs(distance - bestDistance) <= 0.001 && candidate.areaKm2 > best.areaKm2)) {
      best = candidate;
      bestDistance = distance;
    }
  }
  const bearingDeg = bearingDegrees(
    location.latitude,
    location.longitude,
    best.centroid[0],
    best.centroid[1],
  );
  return {
    band: best,
    distanceKm: bestDistance,
    bearingDeg,
    bearingLabel: bearingLabel(bearingDeg),
    weakOnly,
  };
}

export function trackGradeFor(points: ITrackPoint[]): { grade: TrackGrade; spanMinutes: number; broken: boolean } {
  if (points.length <= 1) return { grade: 'insufficient', spanMinutes: 0, broken: false };
  let broken = false;
  for (let i = 1; i < points.length; i += 1) {
    const dtHours = (points[i].time - points[i - 1].time) / 3600000;
    const dtMinutes = dtHours * 60;
    const distance = haversineKm(
      points[i - 1].centroid[0],
      points[i - 1].centroid[1],
      points[i].centroid[0],
      points[i].centroid[1],
    );
    if (dtMinutes <= 0 || dtMinutes > 20 || distance > MAX_STORM_SPEED_KMH * dtHours + 1e-6) {
      broken = true;
    }
  }
  const spanMinutes = (points[points.length - 1].time - points[0].time) / 60000;
  if (points.length >= 4 && spanMinutes >= 30) return { grade: 'stable', spanMinutes, broken };
  if (points.length >= 2) return { grade: 'reference', spanMinutes, broken };
  return { grade: 'insufficient', spanMinutes, broken };
}

/** Backtrack the current nearest band across observed radar frames without bridging gaps. */
export function matchTrack(
  frames: IFrameBands[],
  currentBand: IRainBand,
): { points: ITrackPoint[]; broken: boolean } {
  const sorted = [...frames].sort((a, b) => a.time - b.time);
  if (sorted.length === 0) return { points: [], broken: false };
  const latestIndex = sorted.length - 1;
  const latest = sorted[latestIndex];
  if (!latest.bands.some((band) => band.id === currentBand.id)) {
    return { points: [], broken: false };
  }
  const points: ITrackPoint[] = [
    {
      time: latest.time,
      frameIndex: latestIndex,
      centroid: currentBand.centroid,
      polygon: currentBand.polygon,
      bbox: currentBand.bbox,
      areaKm2: currentBand.areaKm2,
      maxRate: currentBand.maxRate,
      avgRate: currentBand.avgRate,
      level: currentBand.level,
      grade: currentBand.grade,
      score: 0,
    },
  ];
  let current = points[0];
  let broken = false;

  for (let index = latestIndex - 1; index >= 0; index -= 1) {
    const frame = sorted[index];
    const dtHours = (current.time - frame.time) / 3600000;
    const dtMinutes = dtHours * 60;
    if (dtHours <= 0) continue;
    if (dtMinutes > 20) {
      broken = true;
      break;
    }
    const maxDisplacement = MAX_STORM_SPEED_KMH * dtHours;
    let bestCandidate: IRainBand | null = null;
    let bestScore = Infinity;
    for (const candidate of frame.bands) {
      const distance = haversineKm(
        candidate.centroid[0],
        candidate.centroid[1],
        current.centroid[0],
        current.centroid[1],
      );
      if (distance > maxDisplacement + 1e-6) continue;
      const overlap = polygonsOverlap(candidate.polygon, current.polygon);
      const gap = overlap ? 0 : distanceBetweenPolygonsKm(candidate.polygon, current.polygon);
      if (!overlap && gap > LOCAL_TRACK_MAX_GAP_KM) continue;
      const areaRatio = Math.max(0.05, candidate.areaKm2) / Math.max(1, current.areaKm2);
      const score = distance / Math.max(1, maxDisplacement) + Math.abs(Math.log(areaRatio)) * 0.35;
      if (score < bestScore) {
        bestScore = score;
        bestCandidate = candidate;
      }
    }
    if (!bestCandidate) {
      broken = true;
      break;
    }
    const nextPoint: ITrackPoint = {
      time: frame.time,
      frameIndex: index,
      centroid: bestCandidate.centroid,
      polygon: bestCandidate.polygon,
      bbox: bestCandidate.bbox,
      areaKm2: bestCandidate.areaKm2,
      maxRate: bestCandidate.maxRate,
      avgRate: bestCandidate.avgRate,
      level: bestCandidate.level,
      grade: bestCandidate.grade,
      score: bestScore,
    };
    points.push(nextPoint);
    current = nextPoint;
  }

  points.reverse();
  return { points, broken };
}

/** Exponential-weighted least-squares motion fit (half-life 20 minutes, latest 60 minutes). */
export function fitMotion(track: ITrackPoint[]): IMotionFit | null {
  if (track.length === 0) return null;
  const sorted = [...track].sort((a, b) => a.time - b.time);
  const latest = sorted[sorted.length - 1];
  const reference = latest.centroid;
  const cosLat = Math.max(0.05, Math.cos((reference[0] * Math.PI) / 180));
  const samples = sorted
    .map((point) => {
      const ageMinutes = (latest.time - point.time) / 60000;
      return {
        tHours: (point.time - latest.time) / 3600000,
        east: (point.centroid[1] - reference[1]) * 111.32 * cosLat,
        north: (point.centroid[0] - reference[0]) * 110.574,
        weight: Math.pow(0.5, Math.max(0, ageMinutes) / 20),
        ageMinutes,
      };
    })
    .filter((sample) => sample.ageMinutes <= 60.5);

  const weightSum = samples.reduce((sum, sample) => sum + sample.weight, 0);
  const meanT = samples.reduce((sum, sample) => sum + sample.weight * sample.tHours, 0) / (weightSum || 1);
  const meanEast = samples.reduce((sum, sample) => sum + sample.weight * sample.east, 0) / (weightSum || 1);
  const meanNorth = samples.reduce((sum, sample) => sum + sample.weight * sample.north, 0) / (weightSum || 1);
  const varianceT = samples.reduce(
    (sum, sample) => sum + sample.weight * (sample.tHours - meanT) ** 2,
    0,
  );
  let vx = 0;
  let vy = 0;
  if (varianceT > 1e-9) {
    vx =
      samples.reduce((sum, sample) => sum + sample.weight * (sample.tHours - meanT) * (sample.east - meanEast), 0) /
      varianceT;
    vy =
      samples.reduce((sum, sample) => sum + sample.weight * (sample.tHours - meanT) * (sample.north - meanNorth), 0) /
      varianceT;
  }
  const interceptEast = meanEast - vx * meanT;
  const interceptNorth = meanNorth - vy * meanT;
  let rms = Math.sqrt(
    samples.reduce((sum, sample) => {
      const residualEast = sample.east - (interceptEast + vx * sample.tHours);
      const residualNorth = sample.north - (interceptNorth + vy * sample.tHours);
      return sum + sample.weight * (residualEast ** 2 + residualNorth ** 2);
    }, 0) / (weightSum || 1),
  );
  let speedKmh = Math.hypot(vx, vy);
  if (!Number.isFinite(speedKmh)) speedKmh = 0;
  if (speedKmh > MAX_STORM_SPEED_KMH) {
    const scale = MAX_STORM_SPEED_KMH / speedKmh;
    vx *= scale;
    vy *= scale;
    speedKmh = MAX_STORM_SPEED_KMH;
  }
  if (!Number.isFinite(rms)) rms = 0;
  const directionDeg = speedKmh > 0 ? (((Math.atan2(vx, vy) * 180) / Math.PI + 360) % 360) : 0;
  const effectivePoints = track.length;
  const spanMinutes = (latest.time - sorted[0].time) / 60000;
  const stationary = speedKmh < 3;
  return {
    vxKmh: round1(vx),
    vyKmh: round1(vy),
    speedKmh: round1(speedKmh),
    directionDeg: Math.round(directionDeg),
    directionLabel: bearingLabel(directionDeg),
    rmsKm: round1(rms),
    stable: effectivePoints >= 4 && rms <= 25 && !stationary,
    stationary,
    effectivePoints,
    spanMinutes: round1(spanMinutes),
    fitPoints: samples.length,
  };
}

/** Generate 13 five-minute states (or 7 for reference tracks) with continuous, capped motion. */
export function simulateBand(band: IRainBand, fit: IMotionFit | null, grade: TrackGrade): ISimulatedBand[] {
  if (!fit || grade === 'insufficient') return [];
  const horizon = grade === 'stable' ? 60 : 30;
  const stepCount = horizon / FUTURE_STEP_MINUTES;
  const states: ISimulatedBand[] = [
    {
      minute: 0,
      time: 0,
      centroid: band.centroid,
      polygon: band.polygon,
      bbox: band.bbox,
      areaKm2: band.areaKm2,
      maxRate: band.maxRate,
      avgRate: band.avgRate,
      level: band.level,
      grade: band.grade,
    },
  ];
  let centroid: [number, number] = band.centroid;
  let polygon: [number, number][] = band.polygon;
  let speed = fit.stationary ? 0 : Math.min(MAX_STORM_SPEED_KMH, fit.speedKmh);
  const directionRad = (fit.directionDeg * Math.PI) / 180;
  const areaDecay = 0.98;

  for (let step = 1; step <= stepCount; step += 1) {
    speed *= areaDecay;
    const stepKm = Math.min(FUTURE_MAX_STEP_KM - 1e-6, (speed * FUTURE_STEP_MINUTES) / 60);
    const eastKm = Math.sin(directionRad) * stepKm;
    const northKm = Math.cos(directionRad) * stepKm;
    centroid = destinationPoint(centroid[0], centroid[1], northKm, eastKm);
    const translated = polygon.map(([lat, lng]) => destinationPoint(lat, lng, northKm, eastKm));
    // Area decays 2% per 5 minutes; linear scale factor is sqrt(0.98), keeping topology intact.
    polygon = scalePolygonAround(translated, centroid, Math.sqrt(areaDecay));
    const factor = Math.pow(areaDecay, step);
    const areaKm2 = Math.max(0, band.areaKm2 * factor);
    const maxRate = band.maxRate * factor;
    const avgRate = band.avgRate * factor;
    const level = Math.min(band.level, levelFromRate(maxRate));
    states.push({
      minute: step * FUTURE_STEP_MINUTES,
      time: 0,
      centroid,
      polygon,
      bbox: bboxOf(polygon),
      areaKm2: Math.round(areaKm2),
      maxRate: round1(maxRate),
      avgRate: round1(avgRate),
      level: Math.max(1, level),
      grade: RAIN_GRADES[Math.max(1, level)] ?? band.grade,
    });
  }
  return states;
}

function corridorRadiusKm(minute: number): number {
  return Math.max(0, (minute / 15) * 10);
}

/** Build a tapered uncertainty corridor around the simulated centroid path. */
export function buildUncertaintyCorridor(states: ISimulatedBand[], fit: IMotionFit | null): IUncertaintyCorridor[] {
  if (!fit || fit.stationary || states.length < 2) return [];
  const path = states.filter((state) => state.minute >= FUTURE_STEP_MINUTES);
  if (path.length === 0) return [];
  const left: [number, number][] = [];
  const right: [number, number][] = [];
  const corridor: IUncertaintyCorridor[] = [];
  for (let i = 0; i < path.length; i += 1) {
    const state = path[i];
    const prev = states[Math.max(0, states.indexOf(state) - 1)];
    const next = states[Math.min(states.length - 1, states.indexOf(state) + 1)];
    const cosLat = Math.max(0.05, Math.cos((state.centroid[0] * Math.PI) / 180));
    const east = (next.centroid[1] - prev.centroid[1]) * 111.32 * cosLat;
    const north = (next.centroid[0] - prev.centroid[0]) * 110.574;
    const length = Math.hypot(east, north);
    const radiusKm = corridorRadiusKm(state.minute);
    if (length < 1e-6) {
      left.push(destinationPoint(state.centroid[0], state.centroid[1], 0, radiusKm));
      right.push(destinationPoint(state.centroid[0], state.centroid[1], 0, -radiusKm));
    } else {
      const unitEast = east / length;
      const unitNorth = north / length;
      left.push(destinationPoint(state.centroid[0], state.centroid[1], unitEast * radiusKm, -unitNorth * radiusKm));
      right.push(destinationPoint(state.centroid[0], state.centroid[1], -unitEast * radiusKm, unitNorth * radiusKm));
    }
    corridor.push({
      minute: state.minute,
      radiusKm,
      polygon: [...left, ...right.slice().reverse()],
    });
  }
  return corridor;
}

/** Interpolate the simulated band at any fractional minute within the future horizon. */
export function interpolateFutureAtMinute(
  states: ISimulatedBand[],
  minute: number,
): ISimulatedBand | null {
  if (states.length === 0) return null;
  if (minute <= states[0].minute) return { ...states[0], minute };
  const last = states[states.length - 1];
  if (minute >= last.minute) return { ...last, minute };
  for (let i = 0; i < states.length - 1; i += 1) {
    const a = states[i];
    const b = states[i + 1];
    if (minute >= a.minute && minute <= b.minute) {
      const t = (minute - a.minute) / (b.minute - a.minute || 1);
      return {
        minute,
        time: a.time + (b.time - a.time) * t,
        centroid: [
          a.centroid[0] + (b.centroid[0] - a.centroid[0]) * t,
          a.centroid[1] + (b.centroid[1] - a.centroid[1]) * t,
        ],
        polygon: interpolatePolygon(a.polygon, b.polygon, t),
        bbox: bboxOf(interpolatePolygon(a.polygon, b.polygon, t)),
        areaKm2: a.areaKm2 + (b.areaKm2 - a.areaKm2) * t,
        maxRate: a.maxRate + (b.maxRate - a.maxRate) * t,
        avgRate: a.avgRate + (b.avgRate - a.avgRate) * t,
        level: t < 0.5 ? a.level : b.level,
        grade: t < 0.5 ? a.grade : b.grade,
      };
    }
  }
  return { ...last, minute };
}

/** Interpolate a historical track marker by relative minute (≤0, 0 = latest observed). */
export function interpolateTrackAtMinute(
  track: ITrackPoint[],
  latestTime: number,
  minute: number,
): { centroid: [number, number]; polygon: [number, number][]; time: number } | null {
  if (track.length === 0) return null;
  const sorted = [...track].sort((a, b) => a.time - b.time);
  const latest = sorted[sorted.length - 1];
  const targetTime = latestTime + minute * 60000;
  let centroid: [number, number];
  if (targetTime <= sorted[0].time) {
    centroid = sorted[0].centroid;
  } else if (targetTime >= latest.time) {
    centroid = latest.centroid;
  } else {
    centroid = latest.centroid;
    for (let i = 0; i < sorted.length - 1; i += 1) {
      const a = sorted[i];
      const b = sorted[i + 1];
      if (targetTime >= a.time && targetTime <= b.time) {
        const t = (targetTime - a.time) / (b.time - a.time || 1);
        centroid = [
          a.centroid[0] + (b.centroid[0] - a.centroid[0]) * t,
          a.centroid[1] + (b.centroid[1] - a.centroid[1]) * t,
        ];
        break;
      }
    }
  }
  // Keep polygon topology identical while moving smoothly at 1-minute resolution.
  const meanLat = ((latest.centroid[0] + centroid[0]) / 2) * (Math.PI / 180);
  const northKm = (centroid[0] - latest.centroid[0]) * 110.574;
  const eastKm = (centroid[1] - latest.centroid[1]) * 111.32 * Math.max(0.05, Math.cos(meanLat));
  const polygon = latest.polygon.map(([lat, lng]) => destinationPoint(lat, lng, northKm, eastKm));
  return { centroid, polygon, time: Math.min(latest.time, Math.max(sorted[0].time, targetTime)) };
}

function etaRangeFor(minute: number): [number, number] {
  const pad = Math.max(5, Math.round(0.2 * minute));
  return [Math.max(0, minute - pad), Math.min(60, minute + pad)];
}

function confidenceLabel(confidence: RainConfidence): string {
  if (confidence === 'high') return '高';
  if (confidence === 'medium') return '中';
  return '低';
}

function confidenceFor(trackGrade: TrackGrade, fit: IMotionFit | null): RainConfidence {
  if (!fit) return 'low';
  if (trackGrade === 'stable' && fit.rmsKm <= 10) return 'high';
  if (trackGrade === 'stable' && fit.rmsKm <= 25) return 'medium';
  if (trackGrade === 'reference' && fit.rmsKm <= 25) return 'medium';
  return 'low';
}

function polygonAtFutureMinute(states: ISimulatedBand[], minute: number): [number, number][] | null {
  const state = interpolateFutureAtMinute(states, minute);
  return state?.polygon ?? null;
}

interface IForecastArrivalInput {
  user: [number, number];
  band: IRainBand;
  distanceKm: number;
  bearingLabel: string;
  track: ITrackPoint[];
  trackGrade: TrackGrade;
  trackSpanMinutes: number;
  fit: IMotionFit | null;
  future: ISimulatedBand[];
  corridor: IUncertaintyCorridor[];
}

function buildBasisText(input: IForecastArrivalInput, confidence: RainConfidence, arrivalSentence: string): string {
  const { distanceKm, bearingLabel, fit, track, trackSpanMinutes } = input;
  const where =
    distanceKm <= 0.01
      ? '你已在最近雨带内'
      : `最近雨带此刻在你${bearingLabel}约 ${roundKm(distanceKm)} km`;
  const motion = fit
    ? fit.stationary
      ? '雨带几乎静止'
      : `以 ${roundKm(fit.speedKmh)} km/h 向${fit.directionLabel}移动`
    : '移动趋势样本不足';
  const sample =
    track.length <= 1
      ? '轨迹样本 1 帧，置信度低'
      : `轨迹样本 ${track.length} 帧 / ${roundKm(trackSpanMinutes)} 分钟，置信度${confidenceLabel(confidence)}`;
  return `${where}，${motion}；${arrivalSentence}。${sample}。`;
}

/** Turn the continuous future trajectory into the five-level arrival verdict, ETA and basis. */
export function forecastArrival(input: IForecastArrivalInput): { arrival: IArrivalForecast; timeline: Array<{ minute: number; distanceKm: number | null }>; horizonMinutes: number } {
  const { user, band, distanceKm: currentDistance, trackGrade, fit, future, corridor } = input;
  const horizonMinutes = future.length > 0 ? future[future.length - 1].minute : 0;
  const distances: number[] = [];
  for (let minute = 0; minute <= horizonMinutes; minute += 1) {
    const polygon = polygonAtFutureMinute(future, minute) ?? band.polygon;
    distances.push(distancePointToPolygonKm(user, polygon));
  }
  if (distances.length === 0) distances.push(distancePointToPolygonKm(user, band.polygon));
  const currentImpact = distances[0] <= HEAD_BUFFER_KM;
  const confidence = confidenceFor(trackGrade, fit);
  const timeline = [0, 15, 30, 45, 60].map((minute) => ({
    minute,
    distanceKm: minute <= horizonMinutes ? round1(distances[minute] ?? distances[distances.length - 1]) : null,
  }));
  const nearestValue = Math.min(...distances);
  const nearestMinute = distances.findIndex((value) => value === nearestValue);
  const nearestDistanceKm = round1(nearestValue);

  const finish = (
    level: ArrivalLevel,
    headline: string,
    etaMinute: number | null,
    etaRange: [number, number] | null,
    durationMinutes: number | null,
    durationAtLeast: boolean,
    corridorEdgeDistanceKm: number | null,
    arrivalSentence: string,
  ) => ({
    arrival: {
      level,
      headline,
      etaMinute,
      etaRange,
      durationMinutes,
      durationAtLeast,
      nearestDistanceKm: round1(Math.min(currentDistance, nearestDistanceKm)),
      nearestMinute: nearestMinute < 0 ? 0 : nearestMinute,
      corridorEdgeDistanceKm,
      confidence,
      basis: buildBasisText(input, confidence, arrivalSentence),
      timeline,
      horizonMinutes,
    },
    timeline,
    horizonMinutes,
  });

  if (currentImpact) {
    let leaveMinute: number | null = null;
    for (let minute = 1; minute <= horizonMinutes; minute += 1) {
      if ((distances[minute] ?? 0) > HEAD_BUFFER_KM) {
        leaveMinute = minute;
        break;
      }
    }
    if (horizonMinutes === 0) {
      return finish(
        'impacting',
        '这片雨带正在你头顶，暂无法判断何时结束',
        0,
        null,
        null,
        true,
        null,
        '当前雨带正覆盖你的位置，轨迹样本不足，暂不能判断结束时间',
      );
    }
    if (leaveMinute === null) {
      const atLeast = horizonMinutes >= 60;
      const headline = atLeast
        ? '这片雨带正在你头顶，至少还将持续 60 分钟'
        : `这片雨带正在你头顶，预计至少还将持续 ${horizonMinutes} 分钟`;
      return finish(
        'impacting',
        headline,
        0,
        null,
        horizonMinutes,
        true,
        null,
        `当前雨带正覆盖你的位置，${atLeast ? '未来 60 分钟可能仍在影响' : `预测时段内（${horizonMinutes} 分钟）仍可能覆盖你`}`,
      );
    }
    return finish(
      'impacting',
      `这片雨带正在你头顶，预计还会持续约 ${leaveMinute} 分钟`,
      0,
      null,
      leaveMinute,
      false,
      null,
      `当前雨带正覆盖你的位置，按当前路径约 ${leaveMinute} 分钟后移出你头顶 3 km 范围`,
    );
  }

  const firstCover = distances.findIndex((distance) => distance <= HEAD_BUFFER_KM);
  if (firstCover > 0) {
    const eta = firstCover;
    const range = etaRangeFor(eta);
    const high = trackGrade === 'stable' && Boolean(fit && fit.rmsKm <= 10) && eta <= 45;
    const headline = high
      ? `很可能飘到你这里，预计约 ${range[0]}–${range[1]} 分钟后开始`
      : `有可能，预计约 ${range[0]}–${range[1]} 分钟后可能影响你，路径仍有不确定性`;
    return finish(
      high ? 'high' : 'medium',
      headline,
      eta,
      range,
      null,
      false,
      null,
      `按当前路径约 ${range[0]}–${range[1]} 分钟后可能进入你头顶 3 km 范围`,
    );
  }

  let corridorEdge: number | null = null;
  if (corridor.length > 0 && corridor[corridor.length - 1].polygon.length >= 3) {
    corridorEdge = distancePointToPolygonKm(user, corridor[corridor.length - 1].polygon);
  }
  const futureNearest = nearestDistanceKm;
  const finalDistance = distances[distances.length - 1];
  const approaching = futureNearest < currentDistance - 1 || finalDistance < currentDistance - 1;
  const nearlyStationary = Boolean(fit?.stationary);

  if (trackGrade === 'insufficient') {
    return finish(
      'unlikely',
      '轨迹样本不足，暂不能判断移动趋势',
      null,
      null,
      null,
      false,
      corridorEdge,
      `当前距你约 ${roundKm(currentDistance)} km，轨迹样本不足，暂不能判断移动趋势`,
    );
  }
  const horizonWord = horizonMinutes >= 60 ? '未来 60 分钟' : `未来 ${horizonMinutes} 分钟`;
  if (nearlyStationary) {
    return finish(
      'unlikely',
      `${horizonWord}大概率不会飘到你头顶，雨带几乎静止，目前最近约 ${roundKm(currentDistance)} km`,
      null,
      null,
      null,
      false,
      corridorEdge,
      `雨带速度低于 3 km/h，当前距你约 ${roundKm(currentDistance)} km，预测不会明显靠近`,
    );
  }
  if (corridorEdge !== null && corridorEdge <= 10) {
    return finish(
      'medium',
      `有可能，雨带可能从你附近经过（可能影响走廊边缘距你约 ${roundKm(corridorEdge)} km），路径仍有不确定性`,
      null,
      null,
      null,
      false,
      round1(corridorEdge),
      `预测雨带未直接覆盖你，但不确定走廊边缘距你约 ${roundKm(corridorEdge)} km`,
    );
  }
  if (futureNearest > 30) {
    return finish(
      'unlikely',
      `${horizonWord}大概率不会飘到你头顶，目前最近约 ${roundKm(currentDistance)} km`,
      null,
      null,
      null,
      false,
      corridorEdge === null ? null : round1(corridorEdge),
      `未来 ${horizonMinutes} 分钟最近预测距离约 ${roundKm(futureNearest)} km，超过 30 km`,
    );
  }
  if (futureNearest >= 10 || confidence === 'low') {
    const headline = `大概率不会到你头顶，预计从你附近经过，最近约 ${roundKm(futureNearest)} km`;
    return finish(
      'low',
      headline,
      null,
      null,
      null,
      false,
      corridorEdge === null ? null : round1(corridorEdge),
      approaching
        ? `雨带正在靠近，但预计最近仍距你约 ${roundKm(futureNearest)} km`
        : `未来 ${horizonMinutes} 分钟最近预测距离约 ${roundKm(futureNearest)} km`,
    );
  }
  return finish(
    'low',
    `大概率不会到你头顶，预计从你附近经过，最近约 ${roundKm(futureNearest)} km`,
    null,
    null,
    null,
    false,
    corridorEdge === null ? null : round1(corridorEdge),
    `未来 ${horizonMinutes} 分钟最近预测距离约 ${roundKm(futureNearest)} km，未进入你头顶 3 km 缓冲`,
  );
}

export interface ILocalRainAnalysisInput {
  location: { latitude: number; longitude: number };
  frameBands: IFrameBands[];
  zoomTier: 7 | 6 | 5;
  cycleKey: string;
  generatedAt?: number;
  tilesRequestedCurrent?: number;
  tilesRequestedHistory?: number;
  weakOnly?: boolean;
  nowcastUsed?: boolean;
}

/** Pure local analysis pipeline: nearest band → past track → motion fit → 60 min simulation → arrival. */
export function computeLocalRainAnalysis(input: ILocalRainAnalysisInput): ILocalRainAnalysis {
  // RainViewer 元数据的时间戳是秒；夹具与历史帧使用毫秒。统一到毫秒后再做匹配、拟合与展示。
  const sortedFrames = input.frameBands
    .map((frame) => ({ ...frame, time: frame.time < 1e12 ? frame.time * 1000 : frame.time }))
    .sort((a, b) => a.time - b.time);
  const latestFrame = sortedFrames[sortedFrames.length - 1];
  const latestBands = latestFrame?.bands ?? [];
  const generatedAt = input.generatedAt ?? Date.now();
  const nearest = selectNearestBand(input.location, latestBands);
  if (!nearest.band || !latestFrame) {
    return {
      cycleKey: input.cycleKey,
      generatedAt,
      latestTime: latestFrame?.time ?? 0,
      center: [input.location.latitude, input.location.longitude],
      zoomTier: input.zoomTier,
      tilesRequestedCurrent: input.tilesRequestedCurrent ?? 0,
      tilesRequestedHistory: input.tilesRequestedHistory ?? 0,
      band: null,
      weakOnly: false,
      nearestDistanceKm: Infinity,
      bearingDeg: 0,
      bearingLabel: '—',
      bands: latestBands,
      track: [],
      trackGrade: 'insufficient',
      trackSpanMinutes: 0,
      trackBroken: false,
      fit: null,
      future: [],
      futureHorizonMinutes: 0,
      corridor: [],
      arrival: null,
      nowcastUsed: false,
      sourceNote: '本地位移外推',
    };
  }
  const matched = matchTrack(sortedFrames, nearest.band);
  const gradeInfo = trackGradeFor(matched.points);
  const fit = fitMotion(matched.points);
  const future = simulateBand(nearest.band, fit, gradeInfo.grade);
  const corridor = buildUncertaintyCorridor(future, fit);
  const arrivalResult = forecastArrival({
    user: [input.location.latitude, input.location.longitude],
    band: nearest.band,
    distanceKm: nearest.distanceKm,
    bearingLabel: nearest.bearingLabel,
    track: matched.points,
    trackGrade: gradeInfo.grade,
    trackSpanMinutes: gradeInfo.spanMinutes,
    fit,
    future,
    corridor,
  });
  return {
    cycleKey: input.cycleKey,
    generatedAt,
    latestTime: latestFrame.time,
    center: [input.location.latitude, input.location.longitude],
    zoomTier: input.zoomTier,
    tilesRequestedCurrent: input.tilesRequestedCurrent ?? 0,
    tilesRequestedHistory: input.tilesRequestedHistory ?? 0,
    band: nearest.band,
    weakOnly: input.weakOnly ?? nearest.weakOnly,
    nearestDistanceKm: round1(nearest.distanceKm),
    bearingDeg: Math.round(nearest.bearingDeg),
    bearingLabel: nearest.bearingLabel,
    bands: latestBands,
    track: matched.points,
    trackGrade: gradeInfo.grade,
    trackSpanMinutes: round1(gradeInfo.spanMinutes),
    trackBroken: matched.broken || gradeInfo.broken,
    fit,
    future,
    futureHorizonMinutes: arrivalResult.horizonMinutes,
    corridor,
    arrival: arrivalResult.arrival,
    nowcastUsed: false,
    sourceNote: '本地位移外推（RainViewer nowcast 当前为空）',
  };
}
