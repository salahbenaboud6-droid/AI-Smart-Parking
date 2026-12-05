import { useState } from 'react';
import type { Lang } from '../i18n/translations';
import { copy } from '../i18n/translations';
import type { ForecastScenario, MlForecastResponse } from '../types/parking';

interface MlForecastPanelProps {
  lang: Lang;
  forecast: MlForecastResponse | null;
  scenario: ForecastScenario;
  totalBays: number;
  onScenarioChange: (scenario: ForecastScenario) => void;
}

export function MlForecastPanel({
  lang,
  forecast,
  scenario,
  totalBays,
  onScenarioChange,
}: MlForecastPanelProps) {
  const t = copy[lang];
  const [hoveredHour, setHoveredHour] = useState<number | null>(null);
  const [hoveredCell, setHoveredCell] = useState<{
    dayLabel: string;
    hour: number;
    pct: number;
  } | null>(null);

  if (!forecast) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="h-6 w-64 bg-slate-100 rounded animate-pulse" />
        <div className="h-64 w-full bg-slate-100 rounded animate-pulse" />
      </div>
    );
  }

  const width = 760;
  const height = 270;
  const padL = 44;
  const padR = 18;
  const padT = 20;
  const padB = 34;
  const innerW = width - padL - padR;
  const innerH = height - padT - padB;

  const xForHour = (h: number) => padL + (h / 23) * innerW;
  const yForPct = (pct: number) => padT + ((100 - pct) / 100) * innerH;

  const predPoints = forecast.hourly
    .map((pt) => `${xForHour(pt.hour).toFixed(1)},${yForPct(pt.predictedOccupancyPct).toFixed(1)}`)
    .join(' ');

  const bandPolygon = [
    ...forecast.hourly.map(
      (pt) => `${xForHour(pt.hour).toFixed(1)},${yForPct(pt.upperBoundPct).toFixed(1)}`,
    ),
    ...[...forecast.hourly]
      .reverse()
      .map((pt) => `${xForHour(pt.hour).toFixed(1)},${yForPct(pt.lowerBoundPct).toFixed(1)}`),
  ].join(' ');

  const observedPoints = forecast.hourly.filter((pt) => pt.observedOccupancyPct !== null);
  const obsPolyline = observedPoints
    .map((pt) => `${xForHour(pt.hour).toFixed(1)},${yForPct(pt.observedOccupancyPct!).toFixed(1)}`)
    .join(' ');

  const activeHourData =
    hoveredHour !== null
      ? forecast.hourly[hoveredHour]
      : forecast.hourly[forecast.currentHour] ?? forecast.hourly[12];

  const heatmapColor = (pct: number) => {
    if (pct >= 85) return 'bg-rose-600 text-white';
    if (pct >= 72) return 'bg-amber-500 text-slate-950';
    if (pct >= 55) return 'bg-blue-600 text-white';
    if (pct >= 35) return 'bg-blue-200 text-slate-900';
    return 'bg-slate-100 text-slate-600';
  };

  return (
    <section className="space-y-6">
      {/* Main Forecast Chart + Peak Windows */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 tracking-tight">{t.mlTitle}</h2>
            <p className="text-sm text-slate-500 mt-0.5">{t.mlSubtitle}</p>
          </div>

          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                ['weekday', t.scenarioWeekday],
                ['weekend', t.scenarioWeekend],
                ['rainy', t.scenarioRainy],
                ['event', t.scenarioEvent],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => onScenarioChange(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  scenario === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-5 items-start">
          {/* Chart Viewport */}
          <div className="lg:col-span-8 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-4 h-0.5 bg-blue-600 inline-block" />
                  <span>{t.chartPredicted}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-4 h-0.5 border-t-2 border-dashed border-emerald-600 inline-block" />
                  <span>{t.chartObserved}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-2.5 bg-blue-100 border border-blue-200 inline-block rounded-xs" />
                  <span>{t.chartConfidence}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-2.5 bg-amber-100 border border-amber-300 inline-block rounded-xs" />
                  <span>{t.chartPeakBand}</span>
                </span>
              </div>

              {/* Active Hour Crosshair HUD */}
              <div className="font-mono text-xs tabular-nums text-slate-700 bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-md">
                {activeHourData.label} · {activeHourData.predictedOccupancyPct}% ({activeHourData.predictedFreeBays}{' '}
                {t.minFreeShort}) · [{activeHourData.lowerBoundPct}–{activeHourData.upperBoundPct}%]
              </div>
            </div>

            <div className="relative">
              <svg
                viewBox={`0 0 ${width} ${height}`}
                className="w-full h-auto select-none cursor-crosshair"
                onMouseLeave={() => setHoveredHour(null)}
              >
                {/* Peak affluence vertical bands */}
                {forecast.peakWindows.map((pw) => {
                  const x1 = xForHour(pw.startHour);
                  const x2 = xForHour(Math.min(23, pw.endHour + 0.8));
                  return (
                    <rect
                      key={pw.label}
                      x={x1}
                      y={padT}
                      width={Math.max(10, x2 - x1)}
                      height={innerH}
                      fill="#FEF3C7"
                      fillOpacity="0.65"
                    />
                  );
                })}

                {/* Horizontal gridlines */}
                {[0, 25, 50, 75, 100].map((val) => {
                  const y = yForPct(val);
                  return (
                    <g key={val}>
                      <line
                        x1={padL}
                        y1={y}
                        x2={width - padR}
                        y2={y}
                        stroke={val === 75 ? '#F59E0B' : '#E2E8F0'}
                        strokeWidth={val === 75 ? 1 : 0.75}
                        strokeDasharray={val === 75 ? '4 3' : undefined}
                      />
                      <text
                        x={padL - 8}
                        y={y + 3}
                        textAnchor="end"
                        fontSize="10"
                        fontFamily="JetBrains Mono, monospace"
                        fill="#64748B"
                      >
                        {val}%
                      </text>
                    </g>
                  );
                })}

                {/* 90% Confidence Interval Band */}
                <polygon points={bandPolygon} fill="#2563EB" fillOpacity="0.11" />

                {/* Predicted ML Curve */}
                <polyline
                  fill="none"
                  stroke="#2563EB"
                  strokeWidth="2.25"
                  strokeLinejoin="round"
                  points={predPoints}
                />

                {/* Observed ESP32 Curve */}
                {observedPoints.length > 1 && (
                  <polyline
                    fill="none"
                    stroke="#059669"
                    strokeWidth="2"
                    strokeDasharray="5 3"
                    points={obsPolyline}
                  />
                )}
                {observedPoints.map((pt) => (
                  <circle
                    key={`obs-${pt.hour}`}
                    cx={xForHour(pt.hour)}
                    cy={yForPct(pt.observedOccupancyPct!)}
                    r="2.75"
                    fill="#059669"
                  />
                ))}

                {/* Current Hour Vertical Anchor */}
                <line
                  x1={xForHour(forecast.currentHour)}
                  y1={padT}
                  x2={xForHour(forecast.currentHour)}
                  y2={padT + innerH}
                  stroke="#0F172A"
                  strokeWidth="1"
                  strokeDasharray="2 2"
                />

                {/* Crosshair hover highlight */}
                {hoveredHour !== null && (
                  <g>
                    <line
                      x1={xForHour(hoveredHour)}
                      y1={padT}
                      x2={xForHour(hoveredHour)}
                      y2={padT + innerH}
                      stroke="#2563EB"
                      strokeWidth="1"
                    />
                    <circle
                      cx={xForHour(hoveredHour)}
                      cy={yForPct(forecast.hourly[hoveredHour].predictedOccupancyPct)}
                      r="4.5"
                      fill="#2563EB"
                      stroke="#FFFFFF"
                      strokeWidth="1.5"
                    />
                  </g>
                )}

                {/* X-axis labels */}
                {[0, 3, 6, 9, 12, 15, 18, 21, 23].map((h) => (
                  <text
                    key={`x-${h}`}
                    x={xForHour(h)}
                    y={height - 10}
                    textAnchor="middle"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                    fill="#64748B"
                  >
                    {String(h).padStart(2, '0')}h
                  </text>
                ))}

                {/* Invisible snap columns for hover interaction */}
                {forecast.hourly.map((pt) => {
                  const colW = innerW / 24;
                  return (
                    <rect
                      key={`hit-${pt.hour}`}
                      x={xForHour(pt.hour) - colW / 2}
                      y={padT}
                      width={colW}
                      height={innerH}
                      fill="transparent"
                      onMouseEnter={() => setHoveredHour(pt.hour)}
                    />
                  );
                })}
              </svg>
            </div>
          </div>

          {/* Right Column: Detected Peak Windows & Model Metrics */}
          <div className="lg:col-span-4 space-y-5 lg:border-l lg:border-slate-100 lg:pl-6">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">{t.peakWindowsTitle}</h3>
              <div className="mt-3 space-y-2.5">
                {forecast.peakWindows.length === 0 ? (
                  <p className="text-xs text-slate-500">{t.noPeakDetected}</p>
                ) : (
                  forecast.peakWindows.map((pw) => (
                    <div
                      key={pw.label}
                      className="flex items-center justify-between py-2.5 px-3 bg-slate-50 border border-slate-200/80 rounded-lg"
                    >
                      <div>
                        <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                          {pw.label}
                        </p>
                        <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                          {pw.minFreeBays} {t.minFreeLabel}
                        </p>
                      </div>
                      <div className="text-right">
                        <p
                          className={`font-mono text-sm font-semibold tabular-nums ${
                            pw.risk === 'critical' ? 'text-rose-600' : 'text-amber-600'
                          }`}
                        >
                          {pw.peakOccupancyPct}%
                        </p>
                        <p className="text-[11px] font-medium text-slate-600">
                          {pw.risk === 'critical' ? t.riskCritical : t.riskHigh}
                        </p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 space-y-3">
              <div className="flex items-baseline justify-between">
                <h3 className="text-sm font-semibold text-slate-900">{t.modelMetricsTitle}</h3>
                <span className="font-mono text-xs text-slate-500 tabular-nums">
                  n = {forecast.modelMetrics.trainingSamples.toLocaleString()}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center bg-slate-50 border border-slate-200/80 rounded-lg py-2.5 px-2">
                <div>
                  <p className="text-[11px] text-slate-500">R²</p>
                  <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {forecast.modelMetrics.r2Score.toFixed(3)}
                  </p>
                </div>
                <div className="border-x border-slate-200">
                  <p className="text-[11px] text-slate-500">MAE</p>
                  <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {forecast.modelMetrics.maePct}%
                  </p>
                </div>
                <div>
                  <p className="text-[11px] text-slate-500">RMSE</p>
                  <p className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {forecast.modelMetrics.rmsePct}%
                  </p>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <p className="text-xs font-medium text-slate-600">{t.featuresTitle}</p>
                {forecast.modelMetrics.featureWeights.map((fw) => (
                  <div key={fw.nameEn} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-700">
                        {lang === 'fr' ? fw.nameFr : fw.nameEn}
                      </span>
                      <span className="font-mono tabular-nums text-slate-600">{fw.weightPct}%</span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-600 rounded-full"
                        style={{ width: `${fw.weightPct}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 7x24 Weekly Heatmap */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-semibold text-slate-900">{t.heatmapTitle}</h3>
            <p className="text-xs text-slate-500 mt-0.5">{t.heatmapHint}</p>
          </div>
          <div className="font-mono text-xs tabular-nums text-slate-700 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-md min-h-8 flex items-center">
            {hoveredCell ? (
              <span>
                {hoveredCell.dayLabel} {String(hoveredCell.hour).padStart(2, '0')}:00 ·{' '}
                {hoveredCell.pct}% ·{' '}
                {Math.max(0, Math.round(totalBays * (1 - hoveredCell.pct / 100)))} {t.minFreeShort}
              </span>
            ) : (
              <span className="text-slate-400">0% – 100%</span>
            )}
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <div className="min-w-[680px] space-y-1">
            {/* Hour Header */}
            <div className="grid grid-cols-[52px_repeat(24,minmax(0,1fr))] gap-1 text-[10px] font-mono text-slate-400 pb-1">
              <span />
              {Array.from({ length: 24 }, (_, h) => (
                <span key={h} className="text-center tabular-nums">
                  {String(h).padStart(2, '0')}
                </span>
              ))}
            </div>

            {forecast.weeklyHeatmap.map((row) => {
              const dayLabel = lang === 'fr' ? row.dayFr : row.dayEn;
              return (
                <div
                  key={row.dayIndex}
                  className="grid grid-cols-[52px_repeat(24,minmax(0,1fr))] gap-1 items-center"
                >
                  <span className="text-xs font-medium text-slate-700">{dayLabel}</span>
                  {row.hours.map((pct, h) => (
                    <button
                      key={`${row.dayIndex}-${h}`}
                      type="button"
                      onMouseEnter={() => setHoveredCell({ dayLabel, hour: h, pct })}
                      onFocus={() => setHoveredCell({ dayLabel, hour: h, pct })}
                      aria-label={`${dayLabel} ${String(h).padStart(2, '0')}:00 — ${pct}%`}
                      className={`h-7 rounded-xs text-[10px] font-mono tabular-nums flex items-center justify-center transition-transform duration-100 hover:scale-105 cursor-pointer ${heatmapColor(
                        pct,
                      )}`}
                    >
                      {pct}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        </div>

        {/* Discrete Ramp Legend */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-slate-100 border border-slate-200" />
              <span>&lt; 35% ({t.congestionLow})</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-blue-200" />
              <span>35–54%</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-blue-600" />
              <span>55–71% ({t.congestionModerate})</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-amber-500" />
              <span>72–84% ({t.congestionPeak})</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-xs bg-rose-600" />
              <span>≥ 85% ({t.riskCritical})</span>
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
