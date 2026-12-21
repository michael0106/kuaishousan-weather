export const NSMC_WMS_URL = 'https://data.nsmc.org.cn/NSMCAPI/v1/nsmc/image/wms/compose';
const NSMC_TIME_URL = 'https://data.nsmc.org.cn/nsmcapi/v1/nsmc/image/animation/datatime/mongodb';
const NSMC_DATA_CODE = 'GEO_MULT_GBAL_L2_GGM_IRX_GLL_YYYYMMDD_HHmm_4000M.PNG';

export interface ICloudFrame {
  epoch: number;
  wmsTime: string;
  dateLabel: string;
  clockLabel: string;
  fullLabel: string;
}

interface INsmcTimeResponse {
  ds?: Array<{
    dataDate?: string;
    dataTime?: string;
    endTime?: string;
  }>;
}

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export async function fetchCloudFrames(hours = 12, signal?: AbortSignal): Promise<ICloudFrame[]> {
  const params = new URLSearchParams({
    dataCode: NSMC_DATA_CODE,
    hourRange: String(hours),
  });
  const response = await fetch(`${NSMC_TIME_URL}?${params.toString()}`, { signal });
  if (!response.ok) {
    throw new Error(`卫星云图时间列表请求失败（${response.status}）`);
  }
  const data = (await response.json()) as INsmcTimeResponse;
  const frames: ICloudFrame[] = [];
  const seen = new Set<string>();

  for (const item of data.ds ?? []) {
    const date = item.dataDate ?? '';
    const time = (item.dataTime ?? '').padStart(6, '0');
    if (!/^\d{8}$/.test(date) || !/^\d{6}$/.test(time)) continue;
    const wmsTime = `${date}${time.slice(0, 4)}`;
    if (seen.has(wmsTime)) continue;
    seen.add(wmsTime);
    const epoch = Date.UTC(
      Number(date.slice(0, 4)),
      Number(date.slice(4, 6)) - 1,
      Number(date.slice(6, 8)),
      Number(time.slice(0, 2)),
      Number(time.slice(2, 4)),
      Number(time.slice(4, 6)),
    );
    if (!Number.isFinite(epoch)) continue;
    const beijing = new Date(epoch + 8 * 3600 * 1000);
    const dateLabel = `${beijing.getUTCMonth() + 1}月${beijing.getUTCDate()}日`;
    const clockLabel = `${pad2(beijing.getUTCHours())}:${pad2(beijing.getUTCMinutes())}`;
    frames.push({
      epoch,
      wmsTime,
      dateLabel,
      clockLabel,
      fullLabel: `${dateLabel} ${clockLabel}`,
    });
  }

  frames.sort((a, b) => a.epoch - b.epoch);
  return frames;
}

export function buildNsmcTileUrl(wmsTime: string, bbox: string): string {
  const params = new URLSearchParams({
    layers: 'GEOS_IRX',
    datetime: wmsTime,
    request: 'GetMap',
    bbox,
    width: '256',
    height: '256',
    version: '1.1.0',
    format: 'png',
  });
  return `${NSMC_WMS_URL}?${params.toString()}`;
}

export function buildNsmcPreviewUrl(wmsTime: string): string {
  const params = new URLSearchParams({
    layers: 'GEOS_IRX',
    datetime: wmsTime,
    request: 'GetMap',
    bbox: '70,10,140,55',
    width: '900',
    height: '540',
    version: '1.1.0',
    format: 'png',
  });
  return `${NSMC_WMS_URL}?${params.toString()}`;
}

export function buildNsmcFrameUrl(wmsTime: string, bbox: string, width: number, height: number): string {
  const params = new URLSearchParams({
    layers: 'GEOS_IRX',
    datetime: wmsTime,
    request: 'GetMap',
    bbox,
    width: String(width),
    height: String(height),
    version: '1.1.0',
    format: 'png',
  });
  return `${NSMC_WMS_URL}?${params.toString()}`;
}