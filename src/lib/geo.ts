const PI = Math.PI;
const SEMI_MAJOR = 6378245.0;
const EE = 0.00669342162296594;

function outOfChina(lat: number, lng: number): boolean {
  return lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271;
}

function transformLat(x: number, y: number): number {
  let ret = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x));
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
  ret += ((20.0 * Math.sin(y * PI) + 40.0 * Math.sin((y / 3.0) * PI)) * 2.0) / 3.0;
  ret += ((160.0 * Math.sin((y / 12.0) * PI) + 320 * Math.sin((y * PI) / 30.0)) * 2.0) / 3.0;
  return ret;
}

function transformLng(x: number, y: number): number {
  let ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x));
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0;
  ret += ((20.0 * Math.sin(x * PI) + 40.0 * Math.sin((x / 3.0) * PI)) * 2.0) / 3.0;
  ret += ((150.0 * Math.sin((x / 12.0) * PI) + 300.0 * Math.sin((x / 30.0) * PI)) * 2.0) / 3.0;
  return ret;
}

/** Convert WGS84 coordinates (Open-Meteo / RainViewer) to GCJ-02 for Amap raster tiles. */
export function wgs84ToGcj02(lat: number, lng: number): [number, number] {
  if (outOfChina(lat, lng)) return [lat, lng];
  let dLat = transformLat(lng - 105.0, lat - 35.0);
  let dLng = transformLng(lng - 105.0, lat - 35.0);
  const radLat = (lat / 180.0) * PI;
  let magic = Math.sin(radLat);
  magic = 1 - EE * magic * magic;
  const sqrtMagic = Math.sqrt(magic);
  dLat = (dLat * 180.0) / (((SEMI_MAJOR * (1 - EE)) / (magic * sqrtMagic)) * PI);
  dLng = (dLng * 180.0) / ((SEMI_MAJOR / sqrtMagic) * Math.cos(radLat) * PI);
  return [lat + dLat, lng + dLng];
}

export function gcjPolygonToGcj(polygon: [number, number][]): [number, number][] {
  return polygon.map(([lat, lng]) => wgs84ToGcj02(lat, lng));
}

const EARTH_RADIUS_KM = 6371.0088;

export function haversineKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const dLat = ((bLat - aLat) * PI) / 180;
  const dLng = ((bLng - aLng) * PI) / 180;
  const lat1 = (aLat * PI) / 180;
  const lat2 = (bLat * PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function destinationPoint(lat: number, lng: number, northKm: number, eastKm: number): [number, number] {
  const nextLat = lat + northKm / 110.574;
  const cosLat = Math.max(0.1, Math.cos((lat * PI) / 180));
  const nextLng = lng + eastKm / (111.32 * cosLat);
  return [nextLat, nextLng];
}

export function bearingLabel(degrees: number): string {
  const labels = ['北', '东北', '东', '东南', '南', '西南', '西', '西北'];
  return labels[Math.round(((degrees % 360) + 360) % 360 / 45) % 8];
}
/** Approximate inverse of wgs84ToGcj02 (iterative); used only for manual map picks on GCJ-02 tiles. */
export function gcj02ToWgs84(lat: number, lng: number): [number, number] {
  if (outOfChina(lat, lng)) return [lat, lng];
  let wLat = lat;
  let wLng = lng;
  for (let i = 0; i < 6; i += 1) {
    const [gLat, gLng] = wgs84ToGcj02(wLat, wLng);
    wLat -= gLat - lat;
    wLng -= gLng - lng;
  }
  return [wLat, wLng];
}

/** Bearing from point A to B: 0° north, clockwise. */
export function bearingDegrees(fromLat: number, fromLng: number, toLat: number, toLng: number): number {
  const meanLat = ((fromLat + toLat) / 2) * (PI / 180);
  const north = toLat - fromLat;
  const east = (toLng - fromLng) * Math.cos(meanLat);
  return (((Math.atan2(east, north) * 180) / PI + 360) % 360);
}

export function pointInPolygon(point: [number, number], polygon: [number, number][]): boolean {
  const [lat, lng] = point;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const [latI, lngI] = polygon[i];
    const [latJ, lngJ] = polygon[j];
    const intersects = lngI > lng !== lngJ > lng && lat < ((latJ - latI) * (lng - lngI)) / (lngJ - lngI || 1e-12) + latI;
    if (intersects) inside = !inside;
  }
  return inside;
}

/** Local equirectangular projection (km) centred on an origin point. */
function toLocalKm(point: [number, number], origin: [number, number]): [number, number] {
  const cosLat = Math.max(0.05, Math.cos((origin[0] * PI) / 180));
  const x = (point[1] - origin[1]) * 111.32 * cosLat;
  const y = (point[0] - origin[0]) * 110.574;
  return [x, y];
}

function distanceOriginToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function segmentIntersects(
  a: [number, number],
  b: [number, number],
  c: [number, number],
  d: [number, number],
): boolean {
  const orient = (p: [number, number], q: [number, number], r: [number, number]) =>
    (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);
  return o1 * o2 < 0 && o3 * o4 < 0;
}

function segmentDistanceKm(
  a: [number, number],
  b: [number, number],
  c: [number, number],
  d: [number, number],
): number {
  return Math.min(
    distanceOriginToSegment(a[0], a[1], c[0], c[1], d[0], d[1]),
    distanceOriginToSegment(b[0], b[1], c[0], c[1], d[0], d[1]),
    distanceOriginToSegment(c[0], c[1], a[0], a[1], b[0], b[1]),
    distanceOriginToSegment(d[0], d[1], a[0], a[1], b[0], b[1]),
  );
}

/** Shortest great-circle-like distance (km) from a point to a polygon boundary; 0 when inside. */
export function distancePointToPolygonKm(point: [number, number], polygon: [number, number][]): number {
  if (polygon.length < 3) return Infinity;
  if (pointInPolygon(point, polygon)) return 0;
  let best = Infinity;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const a = toLocalKm(polygon[j], point);
    const b = toLocalKm(polygon[i], point);
    best = Math.min(best, distanceOriginToSegment(0, 0, a[0], a[1], b[0], b[1]));
  }
  return best;
}

export function polygonsOverlap(a: [number, number][], b: [number, number][]): boolean {
  if (a.length < 3 || b.length < 3) return false;
  if (a.some((point) => pointInPolygon(point, b)) || b.some((point) => pointInPolygon(point, a))) return true;
  for (let i = 0; i < a.length; i += 1) {
    const a1 = a[i];
    const a2 = a[(i + 1) % a.length];
    for (let j = 0; j < b.length; j += 1) {
      const b1 = b[j];
      const b2 = b[(j + 1) % b.length];
      if (segmentIntersects(a1, a2, b1, b2)) return true;
    }
  }
  return false;
}

/** Minimum distance (km) between two polygon boundaries/areas; 0 when they overlap or touch. */
export function distanceBetweenPolygonsKm(a: [number, number][], b: [number, number][]): number {
  if (a.length < 3 || b.length < 3) return Infinity;
  if (polygonsOverlap(a, b)) return 0;
  const origin = a[0];
  const aa = a.map((point) => toLocalKm(point, origin));
  const bb = b.map((point) => toLocalKm(point, origin));
  let best = Infinity;
  for (let i = 0; i < aa.length; i += 1) {
    const a1 = aa[i];
    const a2 = aa[(i + 1) % aa.length];
    for (let j = 0; j < bb.length; j += 1) {
      const b1 = bb[j];
      const b2 = bb[(j + 1) % bb.length];
      best = Math.min(best, segmentDistanceKm(a1, a2, b1, b2));
    }
  }
  return best;
}

export function interpolatePolygon(
  a: [number, number][],
  b: [number, number][],
  t: number,
): [number, number][] {
  if (a.length !== b.length) return t < 0.5 ? a : b;
  return a.map((point, index) => [
    point[0] + (b[index][0] - point[0]) * t,
    point[1] + (b[index][1] - point[1]) * t,
  ]);
}
