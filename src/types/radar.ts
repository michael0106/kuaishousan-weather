export interface IRainRadarFrameMeta {
  time: number;
  path: string;
}

export interface IRainRadarMeta {
  host: string;
  generated?: number;
  frames: IRainRadarFrameMeta[];
  nowcast?: IRainRadarFrameMeta[];
}

export interface IRainCellMotion {
  dxKm: number;
  dyKm: number;
  speedKmh: number;
  directionDeg: number;
  directionLabel: string;
}

export interface IRainCell {
  id: string;
  name: string;
  frameIndex: number;
  polygon: [number, number][];
  centroid: [number, number];
  bbox: [number, number, number, number];
  areaKm2: number;
  spanKm: number;
  maxRate: number;
  avgRate: number;
  grade: string;
  level: number;
  motion: IRainCellMotion;
  prevId: string | null;
  kind: 'observed' | 'extrapolated';
}

export interface IRainFrame {
  index: number;
  targetTime: number;
  displayTime: number;
  kind: 'observed' | 'extrapolated';
  radarTime?: number;
  radarPath?: string;
  cells: IRainCell[];
  status: 'loading' | 'ready' | 'error';
  error?: string;
}

export interface ICloudMapSettings {
  showRadar: boolean;
  showCells: boolean;
  showFuture30: boolean;
  showFuture60: boolean;
  showLabels: boolean;
  showCity: boolean;
  showMyLocation: boolean;
  showNearestTrack: boolean;
  showUncertainty: boolean;
  minLevel: number;
  opacity: number;
  speed: number;
  colorBlind: boolean;
}

export type RainPolygon = [number, number][];

export interface IRainBand {
  id: string;
  name: string;
  polygon: RainPolygon;
  centroid: [number, number];
  bbox: [number, number, number, number];
  areaKm2: number;
  spanKm: number;
  maxRate: number;
  avgRate: number;
  grade: string;
  level: number;
  cellCount: number;
}

export interface IFrameBands {
  time: number;
  radarPath: string;
  bands: IRainBand[];
}

export interface ITrackPoint {
  time: number;
  frameIndex: number;
  centroid: [number, number];
  polygon: RainPolygon;
  bbox: [number, number, number, number];
  areaKm2: number;
  maxRate: number;
  avgRate: number;
  level: number;
  grade: string;
  score: number;
}

export type TrackGrade = 'stable' | 'reference' | 'insufficient';

export interface IMotionFit {
  vxKmh: number;
  vyKmh: number;
  speedKmh: number;
  directionDeg: number;
  directionLabel: string;
  rmsKm: number;
  stable: boolean;
  stationary: boolean;
  effectivePoints: number;
  spanMinutes: number;
  fitPoints: number;
}

export interface ISimulatedBand {
  minute: number;
  time: number;
  centroid: [number, number];
  polygon: RainPolygon;
  bbox: [number, number, number, number];
  areaKm2: number;
  maxRate: number;
  avgRate: number;
  level: number;
  grade: string;
}

export interface IUncertaintyCorridor {
  minute: number;
  radiusKm: number;
  polygon: RainPolygon;
}

export type ArrivalLevel = 'impacting' | 'high' | 'medium' | 'low' | 'unlikely';
export type RainConfidence = 'high' | 'medium' | 'low';

export interface IArrivalForecast {
  level: ArrivalLevel;
  headline: string;
  etaMinute: number | null;
  etaRange: [number, number] | null;
  durationMinutes: number | null;
  durationAtLeast: boolean;
  nearestDistanceKm: number;
  nearestMinute: number;
  corridorEdgeDistanceKm: number | null;
  confidence: RainConfidence;
  basis: string;
  timeline: Array<{ minute: number; distanceKm: number | null }>;
  horizonMinutes: number;
}

export interface ILocalRainAnalysis {
  cycleKey: string;
  generatedAt: number;
  latestTime: number;
  center: [number, number];
  zoomTier: 7 | 6 | 5;
  tilesRequestedCurrent: number;
  tilesRequestedHistory: number;
  band: IRainBand | null;
  weakOnly: boolean;
  nearestDistanceKm: number;
  bearingDeg: number;
  bearingLabel: string;
  bands: IRainBand[];
  track: ITrackPoint[];
  trackGrade: TrackGrade;
  trackSpanMinutes: number;
  trackBroken: boolean;
  fit: IMotionFit | null;
  future: ISimulatedBand[];
  futureHorizonMinutes: number;
  corridor: IUncertaintyCorridor[];
  arrival: IArrivalForecast | null;
  nowcastUsed: boolean;
  sourceNote: string;
}