import { useMemo, useState } from 'react';
import { Accessibility, AlertTriangle, Car, Radio, Zap } from 'lucide-react';
import type { Lang } from '../i18n/translations';
import { copy } from '../i18n/translations';
import type { ParkingBay, ZoneId } from '../types/parking';

interface ParkingLotTwinProps {
  lang: Lang;
  bays: ParkingBay[];
  thresholdCm: number;
  selectedBayId: string;
  onSelectBay: (bayId: string) => void;
  onToggleBay: (bayId: string) => void;
  onSetDistance: (bayId: string, distanceCm: number) => void;
  onToggleFault: (bayId: string) => void;
}

type BayFilter = 'all' | 'free' | 'ev' | 'pmr';

export function ParkingLotTwin({
  lang,
  bays,
  thresholdCm,
  selectedBayId,
  onSelectBay,
  onToggleBay,
  onSetDistance,
  onToggleFault,
}: ParkingLotTwinProps) {
  const t = copy[lang];
  const [filter, setFilter] = useState<BayFilter>('all');

  const selectedBay = useMemo(
    () => bays.find((b) => b.id === selectedBayId) ?? bays[0],
    [bays, selectedBayId],
  );

  const zones: Array<{ id: ZoneId; title: string; nodeId: string }> = [
    { id: 'A', title: t.zoneA, nodeId: 'ESP32-NODE-A' },
    { id: 'B', title: t.zoneB, nodeId: 'ESP32-NODE-B' },
    { id: 'C', title: t.zoneC, nodeId: 'ESP32-NODE-C' },
  ];

  const matchesFilter = (bay: ParkingBay) => {
    if (filter === 'free') return !bay.occupied && bay.sensorStatus !== 'fault';
    if (filter === 'ev') return bay.bayType === 'ev';
    if (filter === 'pmr') return bay.bayType === 'pmr';
    return true;
  };

  const vehicleClassLabel = (vc: ParkingBay['vehicleClass']) => {
    if (vc === 'suv') return t.vehicleSuv;
    if (vc === 'sedan') return t.vehicleSedan;
    if (vc === 'compact') return t.vehicleCompact;
    return t.vehicleNone;
  };

  const statusText = (bay: ParkingBay) => {
    if (bay.sensorStatus === 'fault') return t.bayFault;
    return bay.occupied ? t.bayOccupied : t.bayAvailable;
  };

  return (
    <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* Left 8 cols: Architectural Digital Twin */}
      <div className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 tracking-tight">
              {lang === 'fr' ? 'Plan architectural & détection ultrasonique' : 'Architectural Lot Map & Ultrasonic Detection'}
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              {lang === 'fr'
                ? '18 places instrumentées · 3 nœuds ESP32 · Seuil actif '
                : '18 instrumented bays · 3 ESP32 nodes · Active threshold '}
              <span className="font-mono tabular-nums text-slate-700 font-medium">{thresholdCm} cm</span>
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg" role="tablist">
            {(
              [
                ['all', t.filterAll],
                ['free', t.filterFree],
                ['ev', t.filterEv],
                ['pmr', t.filterPmr],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  filter === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Parking Floorplan Matrix */}
        <div className="py-5 space-y-5">
          {/* Entry / Exit Traffic Lane Header */}
          <div className="flex items-center justify-between px-3 py-2 bg-slate-50 border border-slate-200/80 rounded-lg text-xs text-slate-600">
            <span className="font-medium text-emerald-700">→ {t.entrance} (Rue Principale)</span>
            <span className="font-mono text-slate-400">HC-SR04 · 40 kHz · 5 Hz</span>
            <span className="font-medium text-slate-700">{t.exit} →</span>
          </div>

          <div className="space-y-5">
            {zones.map((zone) => {
              const zoneBays = bays.filter((b) => b.zone === zone.id);
              const freeInZone = zoneBays.filter((b) => !b.occupied && b.sensorStatus !== 'fault').length;

              return (
                <div key={zone.id} className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 text-slate-700 font-medium">
                      <span>{zone.title}</span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="font-mono text-slate-500">{zone.nodeId}</span>
                    </div>
                    <span className="font-mono tabular-nums text-slate-600">
                      {freeInZone}/{zoneBays.length} {t.minFreeShort}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2.5">
                    {zoneBays.map((bay) => {
                      const isSelected = bay.id === selectedBay.id;
                      const isFault = bay.sensorStatus === 'fault';
                      const dimmed = !matchesFilter(bay);

                      const stateClasses = isFault
                        ? 'bg-amber-50/70 border-amber-300 text-amber-900'
                        : bay.occupied
                          ? 'bg-slate-100 border-slate-300 text-slate-800'
                          : 'bg-emerald-50/60 border-emerald-300 text-emerald-950';

                      return (
                        <button
                          key={bay.id}
                          type="button"
                          onClick={() => onSelectBay(bay.id)}
                          aria-pressed={isSelected}
                          className={`group relative text-left p-3 rounded-lg border transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${stateClasses} ${
                            isSelected ? 'ring-2 ring-blue-600 border-blue-600' : 'hover:border-slate-400'
                          } ${dimmed ? 'opacity-35' : 'opacity-100'}`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-display font-semibold text-sm tabular-nums">
                              {bay.id}
                            </span>
                            {bay.bayType === 'ev' && (
                              <Zap className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-label="EV" />
                            )}
                            {bay.bayType === 'pmr' && (
                              <Accessibility className="w-3.5 h-3.5 text-slate-700 shrink-0" aria-label="PMR" />
                            )}
                            {isFault && (
                              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-label="Fault" />
                            )}
                          </div>

                          {/* Ultrasonic sensor beam visual */}
                          <div className="my-2.5 flex items-center justify-center h-9">
                            {isFault ? (
                              <span className="font-mono text-[11px] text-amber-700 font-medium">
                                TIMEOUT
                              </span>
                            ) : bay.occupied ? (
                              <Car className="w-6 h-6 text-slate-700" strokeWidth={1.75} />
                            ) : (
                              <div className="flex flex-col items-center justify-center gap-0.5 text-emerald-700">
                                <Radio className="w-4 h-4" strokeWidth={1.75} />
                                <span className="text-[10px] font-mono tabular-nums opacity-80">
                                  {Math.round(bay.distanceCm)} cm
                                </span>
                              </div>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-1 text-[11px]">
                            <span
                              className={`font-medium truncate ${
                                isFault
                                  ? 'text-amber-700'
                                  : bay.occupied
                                    ? 'text-rose-700'
                                    : 'text-emerald-700'
                              }`}
                            >
                              {statusText(bay)}
                            </span>
                            <span className="font-mono tabular-nums text-slate-500 shrink-0">
                              {bay.distanceCm.toFixed(0)}cm
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Clean non-hue-only Legend */}
        <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
          <div className="flex flex-wrap items-center gap-5">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500/30 border border-emerald-600" />
              <span>{t.bayAvailable} (&gt; {thresholdCm} cm)</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-300 border border-slate-500" />
              <span>{t.bayOccupied} (&lt; {thresholdCm} cm)</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-300 border border-amber-600" />
              <span>{t.bayFault}</span>
            </span>
          </div>
          <span className="text-slate-400">{t.inspectorHint}</span>
        </div>
      </div>

      {/* Right 4 cols: Live HC-SR04 Bay Inspector & Calibration Tester */}
      <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <p className="text-xs text-slate-500">{t.inspectorTitle}</p>
              <h3 className="text-xl font-semibold text-slate-900 mt-0.5 tabular-nums">
                {lang === 'fr' ? `Place ${selectedBay.id}` : `Bay ${selectedBay.id}`}
                <span className="text-slate-300 mx-2" aria-hidden="true">·</span>
                <span
                  className={
                    selectedBay.sensorStatus === 'fault'
                      ? 'text-amber-600'
                      : selectedBay.occupied
                        ? 'text-rose-600'
                        : 'text-emerald-600'
                  }
                >
                  {statusText(selectedBay)}
                </span>
              </h3>
            </div>
            <span className="text-xs font-mono text-slate-500 pt-1">
              {selectedBay.nodeId}
            </span>
          </div>

          {/* Live Acoustic Beam Cross-Section SVG */}
          <div className="my-5 bg-slate-50 border border-slate-200/80 rounded-lg p-4">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-500 mb-2">
              <span>HC-SR04 (40 kHz)</span>
              <span className="tabular-nums">
                {selectedBay.distanceCm.toFixed(1)} cm · {selectedBay.echoDurationUs.toLocaleString()} µs
              </span>
            </div>

            <svg
              viewBox="0 0 320 96"
              className="w-full h-24 overflow-visible"
              role="img"
              aria-label={`Ultrasonic distance visualization for ${selectedBay.id}`}
            >
              {/* Sensor ceiling mount */}
              <rect x="12" y="16" width="14" height="64" rx="2" fill="#0F172A" />
              <circle cx="26" cy="36" r="4" fill="#38BDF8" />
              <circle cx="26" cy="60" r="4" fill="#38BDF8" />

              {/* Threshold marker line */}
              {(() => {
                const scaleX = (cm: number) => 30 + Math.min(270, (cm / 250) * 270);
                const threshX = scaleX(thresholdCm);
                const targetX = scaleX(selectedBay.distanceCm);
                const beamColor =
                  selectedBay.sensorStatus === 'fault'
                    ? '#D97706'
                    : selectedBay.occupied
                      ? '#E11D48'
                      : '#16A34A';

                return (
                  <>
                    <line
                      x1={threshX}
                      y1="8"
                      x2={threshX}
                      y2="88"
                      stroke="#94A3B8"
                      strokeWidth="1"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={threshX}
                      y="8"
                      textAnchor="middle"
                      fontSize="9"
                      fontFamily="JetBrains Mono, monospace"
                      fill="#64748B"
                    >
                      {thresholdCm}cm
                    </text>

                    {/* Ultrasonic wave cone */}
                    <polygon
                      points={`28,44 ${targetX},26 ${targetX},70 28,52`}
                      fill={beamColor}
                      fillOpacity="0.14"
                    />
                    <line
                      x1="28"
                      y1="48"
                      x2={targetX}
                      y2="48"
                      stroke={beamColor}
                      strokeWidth="1.75"
                      strokeDasharray="4 3"
                    />

                    {/* Reflected surface / vehicle or floor */}
                    {selectedBay.occupied ? (
                      <g>
                        <rect
                          x={targetX}
                          y="20"
                          width="34"
                          height="56"
                          rx="5"
                          fill="#1E293B"
                        />
                        <rect
                          x={targetX + 5}
                          y="26"
                          width="10"
                          height="44"
                          rx="2"
                          fill="#475569"
                        />
                      </g>
                    ) : (
                      <line
                        x1={targetX}
                        y1="16"
                        x2={targetX}
                        y2="80"
                        stroke="#16A34A"
                        strokeWidth="2.5"
                      />
                    )}
                  </>
                );
              })()}
            </svg>
          </div>

          {/* Numeric Telemetry Readouts */}
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 text-sm py-3 border-y border-slate-100">
            <div>
              <dt className="text-xs text-slate-500">{t.distanceLabel}</dt>
              <dd className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                {selectedBay.distanceCm.toFixed(1)} <span className="text-xs text-slate-400 font-normal">cm</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">{t.echoLabel}</dt>
              <dd className="font-mono font-semibold text-slate-900 tabular-nums mt-0.5">
                {selectedBay.echoDurationUs.toLocaleString()} <span className="text-xs text-slate-400 font-normal">µs</span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">{t.gpioLabel}</dt>
              <dd className="font-mono text-slate-800 tabular-nums mt-0.5">
                T:{selectedBay.gpioTrig} / E:{selectedBay.gpioEcho}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">{t.vehicleLabel}</dt>
              <dd className="text-slate-800 font-medium mt-0.5">
                {vehicleClassLabel(selectedBay.vehicleClass)}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">{t.thresholdLabel}</dt>
              <dd className="font-mono text-slate-800 tabular-nums mt-0.5">{thresholdCm} cm</dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">{t.confidenceLabel}</dt>
              <dd className="font-mono text-slate-800 tabular-nums mt-0.5">{selectedBay.confidence}%</dd>
            </div>
          </dl>

          {/* Interactive Distance Slider */}
          <div className="pt-4">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <label htmlFor="bay-distance-slider" className="font-medium text-slate-700">
                {t.testSliderLabel}
              </label>
              <span className="font-mono tabular-nums text-blue-600 font-medium">
                {selectedBay.distanceCm.toFixed(0)} cm
              </span>
            </div>
            <input
              id="bay-distance-slider"
              type="range"
              min={15}
              max={240}
              step={1}
              value={Math.round(selectedBay.distanceCm)}
              onChange={(e) => onSetDistance(selectedBay.id, Number(e.target.value))}
              className="w-full accent-blue-600 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] font-mono text-slate-400 mt-1">
              <span>15 cm</span>
              <span>{thresholdCm} cm</span>
              <span>240 cm</span>
            </div>
          </div>
        </div>

        <div className="pt-5 flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => onToggleBay(selectedBay.id)}
            className="flex-1 px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.toggleBay}
          </button>
          <button
            type="button"
            onClick={() => onToggleFault(selectedBay.id)}
            className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {selectedBay.sensorStatus === 'fault' ? t.clearFault : t.toggleFault}
          </button>
        </div>
      </aside>
    </section>
  );
}
