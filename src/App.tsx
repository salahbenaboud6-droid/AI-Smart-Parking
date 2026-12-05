import { useCallback, useEffect, useState } from 'react';
import { Esp32HardwareView } from './components/Esp32HardwareView';
import { MlForecastPanel } from './components/MlForecastPanel';
import { ParkingLotTwin } from './components/ParkingLotTwin';
import { TelemetryLogsView } from './components/TelemetryLogsView';
import type { Lang } from './i18n/translations';
import { copy } from './i18n/translations';
import type {
  ForecastScenario,
  MlForecastResponse,
  ParkingSettings,
  ParkingStateSnapshot,
} from './types/parking';

type ActiveSection = 'map' | 'forecast' | 'hardware' | 'logs';

export default function App() {
  const [lang, setLang] = useState<Lang>('fr');
  const [section, setSection] = useState<ActiveSection>('map');
  const [state, setState] = useState<ParkingStateSnapshot | null>(null);
  const [forecast, setForecast] = useState<MlForecastResponse | null>(null);
  const [scenario, setScenario] = useState<ForecastScenario>('weekday');
  const [selectedBayId, setSelectedBayId] = useState<string>('A3');
  const [error, setError] = useState<string | null>(null);
  const [simulating, setSimulating] = useState(false);

  const t = copy[lang];

  const fetchState = useCallback(async () => {
    try {
      const res = await fetch('/api/parking/state');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: ParkingStateSnapshot = await res.json();
      setState(data);
      setError(null);
    } catch {
      setError(
        lang === 'fr'
          ? 'Connexion au serveur de télémétrie impossible.'
          : 'Unable to reach telemetry server.',
      );
    }
  }, [lang]);

  const fetchForecast = useCallback(async (activeScenario: ForecastScenario) => {
    try {
      const res = await fetch(`/api/ml/forecast?scenario=${activeScenario}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: MlForecastResponse = await res.json();
      setForecast(data);
    } catch {
      // Keep last known forecast on transient failure
    }
  }, []);

  useEffect(() => {
    fetchState();
    const id = setInterval(fetchState, 2500);
    return () => clearInterval(id);
  }, [fetchState]);

  useEffect(() => {
    fetchForecast(scenario);
  }, [scenario, fetchForecast, state?.summary.occupancyPct]);

  const handleSimulateStep = async () => {
    setSimulating(true);
    try {
      const res = await fetch('/api/simulation/step', { method: 'POST' });
      if (res.ok) {
        const next: ParkingStateSnapshot = await res.json();
        setState(next);
      }
    } finally {
      setSimulating(false);
    }
  };

  const handleToggleBay = async (bayId: string) => {
    const res = await fetch(`/api/bays/${bayId}/toggle`, { method: 'POST' });
    if (res.ok) {
      setState(await res.json());
    }
  };

  const handleSetDistance = async (bayId: string, distanceCm: number) => {
    const res = await fetch(`/api/bays/${bayId}/distance`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ distanceCm }),
    });
    if (res.ok) {
      setState(await res.json());
    }
  };

  const handleToggleFault = async (bayId: string) => {
    const res = await fetch(`/api/bays/${bayId}/fault`, { method: 'POST' });
    if (res.ok) {
      setState(await res.json());
    }
  };

  const handleUpdateSettings = async (patch: Partial<ParkingSettings>) => {
    const res = await fetch('/api/settings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      setState(await res.json());
    }
  };

  const handleSendTestTelemetry = async (nodeId: string) => {
    if (!state) return;
    const managedBays = state.bays.filter((b) => b.nodeId === nodeId);
    const readings = managedBays.map((b) => ({
      bayId: b.id,
      distanceCm:
        Math.random() < 0.35
          ? b.occupied
            ? Number((205 + Math.random() * 25).toFixed(1))
            : Number((30 + Math.random() * 45).toFixed(1))
          : b.distanceCm,
    }));

    const res = await fetch('/api/telemetry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nodeId,
        rssiDbm: -56,
        readings,
      }),
    });
    if (res.ok) {
      const json = await res.json();
      if (json.state) setState(json.state);
    }
  };

  const navItems: Array<{ id: ActiveSection; label: string }> = [
    { id: 'map', label: t.navMap },
    { id: 'forecast', label: t.navForecast },
    { id: 'hardware', label: t.navHardware },
    { id: 'logs', label: t.navLogs },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setSection('map');
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            {t.brand}
          </a>

          <nav className="hidden md:flex items-center gap-7" aria-label="Primary">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`text-sm font-medium py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  section === item.id
                    ? 'border-blue-600 text-slate-900'
                    : 'border-transparent text-slate-600 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              disabled={simulating}
              onClick={handleSimulateStep}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
            >
              {t.ctaSimulate}
            </button>
          </div>
        </div>

        {/* Mobile navigation row */}
        <div className="md:hidden border-t border-slate-100 px-4 py-2 flex items-center gap-4 overflow-x-auto">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`text-xs font-medium py-1 border-b-2 whitespace-nowrap shrink-0 ${
                section === item.id
                  ? 'border-blue-600 text-slate-900'
                  : 'border-transparent text-slate-600'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      <main id="top" className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 py-7 space-y-6">
        {/* Workspace Header & Controls */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="text-2xl sm:text-[28px] font-semibold text-slate-900 tracking-tight [text-wrap:balance]">
              {t.pageTitle}
            </h1>
            <p className="text-sm text-slate-600 mt-1">{t.pageSubtitle}</p>
          </div>

          <div className="flex items-center gap-3">
            {state && (
              <button
                type="button"
                onClick={() =>
                  handleUpdateSettings({ autoSimulation: !state.settings.autoSimulation })
                }
                className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 hover:border-slate-300 rounded-lg text-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span
                  className={
                    state.settings.autoSimulation ? 'text-emerald-600 mr-1.5' : 'text-slate-400 mr-1.5'
                  }
                >
                  ●
                </span>
                {state.settings.autoSimulation ? t.autoSimOn : t.autoSimOff}
              </button>
            )}

            <div className="flex items-center p-0.5 bg-slate-200/70 rounded-lg" role="group" aria-label="Language">
              <button
                type="button"
                onClick={() => setLang('fr')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  lang === 'fr' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                FR
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  lang === 'en' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                EN
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 px-4 py-3 rounded-lg text-sm">
            {error}
          </div>
        )}

        {/* 4-Column Full-Width KPI Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">{t.kpiAvailable}</p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-semibold font-mono text-emerald-700 tabular-nums">
                {state ? state.summary.availableBays : '—'}
              </span>
              <span className="text-sm text-slate-500 font-mono tabular-nums">
                / {state ? state.summary.totalBays : '18'} {t.baysUnit}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
              {state ? `${state.summary.evAvailable} EV · ${state.summary.pmrAvailable} PMR` : '—'}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">{t.kpiOccupancy}</p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-3xl font-semibold font-mono text-slate-900 tabular-nums">
                {state ? `${state.summary.occupancyPct}%` : '—'}
              </span>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {state ? `${state.summary.occupiedBays} ${t.bayOccupied.toLowerCase()}` : ''}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-2">
              {state && state.summary.faultCount > 0 ? (
                <span className="text-amber-700 font-medium">
                  ▲ {state.summary.faultCount} {t.bayFault.toLowerCase()}
                </span>
              ) : (
                <span className="text-emerald-700">● {t.bayNominal} (3 ESP32)</span>
              )}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">{t.kpiNextPeak}</p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-semibold font-mono text-amber-700 tabular-nums">
                {forecast?.nextPeak ? forecast.nextPeak.label : '—'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
              {forecast?.nextPeak
                ? `${forecast.nextPeak.peakOccupancyPct}% · ${forecast.nextPeak.minFreeBays} ${t.minFreeShort}`
                : t.noPeakDetected}
            </p>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <p className="text-xs font-medium text-slate-500">{t.kpiBestSlot}</p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-semibold font-mono text-blue-700 tabular-nums">
                {forecast ? forecast.bestArrivalWindow.label : '—'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-2 font-mono tabular-nums">
              {forecast
                ? `${forecast.bestArrivalWindow.expectedFreeBays} ${t.minFreeShort} · ${forecast.bestArrivalWindow.occupancyPct}%`
                : '—'}
            </p>
          </div>
        </section>

        {/* Main Workspace Content */}
        {!state ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 space-y-4">
            <div className="h-6 w-72 bg-slate-100 rounded animate-pulse" />
            <div className="grid grid-cols-3 gap-4">
              <div className="h-32 bg-slate-100 rounded animate-pulse" />
              <div className="h-32 bg-slate-100 rounded animate-pulse" />
              <div className="h-32 bg-slate-100 rounded animate-pulse" />
            </div>
          </div>
        ) : (
          <>
            {section === 'map' && (
              <div className="space-y-6">
                <ParkingLotTwin
                  lang={lang}
                  bays={state.bays}
                  thresholdCm={state.settings.thresholdCm}
                  selectedBayId={selectedBayId}
                  onSelectBay={setSelectedBayId}
                  onToggleBay={handleToggleBay}
                  onSetDistance={handleSetDistance}
                  onToggleFault={handleToggleFault}
                />

                {/* Inline ML Peak-Hour Forecast Summary beneath the Lot Map */}
                <MlForecastPanel
                  lang={lang}
                  forecast={forecast}
                  scenario={scenario}
                  totalBays={state.summary.totalBays}
                  onScenarioChange={setScenario}
                />
              </div>
            )}

            {section === 'forecast' && (
              <MlForecastPanel
                lang={lang}
                forecast={forecast}
                scenario={scenario}
                totalBays={state.summary.totalBays}
                onScenarioChange={setScenario}
              />
            )}

            {section === 'hardware' && (
              <Esp32HardwareView
                lang={lang}
                nodes={state.nodes}
                settings={state.settings}
                lastPayloadSample={state.lastPayloadSample}
                onUpdateSettings={handleUpdateSettings}
                onSendTestTelemetry={handleSendTestTelemetry}
              />
            )}

            {section === 'logs' && <TelemetryLogsView lang={lang} logs={state.logs} />}
          </>
        )}
      </main>

      <footer className="border-t border-slate-200 bg-white mt-12">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>ParkSense · Ultrasonic HC-SR04 · ESP32 · Ridge-Fourier ML</span>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setSection('map')}
              className="hover:text-slate-900 cursor-pointer"
            >
              {t.navMap}
            </button>
            <button
              type="button"
              onClick={() => setSection('forecast')}
              className="hover:text-slate-900 cursor-pointer"
            >
              {t.navForecast}
            </button>
            <button
              type="button"
              onClick={() => setSection('hardware')}
              className="hover:text-slate-900 cursor-pointer"
            >
              {t.navHardware}
            </button>
            <button
              type="button"
              onClick={() => setSection('logs')}
              className="hover:text-slate-900 cursor-pointer"
            >
              {t.navLogs}
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
