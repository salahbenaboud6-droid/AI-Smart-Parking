export type ZoneId = 'A' | 'B' | 'C';

export type BayType = 'standard' | 'pmr' | 'ev';

export type SensorStatus = 'nominal' | 'drifting' | 'fault';

export type VehicleClass = 'none' | 'compact' | 'sedan' | 'suv';

export interface ParkingBay {
  id: string;
  zone: ZoneId;
  bayType: BayType;
  nodeId: string;
  gpioTrig: number;
  gpioEcho: number;
  distanceCm: number;
  echoDurationUs: number;
  occupied: boolean;
  sensorStatus: SensorStatus;
  vehicleClass: VehicleClass;
  confidence: number;
  occupiedSince: string | null;
  lastUpdated: string;
}

export interface Esp32Node {
  nodeId: string;
  zone: ZoneId;
  ipAddress: string;
  macAddress: string;
  wifiRssiDbm: number;
  samplingRateHz: number;
  firmwareVersion: string;
  uptimeSec: number;
  packetsSent: number;
  freeHeapKb: number;
  status: 'online' | 'degraded';
  lastHeartbeat: string;
  baysManaged: string[];
}

export type TelemetryEventType =
  | 'arrival'
  | 'departure'
  | 'calibration'
  | 'threshold_alert'
  | 'sensor_fault';

export interface TelemetryLog {
  id: string;
  timestamp: string;
  bayId: string;
  nodeId: string;
  eventType: TelemetryEventType;
  distanceCm: number;
  echoDurationUs: number;
  messageFr: string;
  messageEn: string;
}

export interface ParkingSettings {
  thresholdCm: number;
  hysteresisCm: number;
  autoSimulation: boolean;
  simulationIntervalMs: number;
}

export interface ParkingStateSnapshot {
  bays: ParkingBay[];
  nodes: Esp32Node[];
  logs: TelemetryLog[];
  settings: ParkingSettings;
  summary: {
    totalBays: number;
    occupiedBays: number;
    availableBays: number;
    occupancyPct: number;
    evAvailable: number;
    pmrAvailable: number;
    faultCount: number;
  };
  lastPayloadSample: {
    nodeId: string;
    timestamp: string;
    readings: Array<{ bayId: string; distanceCm: number; echoUs: number; occupied: boolean }>;
  };
}

export type ForecastScenario = 'weekday' | 'weekend' | 'rainy' | 'event';

export interface HourlyPrediction {
  hour: number;
  label: string;
  predictedOccupancyPct: number;
  lowerBoundPct: number;
  upperBoundPct: number;
  observedOccupancyPct: number | null;
  predictedFreeBays: number;
  congestionLevel: 'low' | 'moderate' | 'peak';
}

export interface PeakWindow {
  startHour: number;
  endHour: number;
  label: string;
  peakOccupancyPct: number;
  minFreeBays: number;
  risk: 'high' | 'critical';
}

export interface WeeklyHeatmapRow {
  dayIndex: number;
  dayFr: string;
  dayEn: string;
  hours: number[];
}

export interface MlForecastResponse {
  scenario: ForecastScenario;
  generatedAt: string;
  currentHour: number;
  liveOccupancyPct: number;
  nextPeak: PeakWindow | null;
  bestArrivalWindow: {
    label: string;
    expectedFreeBays: number;
    occupancyPct: number;
  };
  hourly: HourlyPrediction[];
  peakWindows: PeakWindow[];
  weeklyHeatmap: WeeklyHeatmapRow[];
  modelMetrics: {
    algorithm: string;
    trainingSamples: number;
    maePct: number;
    rmsePct: number;
    r2Score: number;
    featureWeights: Array<{
      nameFr: string;
      nameEn: string;
      weightPct: number;
    }>;
  };
}
