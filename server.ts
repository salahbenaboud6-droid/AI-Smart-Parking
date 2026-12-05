import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { computeMlForecast } from './src/lib/mlForecast.js';
import type {
  BayType,
  Esp32Node,
  ForecastScenario,
  ParkingBay,
  ParkingSettings,
  ParkingStateSnapshot,
  TelemetryLog,
  VehicleClass,
  ZoneId,
} from './src/types/parking.js';

const PORT = 3000;

function calcEchoUs(distanceCm: number): number {
  // Speed of sound = 343 m/s = 0.0343 cm/us (round-trip)
  return Math.round((2 * distanceCm) / 0.0343);
}

function inferVehicleClass(distanceCm: number, occupied: boolean): VehicleClass {
  if (!occupied) return 'none';
  if (distanceCm <= 32) return 'suv';
  if (distanceCm <= 65) return 'sedan';
  return 'compact';
}

const settings: ParkingSettings = {
  thresholdCm: 120,
  hysteresisCm: 12,
  autoSimulation: true,
  simulationIntervalMs: 4500,
};

const nowIso = () => new Date().toISOString();

const BAY_DEFINITIONS: Array<{
  id: string;
  zone: ZoneId;
  bayType: BayType;
  nodeId: string;
  gpioTrig: number;
  gpioEcho: number;
  initialOccupied: boolean;
}> = [
  { id: 'A1', zone: 'A', bayType: 'standard', nodeId: 'ESP32-NODE-A', gpioTrig: 12, gpioEcho: 13, initialOccupied: true },
  { id: 'A2', zone: 'A', bayType: 'standard', nodeId: 'ESP32-NODE-A', gpioTrig: 14, gpioEcho: 27, initialOccupied: true },
  { id: 'A3', zone: 'A', bayType: 'standard', nodeId: 'ESP32-NODE-A', gpioTrig: 26, gpioEcho: 25, initialOccupied: false },
  { id: 'A4', zone: 'A', bayType: 'standard', nodeId: 'ESP32-NODE-A', gpioTrig: 33, gpioEcho: 32, initialOccupied: true },
  { id: 'A5', zone: 'A', bayType: 'standard', nodeId: 'ESP32-NODE-A', gpioTrig: 15, gpioEcho: 2, initialOccupied: false },
  { id: 'A6', zone: 'A', bayType: 'standard', nodeId: 'ESP32-NODE-A', gpioTrig: 4, gpioEcho: 16, initialOccupied: true },

  { id: 'B1', zone: 'B', bayType: 'pmr', nodeId: 'ESP32-NODE-B', gpioTrig: 12, gpioEcho: 13, initialOccupied: false },
  { id: 'B2', zone: 'B', bayType: 'pmr', nodeId: 'ESP32-NODE-B', gpioTrig: 14, gpioEcho: 27, initialOccupied: true },
  { id: 'B3', zone: 'B', bayType: 'standard', nodeId: 'ESP32-NODE-B', gpioTrig: 26, gpioEcho: 25, initialOccupied: true },
  { id: 'B4', zone: 'B', bayType: 'standard', nodeId: 'ESP32-NODE-B', gpioTrig: 33, gpioEcho: 32, initialOccupied: false },
  { id: 'B5', zone: 'B', bayType: 'standard', nodeId: 'ESP32-NODE-B', gpioTrig: 15, gpioEcho: 2, initialOccupied: true },
  { id: 'B6', zone: 'B', bayType: 'standard', nodeId: 'ESP32-NODE-B', gpioTrig: 4, gpioEcho: 16, initialOccupied: false },

  { id: 'C1', zone: 'C', bayType: 'ev', nodeId: 'ESP32-NODE-C', gpioTrig: 12, gpioEcho: 13, initialOccupied: true },
  { id: 'C2', zone: 'C', bayType: 'ev', nodeId: 'ESP32-NODE-C', gpioTrig: 14, gpioEcho: 27, initialOccupied: false },
  { id: 'C3', zone: 'C', bayType: 'ev', nodeId: 'ESP32-NODE-C', gpioTrig: 26, gpioEcho: 25, initialOccupied: true },
  { id: 'C4', zone: 'C', bayType: 'ev', nodeId: 'ESP32-NODE-C', gpioTrig: 33, gpioEcho: 32, initialOccupied: false },
  { id: 'C5', zone: 'C', bayType: 'standard', nodeId: 'ESP32-NODE-C', gpioTrig: 15, gpioEcho: 2, initialOccupied: true },
  { id: 'C6', zone: 'C', bayType: 'standard', nodeId: 'ESP32-NODE-C', gpioTrig: 4, gpioEcho: 16, initialOccupied: false },
];

const bays: ParkingBay[] = BAY_DEFINITIONS.map((def, idx) => {
  const dist = def.initialOccupied
    ? Number((26 + ((idx * 17) % 58)).toFixed(1))
    : Number((196 + ((idx * 13) % 34)).toFixed(1));
  const ts = new Date(Date.now() - (idx + 1) * 420_000).toISOString();
  return {
    id: def.id,
    zone: def.zone,
    bayType: def.bayType,
    nodeId: def.nodeId,
    gpioTrig: def.gpioTrig,
    gpioEcho: def.gpioEcho,
    distanceCm: dist,
    echoDurationUs: calcEchoUs(dist),
    occupied: def.initialOccupied,
    sensorStatus: 'nominal',
    vehicleClass: inferVehicleClass(dist, def.initialOccupied),
    confidence: 99,
    occupiedSince: def.initialOccupied ? ts : null,
    lastUpdated: ts,
  };
});

const nodes: Esp32Node[] = [
  {
    nodeId: 'ESP32-NODE-A',
    zone: 'A',
    ipAddress: '192.168.40.101',
    macAddress: '24:6F:28:9A:14:01',
    wifiRssiDbm: -54,
    samplingRateHz: 5,
    firmwareVersion: '2.4.1',
    uptimeSec: 184_320,
    packetsSent: 92_160,
    freeHeapKb: 194,
    status: 'online',
    lastHeartbeat: nowIso(),
    baysManaged: ['A1', 'A2', 'A3', 'A4', 'A5', 'A6'],
  },
  {
    nodeId: 'ESP32-NODE-B',
    zone: 'B',
    ipAddress: '192.168.40.102',
    macAddress: '24:6F:28:9A:14:02',
    wifiRssiDbm: -61,
    samplingRateHz: 5,
    firmwareVersion: '2.4.1',
    uptimeSec: 184_290,
    packetsSent: 91_884,
    freeHeapKb: 188,
    status: 'online',
    lastHeartbeat: nowIso(),
    baysManaged: ['B1', 'B2', 'B3', 'B4', 'B5', 'B6'],
  },
  {
    nodeId: 'ESP32-NODE-C',
    zone: 'C',
    ipAddress: '192.168.40.103',
    macAddress: '24:6F:28:9A:14:03',
    wifiRssiDbm: -66,
    samplingRateHz: 5,
    firmwareVersion: '2.4.1',
    uptimeSec: 184_115,
    packetsSent: 90_942,
    freeHeapKb: 191,
    status: 'online',
    lastHeartbeat: nowIso(),
    baysManaged: ['C1', 'C2', 'C3', 'C4', 'C5', 'C6'],
  },
];

const logs: TelemetryLog[] = [
  {
    id: 'log-init-1',
    timestamp: new Date(Date.now() - 320_000).toISOString(),
    bayId: 'A4',
    nodeId: 'ESP32-NODE-A',
    eventType: 'arrival',
    distanceCm: 48.2,
    echoDurationUs: calcEchoUs(48.2),
    messageFr: 'Véhicule détecté en place A4 (seuil < 120 cm franchi)',
    messageEn: 'Vehicle detected in bay A4 (crossed < 120 cm threshold)',
  },
  {
    id: 'log-init-2',
    timestamp: new Date(Date.now() - 210_000).toISOString(),
    bayId: 'C2',
    nodeId: 'ESP32-NODE-C',
    eventType: 'departure',
    distanceCm: 214.0,
    echoDurationUs: calcEchoUs(214.0),
    messageFr: 'Place EV C2 libérée (distance ultrasonique 214,0 cm)',
    messageEn: 'EV bay C2 vacated (ultrasonic distance 214.0 cm)',
  },
  {
    id: 'log-init-3',
    timestamp: new Date(Date.now() - 95_000).toISOString(),
    bayId: 'B2',
    nodeId: 'ESP32-NODE-B',
    eventType: 'arrival',
    distanceCm: 39.5,
    echoDurationUs: calcEchoUs(39.5),
    messageFr: 'Place PMR B2 occupée (écho HC-SR04 2 303 µs)',
    messageEn: 'Accessible bay B2 occupied (HC-SR04 echo 2,303 µs)',
  },
];

function appendLog(entry: Omit<TelemetryLog, 'id'>) {
  logs.unshift({
    ...entry,
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
  });
  if (logs.length > 60) {
    logs.length = 60;
  }
}

function applyUltrasonicReading(
  bay: ParkingBay,
  rawDistanceCm: number,
  source: 'esp32' | 'manual' | 'sim',
) {
  const clamped = Number(Math.max(5, Math.min(400, rawDistanceCm)).toFixed(1));
  const echoUs = calcEchoUs(clamped);
  const ts = nowIso();

  // Hysteresis prevents rapid chatter near threshold
  const enterThreshold = settings.thresholdCm - settings.hysteresisCm / 2;
  const exitThreshold = settings.thresholdCm + settings.hysteresisCm / 2;

  let nextOccupied = bay.occupied;
  if (!bay.occupied && clamped < enterThreshold) {
    nextOccupied = true;
  } else if (bay.occupied && clamped > exitThreshold) {
    nextOccupied = false;
  }

  const changed = nextOccupied !== bay.occupied;

  bay.distanceCm = clamped;
  bay.echoDurationUs = echoUs;
  bay.lastUpdated = ts;

  if (clamped < 8 || clamped > 380) {
    bay.sensorStatus = 'drifting';
    bay.confidence = 72;
  } else {
    bay.sensorStatus = 'nominal';
    bay.confidence = 99;
  }

  if (changed) {
    bay.occupied = nextOccupied;
    bay.occupiedSince = nextOccupied ? ts : null;
    bay.vehicleClass = inferVehicleClass(clamped, nextOccupied);
    appendLog({
      timestamp: ts,
      bayId: bay.id,
      nodeId: bay.nodeId,
      eventType: nextOccupied ? 'arrival' : 'departure',
      distanceCm: clamped,
      echoDurationUs: echoUs,
      messageFr: nextOccupied
        ? `Arrivée détectée en ${bay.id} (${clamped} cm · ${source.toUpperCase()})`
        : `Départ détecté en ${bay.id} (${clamped} cm · ${source.toUpperCase()})`,
      messageEn: nextOccupied
        ? `Arrival detected at ${bay.id} (${clamped} cm · ${source.toUpperCase()})`
        : `Departure detected at ${bay.id} (${clamped} cm · ${source.toUpperCase()})`,
    });
  } else {
    bay.vehicleClass = inferVehicleClass(clamped, bay.occupied);
  }
}

function getSnapshot(): ParkingStateSnapshot {
  const occupiedBays = bays.filter((b) => b.occupied).length;
  const totalBays = bays.length;
  const availableBays = totalBays - occupiedBays;
  const evAvailable = bays.filter((b) => b.bayType === 'ev' && !b.occupied).length;
  const pmrAvailable = bays.filter((b) => b.bayType === 'pmr' && !b.occupied).length;
  const faultCount = bays.filter((b) => b.sensorStatus !== 'nominal').length;

  const sampleNode = nodes[0];
  const sampleBays = bays.filter((b) => b.nodeId === sampleNode.nodeId);

  return {
    bays,
    nodes,
    logs,
    settings,
    summary: {
      totalBays,
      occupiedBays,
      availableBays,
      occupancyPct: Math.round((occupiedBays / totalBays) * 100),
      evAvailable,
      pmrAvailable,
      faultCount,
    },
    lastPayloadSample: {
      nodeId: sampleNode.nodeId,
      timestamp: sampleNode.lastHeartbeat,
      readings: sampleBays.map((b) => ({
        bayId: b.id,
        distanceCm: b.distanceCm,
        echoUs: b.echoDurationUs,
        occupied: b.occupied,
      })),
    },
  };
}

function runSimulationTick() {
  const ts = nowIso();
  for (const node of nodes) {
    node.uptimeSec += Math.round(settings.simulationIntervalMs / 1000);
    node.packetsSent += 1;
    node.lastHeartbeat = ts;
    node.wifiRssiDbm = Math.max(-78, Math.min(-45, node.wifiRssiDbm + Math.round((Math.random() - 0.5) * 4)));
    node.freeHeapKb = Math.max(170, Math.min(205, node.freeHeapKb + Math.round((Math.random() - 0.5) * 2)));
  }

  // Subtle ultrasonic jitter on all nominal sensors
  for (const bay of bays) {
    if (bay.sensorStatus === 'fault') continue;
    const jitter = (Math.random() - 0.5) * 2.2;
    const nextDist = Number(Math.max(12, Math.min(245, bay.distanceCm + jitter)).toFixed(1));
    bay.distanceCm = nextDist;
    bay.echoDurationUs = calcEchoUs(nextDist);
    bay.lastUpdated = ts;
  }

  if (!settings.autoSimulation) return;

  // Flip 1 random bay ~45% of ticks to mimic realistic parking turnover
  if (Math.random() < 0.45) {
    const candidate = bays[Math.floor(Math.random() * bays.length)];
    if (candidate.sensorStatus !== 'fault') {
      const targetDist = candidate.occupied
        ? 195 + Math.random() * 40
        : 24 + Math.random() * 55;
      applyUltrasonicReading(candidate, targetDist, 'sim');
    }
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  // Health & state endpoints
  app.get('/api/parking/state', (_req, res) => {
    res.json(getSnapshot());
  });

  // Real ESP32 hardware ingestion endpoint
  app.post('/api/telemetry', (req, res) => {
    const { nodeId, rssiDbm, readings } = req.body as {
      nodeId?: string;
      rssiDbm?: number;
      readings?: Array<{ bayId: string; distanceCm: number }>;
    };

    if (!nodeId || !Array.isArray(readings)) {
      res.status(400).json({ error: 'Invalid telemetry payload. Expected { nodeId, readings[] }.' });
      return;
    }

    const node = nodes.find((n) => n.nodeId === nodeId);
    if (node) {
      node.lastHeartbeat = nowIso();
      node.packetsSent += 1;
      if (typeof rssiDbm === 'number') {
        node.wifiRssiDbm = rssiDbm;
      }
    }

    for (const item of readings) {
      const bay = bays.find((b) => b.id === item.bayId);
      if (bay && typeof item.distanceCm === 'number' && !Number.isNaN(item.distanceCm)) {
        applyUltrasonicReading(bay, item.distanceCm, 'esp32');
      }
    }

    res.json({ ok: true, state: getSnapshot() });
  });

  app.post('/api/bays/:bayId/toggle', (req, res) => {
    const bay = bays.find((b) => b.id === req.params.bayId);
    if (!bay) {
      res.status(404).json({ error: 'Bay not found' });
      return;
    }
    const targetDist = bay.occupied ? 210 + Math.random() * 20 : 32 + Math.random() * 40;
    applyUltrasonicReading(bay, targetDist, 'manual');
    res.json(getSnapshot());
  });

  app.post('/api/bays/:bayId/distance', (req, res) => {
    const bay = bays.find((b) => b.id === req.params.bayId);
    const { distanceCm } = req.body as { distanceCm?: number };
    if (!bay || typeof distanceCm !== 'number' || Number.isNaN(distanceCm)) {
      res.status(400).json({ error: 'Invalid bayId or distanceCm' });
      return;
    }
    applyUltrasonicReading(bay, distanceCm, 'manual');
    res.json(getSnapshot());
  });

  app.post('/api/bays/:bayId/fault', (req, res) => {
    const bay = bays.find((b) => b.id === req.params.bayId);
    if (!bay) {
      res.status(404).json({ error: 'Bay not found' });
      return;
    }
    if (bay.sensorStatus === 'fault') {
      bay.sensorStatus = 'nominal';
      bay.confidence = 99;
      appendLog({
        timestamp: nowIso(),
        bayId: bay.id,
        nodeId: bay.nodeId,
        eventType: 'calibration',
        distanceCm: bay.distanceCm,
        echoDurationUs: bay.echoDurationUs,
        messageFr: `Capteur HC-SR04 ${bay.id} recalibré et nominal`,
        messageEn: `HC-SR04 sensor ${bay.id} recalibrated and nominal`,
      });
    } else {
      bay.sensorStatus = 'fault';
      bay.confidence = 0;
      appendLog({
        timestamp: nowIso(),
        bayId: bay.id,
        nodeId: bay.nodeId,
        eventType: 'sensor_fault',
        distanceCm: bay.distanceCm,
        echoDurationUs: bay.echoDurationUs,
        messageFr: `Anomalie écho détectée sur capteur ${bay.id}`,
        messageEn: `Echo timeout fault detected on sensor ${bay.id}`,
      });
    }
    res.json(getSnapshot());
  });

  app.post('/api/settings', (req, res) => {
    const { thresholdCm, autoSimulation } = req.body as Partial<ParkingSettings>;
    if (typeof thresholdCm === 'number' && thresholdCm >= 50 && thresholdCm <= 220) {
      settings.thresholdCm = Math.round(thresholdCm);
      for (const bay of bays) {
        if (bay.sensorStatus !== 'fault') {
          applyUltrasonicReading(bay, bay.distanceCm, 'manual');
        }
      }
      appendLog({
        timestamp: nowIso(),
        bayId: 'ALL',
        nodeId: 'SYSTEM',
        eventType: 'calibration',
        distanceCm: settings.thresholdCm,
        echoDurationUs: calcEchoUs(settings.thresholdCm),
        messageFr: `Seuil ultrasonique calibré à ${settings.thresholdCm} cm`,
        messageEn: `Ultrasonic threshold calibrated to ${settings.thresholdCm} cm`,
      });
    }
    if (typeof autoSimulation === 'boolean') {
      settings.autoSimulation = autoSimulation;
    }
    res.json(getSnapshot());
  });

  app.post('/api/simulation/step', (_req, res) => {
    const candidate = bays[Math.floor(Math.random() * bays.length)];
    const targetDist = candidate.occupied
      ? 200 + Math.random() * 35
      : 28 + Math.random() * 48;
    applyUltrasonicReading(candidate, targetDist, 'sim');
    res.json(getSnapshot());
  });

  app.get('/api/ml/forecast', (req, res) => {
    const rawScenario = String(req.query.scenario || 'weekday');
    const scenario: ForecastScenario =
      rawScenario === 'weekend' ||
      rawScenario === 'rainy' ||
      rawScenario === 'event'
        ? rawScenario
        : 'weekday';

    const snapshot = getSnapshot();
    const forecast = computeMlForecast({
      scenario,
      liveOccupancyPct: snapshot.summary.occupancyPct,
      totalBays: snapshot.summary.totalBays,
    });
    res.json(forecast);
  });

  // Periodic background telemetry tick
  setInterval(runSimulationTick, settings.simulationIntervalMs);

  // Vite dev middleware or static dist in production
  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`ParkSense AI Smart Parking server listening on http://localhost:${PORT}`);
  });
}

startServer();
