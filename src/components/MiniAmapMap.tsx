import { useTheme } from 'next-themes';
import { useMemo } from 'react';
import { CircleMarker, MapContainer, TileLayer, Tooltip } from 'react-leaflet';
import { CHART_COLORS } from '@/lib/chart-colors';
import { wgs84ToGcj02 } from '@/lib/geo';
import type { ILocation } from '@/types/weather';

interface MiniAmapMapProps {
  location: ILocation;
  radarHost?: string;
  radarPath?: string;
  radarOpacity?: number;
}

const AMAP_TILE_URL =
  'https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}';

export default function MiniAmapMap({ location, radarHost, radarPath, radarOpacity = 0.72 }: MiniAmapMapProps) {
  useTheme();
  const center = useMemo(() => wgs84ToGcj02(location.latitude, location.longitude), [location.latitude, location.longitude]);
  return (
    <MapContainer
      center={center}
      zoom={4}
      minZoom={3}
      maxZoom={8}
      className="h-full w-full"
      zoomControl={false}
      attributionControl={false}
      dragging={false}
      scrollWheelZoom={false}
      doubleClickZoom={false}
      boxZoom={false}
      keyboard={false}
      touchZoom={false}
      zoomAnimation={false}
      fadeAnimation={false}
      markerZoomAnimation={false}
    >
      <TileLayer url={AMAP_TILE_URL} subdomains={['1', '2', '3', '4']} className="amap-tiles-dark" />
      {radarHost && radarPath ? (
        <TileLayer
          key={`${radarHost}${radarPath}`}
          url={`${radarHost}${radarPath}/256/{z}/{x}/{y}/2/1_1.png`}
          opacity={radarOpacity}
          className="radar-tile-overlay"
        />
      ) : null}
      <CircleMarker
        center={center}
        radius={4.5}
        pathOptions={{ color: CHART_COLORS.primary, fillColor: CHART_COLORS.primary, fillOpacity: 1, weight: 2 }}
      >
        <Tooltip permanent direction="top" offset={[0, -8]} className="city-tooltip">
          {location.name}
        </Tooltip>
      </CircleMarker>
    </MapContainer>
  );
}