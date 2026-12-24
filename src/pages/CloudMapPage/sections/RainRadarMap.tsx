import { useCallback, useEffect, useMemo, useRef } from 'react';
import { Circle, CircleMarker, MapContainer, Polygon, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet';
import type { LatLngBoundsExpression, LeafletMouseEvent, Map as LeafletMap } from 'leaflet';
import { CHART_COLORS, RAIN_COLORS, RAIN_COLORS_COLORBLIND } from '@/lib/chart-colors';
import { destinationPoint, gcjPolygonToGcj, wgs84ToGcj02 } from '@/lib/geo';
import {
  interpolateFutureAtMinute,
  interpolateTrackAtMinute,
} from '@/lib/radar';
import { cn } from '@/lib/utils';
import type { IUserPosition } from '@/pages/CloudMapPage/useOneTapLocate';
import type {
  ICloudMapSettings,
  ILocalRainAnalysis,
  IRainCell,
  IRainFrame,
  IRainRadarMeta,
} from '@/types/radar';
import type { ILocation } from '@/types/weather';

const AMAP_TILE_URL =
  'https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}';

// Leaflet SVG/Canvas path options require concrete color strings; mirror theme tokens via chart-colors.ts.
const PAST_TRACK_COLOR = CHART_COLORS.primary;
const FUTURE_TRACK_COLOR = CHART_COLORS.chart2;
const PAST_TRACK_COLORBLIND = RAIN_COLORS_COLORBLIND[1];
const FUTURE_TRACK_COLORBLIND = RAIN_COLORS_COLORBLIND[5];
const CORRIDOR_COLOR = CHART_COLORS.chart3;

interface RainRadarMapProps {
  location: ILocation;
  meta: IRainRadarMeta | null;
  frame: IRainFrame | null;
  settings: ICloudMapSettings;
  selectedCellId: string | null;
  initialCenter: [number, number];
  initialZoom: number;
  user: IUserPosition | null;
  localMode: boolean;
  pickingOnMap: boolean;
  analysis: ILocalRainAnalysis | null;
  playbackMinute: number | null;
  reducedMotion?: boolean;
  focusTick: number;
  onSelectCell: (cellId: string | null) => void;
  onMapClick: (lat: number, lng: number) => void;
  onViewChange: (center: [number, number], zoom: number) => void;
  onMapReady: (map: LeafletMap | null) => void;
}

function MapController({
  onViewChange,
  onMapClick,
  onMapReady,
  pickingOnMap,
}: {
  onViewChange: (center: [number, number], zoom: number) => void;
  onMapClick: (lat: number, lng: number) => void;
  onMapReady: (map: LeafletMap | null) => void;
  pickingOnMap: boolean;
}) {
  const map = useMap();

  useEffect(() => {
    onMapReady(map);
    return () => onMapReady(null);
  }, [map, onMapReady]);

  useEffect(() => {
    const handleMoveEnd = () => {
      const center = map.getCenter();
      onViewChange([center.lat, center.lng], map.getZoom());
    };
    const handleClick = (event: LeafletMouseEvent) => onMapClick(event.latlng.lat, event.latlng.lng);
    map.on('moveend', handleMoveEnd);
    map.on('click', handleClick);
    return () => {
      map.off('moveend', handleMoveEnd);
      map.off('click', handleClick);
    };
  }, [map, onViewChange, onMapClick]);

  useEffect(() => {
    const container = map.getContainer();
    container.classList.toggle('leaflet-crosshair', pickingOnMap);
    return () => container.classList.remove('leaflet-crosshair');
  }, [map, pickingOnMap]);

  return null;
}

function LocationFollower({
  location,
  hasUser,
  reducedMotion,
}: {
  location: ILocation;
  hasUser: boolean;
  reducedMotion: boolean;
}) {
  const map = useMap();
  const previousId = useRef(location.id);
  useEffect(() => {
    if (previousId.current === location.id) return;
    previousId.current = location.id;
    if (hasUser) return;
    const center = wgs84ToGcj02(location.latitude, location.longitude);
    if (reducedMotion) map.setView(center, Math.max(map.getZoom(), 5), { animate: false });
    else map.flyTo(center, Math.max(map.getZoom(), 5), { duration: 0.8 });
  }, [location, map, hasUser, reducedMotion]);
  return null;
}

function AnalysisFocusController({
  analysis,
  user,
  focusTick,
  reducedMotion,
}: {
  analysis: ILocalRainAnalysis | null;
  user: IUserPosition | null;
  focusTick: number;
  reducedMotion: boolean;
}) {
  const map = useMap();
  const lastKeyRef = useRef('');
  useEffect(() => {
    if (!analysis?.band || !user) return;
    const key = `${analysis.cycleKey}:${analysis.latestTime}:${analysis.band.id}:${user.lat.toFixed(4)}:${user.lng.toFixed(4)}:${focusTick}`;
    if (lastKeyRef.current === key) return;
    lastKeyRef.current = key;
    const points: [number, number][] = [wgs84ToGcj02(user.lat, user.lng)];
    for (const point of analysis.band.polygon) points.push(wgs84ToGcj02(point[0], point[1]));
    for (const point of analysis.track) points.push(wgs84ToGcj02(point.centroid[0], point.centroid[1]));
    for (const state of analysis.future) points.push(wgs84ToGcj02(state.centroid[0], state.centroid[1]));
    const bounds = points as LatLngBoundsExpression;
    if (reducedMotion) map.fitBounds(bounds, { padding: [42, 42], maxZoom: 9, animate: false });
    else map.fitBounds(bounds, { padding: [42, 42], maxZoom: 9, animate: true, duration: 0.65 });
  }, [analysis, user, focusTick, map, reducedMotion]);
  return null;
}

function cellLabel(cell: IRainCell, frameKind: IRainFrame['kind']): string {
  const suffix = cell.kind === 'extrapolated' || frameKind === 'extrapolated' ? ' · 外推' : '';
  return `${cell.name} · ${cell.grade} · ${cell.maxRate.toFixed(0)} mm/h${suffix}`;
}

function makeArrow(prev: [number, number], end: [number, number]): [number, number][] | null {
  const meanLat = ((prev[0] + end[0]) / 2) * (Math.PI / 180);
  const northKm = (end[0] - prev[0]) * 110.574;
  const eastKm = (end[1] - prev[1]) * 111.32 * Math.max(0.1, Math.cos(meanLat));
  const length = Math.hypot(northKm, eastKm);
  if (length < 0.2) return null;
  const uNorth = northKm / length;
  const uEast = eastKm / length;
  const tip = destinationPoint(end[0], end[1], uNorth * 13, uEast * 13);
  const wingLeft = destinationPoint(end[0], end[1], -uEast * 6, uNorth * 6);
  const wingRight = destinationPoint(end[0], end[1], uEast * 6, -uNorth * 6);
  return [tip, wingLeft, wingRight].map((point) => wgs84ToGcj02(point[0], point[1])) as [number, number][];
}

function pastTrackLabels(track: ILocalRainAnalysis['track'], latestTime: number): Map<number, string> {
  const labels = new Map<number, string>();
  const targets = [-60, -40, -20, 0];
  for (const target of targets) {
    let bestIndex = -1;
    let bestDelta = Infinity;
    track.forEach((point, index) => {
      const minute = (point.time - latestTime) / 60000;
      const delta = Math.abs(minute - target);
      if (delta < bestDelta) {
        bestDelta = delta;
        bestIndex = index;
      }
    });
    if (bestIndex >= 0 && bestDelta <= 12) {
      const minute = Math.round((track[bestIndex].time - latestTime) / 60000);
      labels.set(bestIndex, minute === 0 ? '现在' : `−${Math.abs(minute)} 分钟`);
    }
  }
  return labels;
}

export default function RainRadarMap({
  location,
  meta,
  frame,
  settings,
  selectedCellId,
  initialCenter,
  initialZoom,
  user,
  localMode,
  pickingOnMap,
  analysis,
  playbackMinute,
  reducedMotion = false,
  focusTick,
  onSelectCell,
  onMapClick,
  onViewChange,
  onMapReady,
}: RainRadarMapProps) {
  const palette = settings.colorBlind ? RAIN_COLORS_COLORBLIND : RAIN_COLORS;
  const locationGcj = useMemo(
    () => wgs84ToGcj02(location.latitude, location.longitude),
    [location.latitude, location.longitude],
  );
  const userGcj = useMemo<[number, number] | null>(
    () => (user ? wgs84ToGcj02(user.lat, user.lng) : null),
    [user],
  );

  const visibleCells = useMemo(
    () =>
      (frame?.cells ?? []).filter(
        (cell) => settings.showCells && cell.level >= settings.minLevel,
      ),
    [frame, settings.minLevel, settings.showCells],
  );

  const selectedCell = visibleCells.find((cell) => cell.id === selectedCellId) ?? null;
  const handleMapClick = useCallback((lat: number, lng: number) => onMapClick(lat, lng), [onMapClick]);
  const showRadarTiles = Boolean(settings.showRadar && frame && frame.kind === 'observed' && frame.radarPath && meta);
  const radarKey = frame ? `radar-${frame.index}-${frame.radarPath ?? 'none'}-${meta?.host ?? ''}` : 'radar-none';

  const pastColor = settings.colorBlind ? PAST_TRACK_COLORBLIND : PAST_TRACK_COLOR;
  const futureColor = settings.colorBlind ? FUTURE_TRACK_COLORBLIND : FUTURE_TRACK_COLOR;
  const nearestColor = settings.colorBlind ? RAIN_COLORS_COLORBLIND[5] : CHART_COLORS.chart2;

  const band = analysis?.band ?? null;
  const bandGcj = useMemo(
    () => (band ? (gcjPolygonToGcj(band.polygon) as [number, number][]) : []),
    [band],
  );
  const pastPoints = useMemo(
    () => (analysis ? analysis.track.map((point) => wgs84ToGcj02(point.centroid[0], point.centroid[1])) : []),
    [analysis],
  );
  const pastLabels = useMemo(
    () => (analysis ? pastTrackLabels(analysis.track, analysis.latestTime) : new Map<number, string>()),
    [analysis],
  );
  const futurePoints = useMemo(
    () =>
      analysis && analysis.future.length > 0
        ? analysis.future.map((state) => wgs84ToGcj02(state.centroid[0], state.centroid[1]))
        : [],
    [analysis],
  );
  const corridorPolygon = useMemo(() => {
    const last = analysis?.corridor[analysis.corridor.length - 1];
    return last ? (gcjPolygonToGcj(last.polygon) as [number, number][]) : [];
  }, [analysis]);
  const arrow = useMemo(() => {
    if (!analysis || analysis.future.length < 2 || analysis.fit?.stationary) return null;
    const states = analysis.future;
    return makeArrow(states[states.length - 2].centroid, states[states.length - 1].centroid);
  }, [analysis]);

  const playbackState = useMemo(() => {
    if (!analysis || playbackMinute === null) return null;
    if (playbackMinute < 0) {
      const historic = interpolateTrackAtMinute(analysis.track, analysis.latestTime, playbackMinute);
      if (!historic) return null;
      return {
        centroid: wgs84ToGcj02(historic.centroid[0], historic.centroid[1]),
        polygon: gcjPolygonToGcj(historic.polygon) as [number, number][],
        future: false,
        minute: playbackMinute,
      };
    }
    const future = interpolateFutureAtMinute(analysis.future, playbackMinute);
    if (!future) return null;
    return {
      centroid: wgs84ToGcj02(future.centroid[0], future.centroid[1]),
      polygon: gcjPolygonToGcj(future.polygon) as [number, number][],
      future: true,
      minute: playbackMinute,
    };
  }, [analysis, playbackMinute]);

  const dimOtherCells = Boolean(localMode && analysis);

  return (
    <MapContainer
      center={initialCenter}
      zoom={initialZoom}
      minZoom={3}
      maxZoom={11}
      className={cn('h-full w-full', pickingOnMap && 'leaflet-crosshair')}
      zoomControl={false}
      attributionControl={false}
      preferCanvas={false}
    >
      <TileLayer url={AMAP_TILE_URL} subdomains={['1', '2', '3', '4']} className="amap-tiles-dark" />
      {showRadarTiles && frame?.radarPath && meta ? (
        <TileLayer
          key={radarKey}
          url={`${meta.host}${frame.radarPath}/256/{z}/{x}/{y}/2/1_1.png`}
          opacity={settings.opacity}
          className="radar-tile-overlay"
          minZoom={3}
          maxZoom={11}
          maxNativeZoom={7}
        />
      ) : null}

      <LocationFollower location={location} hasUser={Boolean(userGcj)} reducedMotion={reducedMotion} />
      <AnalysisFocusController analysis={analysis} user={user} focusTick={focusTick} reducedMotion={reducedMotion} />

      {!localMode && location ? (
        <>
          <CircleMarker
            center={locationGcj}
            radius={13}
            pathOptions={{ color: CHART_COLORS.primary, fillOpacity: 0, weight: 1, opacity: 0.32 }}
          />
          <CircleMarker
            center={locationGcj}
            radius={5}
            pathOptions={{
              color: CHART_COLORS.primary,
              fillColor: CHART_COLORS.primary,
              fillOpacity: 1,
              weight: 2,
            }}
          >
            {settings.showCity ? (
              <Tooltip permanent direction="top" offset={[0, -10]} className="city-tooltip">
                {location.name}
              </Tooltip>
            ) : null}
          </CircleMarker>
        </>
      ) : null}

      {userGcj && settings.showMyLocation ? (
        <>
          {user?.accuracyM !== null && user?.accuracyM !== undefined ? (
            <Circle
              center={userGcj}
              radius={Math.max(30, user.accuracyM)}
              interactive={false}
              pathOptions={{
                color: CHART_COLORS.primary,
                weight: 1,
                opacity: 0.36,
                fillColor: CHART_COLORS.primary,
                fillOpacity: 0.06,
                dashArray: '2 5',
              }}
            />
          ) : null}
          {[5, 15, 30].map((km) => (
            <Circle
              key={km}
              center={userGcj}
              radius={km * 1000}
              interactive={false}
              pathOptions={{
                color: CHART_COLORS.primary,
                weight: 1,
                opacity: km === 5 ? 0.28 : 0.19,
                fillOpacity: 0,
                dashArray: '2 7',
              }}
            >
              {km === 30 ? (
                <Tooltip permanent direction="bottom" className="rain-cell-tooltip rain-cell-tooltip--muted">
                  参考圈 5 / 15 / 30 km
                </Tooltip>
              ) : null}
            </Circle>
          ))}
          <CircleMarker
            center={userGcj}
            radius={14}
            interactive={false}
            className="my-location-pulse"
            pathOptions={{
              color: CHART_COLORS.primary,
              fillOpacity: 0,
              weight: 1.5,
              opacity: 0.55,
            }}
          />
          <CircleMarker
            center={userGcj}
            radius={6}
            pathOptions={{
              color: CHART_COLORS.foreground,
              fillColor: CHART_COLORS.primary,
              fillOpacity: 1,
              weight: 2.2,
            }}
          >
            <Tooltip permanent direction="top" offset={[0, -10]} className="city-tooltip my-location-tooltip">
              {user?.source === 'manual' ? '手动选定位置' : '我的位置'}
            </Tooltip>
          </CircleMarker>
        </>
      ) : null}

      {visibleCells.map((cell) => {
        const color = palette[cell.level] ?? palette[1];
        const isSelected = cell.id === selectedCellId;
        const polygon = gcjPolygonToGcj(cell.polygon);
        const isExtrapolated = frame?.kind === 'extrapolated' || cell.kind === 'extrapolated';
        const dimmed = dimOtherCells && !isSelected;
        return (
          <Polygon
            key={`${frame?.index ?? 0}-${cell.id}`}
            positions={polygon}
            bubblingMouseEvents={false}
            eventHandlers={{
              click: (event) => {
                event.originalEvent.stopPropagation();
                onSelectCell(cell.id);
              },
            }}
            pathOptions={{
              color,
              weight: isSelected ? 2.8 : 1.5,
              opacity: dimmed ? 0.3 : isSelected ? 1 : 0.88,
              fillColor: color,
              fillOpacity: dimmed ? 0.1 : isSelected ? 0.4 : 0.24,
              dashArray: isExtrapolated ? '6 5' : undefined,
            }}
          >
            {settings.showLabels && !dimmed ? (
              <Tooltip permanent direction="top" offset={[0, -4]} className="rain-cell-tooltip">
                {cellLabel(cell, frame?.kind ?? 'observed')}
              </Tooltip>
            ) : null}
          </Polygon>
        );
      })}

      {analysis && band && localMode ? (
        <>
          {settings.showUncertainty && corridorPolygon.length >= 3 ? (
            <Polygon
              positions={corridorPolygon}
              interactive={false}
              pathOptions={{
                color: CORRIDOR_COLOR,
                weight: 1.2,
                opacity: 0.5,
                fillColor: CORRIDOR_COLOR,
                fillOpacity: 0.09,
                dashArray: settings.colorBlind ? '1 5' : '4 8',
              }}
            />
          ) : null}

          {settings.showNearestTrack && pastPoints.length > 0 ? (
            <>
              <Polyline
                positions={pastPoints}
                interactive={false}
                pathOptions={{
                  color: pastColor,
                  weight: 3.2,
                  opacity: 0.95,
                  lineCap: 'round',
                  lineJoin: 'round',
                }}
              />
              {pastPoints.map((point, index) => {
                const label = pastLabels.get(index);
                return (
                  <CircleMarker
                    key={`track-${index}`}
                    center={point}
                    radius={label ? 4.2 : 3.2}
                    interactive={false}
                    pathOptions={{
                      color: CHART_COLORS.background,
                      fillColor: pastColor,
                      fillOpacity: 1,
                      weight: 1.5,
                    }}
                  >
                    {label ? (
                      <Tooltip permanent direction="bottom" offset={[0, 5]} className="rain-cell-tooltip rain-cell-tooltip--muted">
                        {label}
                      </Tooltip>
                    ) : null}
                  </CircleMarker>
                );
              })}
            </>
          ) : null}

          {settings.showNearestTrack && futurePoints.length > 1 ? (
            <>
              <Polyline
                positions={futurePoints}
                interactive={false}
                pathOptions={{
                  color: futureColor,
                  weight: 2.7,
                  opacity: 0.95,
                  dashArray: settings.colorBlind ? '2 6' : '8 7',
                  lineCap: 'round',
                  lineJoin: 'round',
                }}
              />
              {futurePoints.slice(1).map((point, index) => (
                <CircleMarker
                  key={`future-${index}`}
                  center={point}
                  radius={2.4}
                  interactive={false}
                  pathOptions={{
                    color: futureColor,
                    fillColor: futureColor,
                    fillOpacity: 0.95,
                    weight: 1,
                  }}
                />
              ))}
              {arrow ? (
                <Polygon
                  positions={arrow}
                  interactive={false}
                  pathOptions={{
                    color: futureColor,
                    fillColor: futureColor,
                    fillOpacity: 0.95,
                    weight: 1,
                  }}
                />
              ) : null}
            </>
          ) : null}

          {settings.showNearestTrack && arrow && analysis.fit ? (
            <CircleMarker
              center={futurePoints[futurePoints.length - 1]}
              radius={4.5}
              interactive={false}
              pathOptions={{ color: futureColor, fillColor: futureColor, fillOpacity: 1, weight: 1.5 }}
            >
              <Tooltip direction="top" offset={[0, -6]} className="rain-cell-tooltip">
                {analysis.fit.stationary ? '几乎静止' : `外推估计 · 非实况 · +${analysis.futureHorizonMinutes} 分钟`}
              </Tooltip>
            </CircleMarker>
          ) : null}

          <Polygon
            positions={bandGcj}
            interactive={false}
            pathOptions={{
              color: nearestColor,
              weight: 3.4,
              opacity: 1,
              fillColor: nearestColor,
              fillOpacity: 0.16,
              dashArray: settings.colorBlind ? '2 5' : undefined,
              className: 'nearest-band-pulse',
            }}
          >
            <Tooltip permanent direction="top" offset={[0, -8]} className="rain-cell-tooltip rain-cell-tooltip--nearest">
              {`最近雨带 · 距你 ${Math.round(analysis.nearestDistanceKm)} km${analysis.weakOnly ? ' · 零散弱回波' : ''}`}
            </Tooltip>
          </Polygon>

          {settings.showNearestTrack && playbackState ? (
            <>
              <Polygon
                positions={playbackState.polygon}
                interactive={false}
                pathOptions={{
                  color: playbackState.future ? futureColor : pastColor,
                  weight: 2,
                  opacity: 0.95,
                  fillColor: playbackState.future ? futureColor : pastColor,
                  fillOpacity: 0.25,
                  dashArray: playbackState.future ? '4 5' : undefined,
                }}
              />
              <CircleMarker
                center={playbackState.centroid}
                radius={7}
                interactive={false}
                className="trajectory-marker"
                pathOptions={{
                  color: CHART_COLORS.foreground,
                  fillColor: playbackState.future ? futureColor : pastColor,
                  fillOpacity: 1,
                  weight: 2.2,
                }}
              >
                <Tooltip permanent direction="top" offset={[0, -9]} className="rain-cell-tooltip">
                  {`${playbackState.future ? '外推轨迹' : '实况轨迹'} · ${playbackState.future ? '+' : '−'}${Math.round(Math.abs(playbackState.minute))} 分钟`}
                </Tooltip>
              </CircleMarker>
            </>
          ) : null}
        </>
      ) : null}

      {selectedCell && frame?.kind === 'observed' && !localMode ? (
        <>
          {settings.showFuture30 ? (
            <FutureGhost cell={selectedCell} minutes={30} color={palette[selectedCell.level] ?? palette[1]} />
          ) : null}
          {settings.showFuture60 ? (
            <FutureGhost cell={selectedCell} minutes={60} color={palette[selectedCell.level] ?? palette[1]} />
          ) : null}
        </>
      ) : null}

      <MapController
        onViewChange={onViewChange}
        onMapClick={handleMapClick}
        onMapReady={onMapReady}
        pickingOnMap={pickingOnMap}
      />
    </MapContainer>
  );
}

function FutureGhost({ cell, minutes, color }: { cell: IRainCell; minutes: number; color: string }) {
  const dxKm = cell.motion.dxKm * (minutes / 60);
  const dyKm = cell.motion.dyKm * (minutes / 60);
  const polygon = gcjPolygonToGcj(cell.polygon.map(([lat, lng]) => destinationPoint(lat, lng, dyKm, dxKm)));
  const centroid = destinationPoint(cell.centroid[0], cell.centroid[1], dyKm, dxKm);
  return (
    <>
      <Polygon
        positions={polygon}
        interactive={false}
        pathOptions={{
          color,
          weight: 1.2,
          opacity: 0.72,
          fillColor: color,
          fillOpacity: 0.05,
          dashArray: '3 6',
        }}
      >
        <Tooltip permanent direction="top" offset={[0, -2]} className={cn('rain-cell-tooltip', 'rain-cell-tooltip--muted')}>
          {`${cell.name} +${minutes} 分钟范围`}
        </Tooltip>
      </Polygon>
      <CircleMarker center={wgs84ToGcj02(centroid[0], centroid[1])} radius={2.5} pathOptions={{ color, fillOpacity: 0.9, weight: 1 }} />
    </>
  );
}
