import assert from 'node:assert/strict';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { rolldown } from 'rolldown';

const bundle = await rolldown({
  input: 'src/lib/radar.ts',
  platform: 'neutral',
  resolve: { alias: { '@': path.resolve('src') } },
  logLevel: 'silent',
});
await bundle.write({ file: '.tmp-test/radar.mjs', format: 'esm' });
const radar = await import(pathToFileURL(path.resolve('.tmp-test/radar.mjs')).href);

const USER = [39.9, 116.4];
const kmPerLat = 110.574;
const kmPerLng = 111.32 * Math.cos((USER[0] * Math.PI) / 180);

function distanceKm(a, b) {
  const R = 6371.0088, rad = Math.PI / 180;
  const dLat = (b[0] - a[0]) * rad, dLng = (b[1] - a[1]) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function rectBand(name, centerLat, centerLng, widthKm, heightKm, areaKm2) {
  const hw = widthKm / 2 / kmPerLng;
  const hh = heightKm / 2 / kmPerLat;
  const polygon = [
    [centerLat - hh, centerLng - hw],
    [centerLat - hh, centerLng + hw],
    [centerLat + hh, centerLng + hw],
    [centerLat + hh, centerLng - hw],
  ];
  const area = areaKm2 ?? Math.round(widthKm * heightKm);
  return {
    id: name, name, polygon, centroid: [centerLat, centerLng],
    bbox: [centerLat - hh, centerLng - hw, centerLat + hh, centerLng + hw],
    areaKm2: area, spanKm: Math.round(Math.hypot(widthKm, heightKm)),
    maxRate: 8, avgRate: 2, grade: '大雨', level: 4, cellCount: 1,
  };
}

function cellAt(lat, lng, widthKm, heightKm) {
  const band = rectBand('cell', lat, lng, widthKm, heightKm);
  return { ...band, id: `cell-${lat}-${lng}`, frameIndex: 0, kind: 'observed', motion: { dxKm: 0, dyKm: 0, speedKmh: 0, directionDeg: 0, directionLabel: '—' }, prevId: null };
}

// ── A21 最近雨带按边界 & 合并 ───────────────────────────────────────────────
// Band A: long strip reaching close to the user's east side (boundary ~4.7 km) with a distant centroid.
const bandA = rectBand('A', USER[0], USER[1] + 1.1, 180, 20, 3600);
// Band B: small cell with centroid closer to the user (~12 km), but boundary ~22 km away.
const bandB = rectBand('B', USER[0], USER[1] + 0.35, 20, 20, 400);
const nearest = radar.selectNearestBand({ latitude: USER[0], longitude: USER[1] }, [bandA, bandB]);
assert.equal(nearest.band.id, 'A', 'nearest should be selected by boundary distance, not centroid');
assert.ok(nearest.distanceKm < 6 && nearest.distanceKm > 3);
const insideBand = rectBand('inside', USER[0], USER[1], 80, 80, 6400);
const inside = radar.selectNearestBand({ latitude: USER[0], longitude: USER[1] }, [insideBand]);
assert.equal(inside.distanceKm, 0);
// Two cells ~10 km apart merge; one 60 km away stays separate.
const merged = radar.mergeRainBands([
  cellAt(USER[0], USER[1] + 0.1, 30, 30),
  cellAt(USER[0], USER[1] + 0.1 + 40 / kmPerLng, 30, 30),
  cellAt(USER[0], USER[1] + 1.2, 30, 30),
], 0);
assert.equal(merged.length, 2, 'cells ≤20 km apart should merge into one band');
assert.ok(merged[0].areaKm2 >= merged[1].areaKm2, 'bands sorted by area');
assert.equal(radar.LOCAL_ZOOM_TIERS.length * 4, 12, 'current frame max 12 tiles across 3 tiers');
console.log('A21 ok');

// ── A22 过去轨迹连续 ────────────────────────────────────────────────────────
function movingFrames(count, stepKm, lat, lng, sizeKm = 40, intervalMin = 10, startOffsetMin = 0, stepLatKm = 0) {
  const frames = [];
  const now = 1_790_000_000_000; // synthetic fixed epoch (ms)
  for (let i = 0; i < count; i += 1) {
    const t = now - (count - 1 - i) * intervalMin * 60000 - startOffsetMin * 60000;
    const lngNow = lng + ((i - (count - 1)) * stepKm) / kmPerLng;
    const latNow = lat + ((i - (count - 1)) * stepLatKm) / kmPerLat;
    const band = rectBand(`band-${i}`, latNow, lngNow, sizeKm, sizeKm);
    band.id = `band-${i}-0`;
    frames.push({ time: t, radarPath: `/f${i}`, bands: [band] });
  }
  return frames;
}
// 6 frames, 10 min apart, moving east at 40 km/h (6.67 km per frame)
const eastFrames = movingFrames(6, 40 / 6, USER[0], USER[1] + 0.3, 40);
const currentBand = eastFrames[eastFrames.length - 1].bands[0];
const matched = radar.matchTrack(eastFrames, currentBand);
assert.equal(matched.points.length, 6, '6-frame eastward track should match continuously');
assert.equal(matched.broken, false);
assert.equal(radar.trackGradeFor(matched.points).grade, 'stable');
const motion = radar.fitMotion(matched.points);
assert.ok(motion.speedKmh > 35 && motion.speedKmh < 45, `speed ~40, got ${motion.speedKmh}`);
assert.ok(motion.directionDeg > 80 && motion.directionDeg < 100, 'direction east');
// Jump >110 km/h is rejected and breaks the track instead of hard-connecting.
const jumpFrames = movingFrames(6, 40 / 6, USER[0], USER[1] + 0.3, 40);
const jumpBand = jumpFrames[2].bands[0];
jumpBand.centroid = [jumpBand.centroid[0] + 0.6, jumpBand.centroid[1]]; // ~66 km jump in 10 min = 400 km/h
jumpBand.polygon = jumpBand.polygon.map(([la, ln]) => [la + 0.6, ln]);
const jumped = radar.matchTrack(jumpFrames, jumpFrames[jumpFrames.length - 1].bands[0]);
assert.ok(jumped.points.length < 6 && jumped.broken, 'impossible jump must break the track');
// ≤1 frame => insufficient, no future trajectory.
assert.equal(radar.trackGradeFor([matched.points[matched.points.length - 1]]).grade, 'insufficient');
console.log('A22 ok');

// ── A23 未来 60 分钟连续模拟 ────────────────────────────────────────────────
const future = radar.simulateBand(currentBand, motion, 'stable');
assert.equal(future.length, 13, '13 five-minute states to +60 min');
for (let i = 1; i < future.length; i += 1) {
  const d = distanceKm(future[i - 1].centroid, future[i].centroid);
  assert.ok(d <= 9.2 + 1e-6, `step ${i} moved ${d.toFixed(3)} km`);
  assert.ok(future[i].minute - future[i - 1].minute === 5);
}
assert.ok(future[12].areaKm2 < currentBand.areaKm2);
const interp0 = radar.interpolateFutureAtMinute(future, 2.5);
assert.ok(interp0 && interp0.polygon.length === currentBand.polygon.length);
assert.deepEqual(radar.simulateBand(currentBand, motion, 'insufficient'), []);
assert.equal(radar.simulateBand(currentBand, motion, 'reference').length, 7, 'reference only +30 min');
console.log('A23 ok');

// ── A24 五种抵达结论与 ETA ──────────────────────────────────────────────────
function analyze(frames, user = USER) {
  return radar.computeLocalRainAnalysis({
    location: { latitude: user[0], longitude: user[1] },
    frameBands: frames,
    zoomTier: 7,
    cycleKey: 'c-test',
    generatedAt: 1_790_000_000_000,
  });
}
// impacting: band contains user.
const impFrames = movingFrames(5, 2, USER[0], USER[1], 80);
const imp = analyze(impFrames);
assert.equal(imp.arrival.level, 'impacting');
assert.ok(imp.arrival.durationMinutes !== null && /持续/.test(imp.arrival.headline));
// high: stable track, 40 km west moving east 60 km/h (10 km / frame), card 40 km wide => boundary 20 km initially, ETA ~? ≤45.
const highFrames = movingFrames(6, 10, USER[0], USER[1] - 0.47, 40); // latest center ~40 km west => east boundary 20 km west of user
const high = analyze(highFrames);
assert.equal(high.arrival.level, 'high', JSON.stringify(high.arrival));
assert.ok(high.arrival.etaMinute !== null && high.arrival.etaRange);
assert.ok(high.arrival.etaRange[0] <= high.arrival.etaMinute && high.arrival.etaMinute <= high.arrival.etaRange[1]);
assert.equal(high.arrival.confidence, 'high');
// medium: reference 3-frame track moving east, covers within 30 min but cannot be "high".
const medFrames = movingFrames(3, 5, USER[0], USER[1] - 0.35, 50); // boundary ~10 km west
const med = analyze(medFrames);
assert.equal(med.trackGrade, 'reference');
assert.equal(med.arrival.level, 'medium', JSON.stringify(med.arrival));
assert.equal(med.future.length, 7);
assert.ok(med.arrival.etaRange);
// low: stable band starts 20 km NE and keeps moving NE fast; nearest 10–30 km, corridor edge >10.
const neLat = 36 / kmPerLat / Math.SQRT2;
const neLng = 36 / kmPerLng / Math.SQRT2;
const lowFrames = movingFrames(6, 10 / Math.SQRT2, USER[0] + neLat, USER[1] + neLng, 20, 10, 0, 10 / Math.SQRT2);
const low = analyze(lowFrames);
assert.equal(low.arrival.level, 'low', JSON.stringify(low.arrival));
assert.ok(low.arrival.nearestDistanceKm >= 10 && low.arrival.nearestDistanceKm <= 30);
// unlikely: far away stable band (>30 km nearest).
const farFrames = movingFrames(6, 5, USER[0], USER[1] + 1.2, 40);
const far = analyze(farFrames);
assert.equal(far.arrival.level, 'unlikely', JSON.stringify(far.arrival));
// sample insufficient (1 frame) => no future and clear message.
const single = analyze([eastFrames[eastFrames.length - 1]]);
assert.equal(single.trackGrade, 'insufficient');
assert.equal(single.future.length, 0);
assert.equal(single.arrival.headline, '轨迹样本不足，暂不能判断移动趋势');
assert.equal(single.arrival.timeline.length, 5);
for (const result of [imp, high, med, low, far]) {
  assert.ok(result.arrival.basis.length > 10, 'basis sentence present');
  assert.ok(['high', 'medium', 'low'].includes(result.arrival.confidence));
}
console.log('A24 ok');
console.log('ALL LOCAL RAIN FIXTURES PASSED');
