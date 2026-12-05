import { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import type { Lang } from '../i18n/translations';
import { copy } from '../i18n/translations';
import type { TelemetryEventType, TelemetryLog } from '../types/parking';

interface TelemetryLogsViewProps {
  lang: Lang;
  logs: TelemetryLog[];
}

export function TelemetryLogsView({ lang, logs }: TelemetryLogsViewProps) {
  const t = copy[lang];
  const [query, setQuery] = useState('');
  const [eventFilter, setEventFilter] = useState<'all' | TelemetryEventType>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((log) => {
      if (eventFilter !== 'all' && log.eventType !== eventFilter) return false;
      if (!q) return true;
      const msg = (lang === 'fr' ? log.messageFr : log.messageEn).toLowerCase();
      return (
        log.bayId.toLowerCase().includes(q) ||
        log.nodeId.toLowerCase().includes(q) ||
        msg.includes(q)
      );
    });
  }, [logs, query, eventFilter, lang]);

  const eventLabel = (type: TelemetryEventType) => {
    switch (type) {
      case 'arrival':
        return t.eventArrival;
      case 'departure':
        return t.eventDeparture;
      case 'calibration':
        return t.eventCalibration;
      case 'sensor_fault':
        return t.eventFault;
      default:
        return t.eventThreshold;
    }
  };

  const eventColor = (type: TelemetryEventType) => {
    switch (type) {
      case 'arrival':
        return 'text-rose-700';
      case 'departure':
        return 'text-emerald-700';
      case 'sensor_fault':
        return 'text-amber-700';
      default:
        return 'text-blue-700';
    }
  };

  const exportCsv = () => {
    const header = 'timestamp,bayId,nodeId,eventType,distanceCm,echoDurationUs,message\n';
    const rows = filtered
      .map((l) => {
        const msg = (lang === 'fr' ? l.messageFr : l.messageEn).replace(/"/g, '""');
        return `${l.timestamp},${l.bayId},${l.nodeId},${l.eventType},${l.distanceCm},${l.echoDurationUs},"${msg}"`;
      })
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `parksense-telemetry-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="bg-white border border-slate-200 rounded-xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">{t.logsTitle}</h2>
          <p className="text-sm text-slate-500 mt-0.5">{t.logsSubtitle}</p>
        </div>

        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{t.exportCsv}</span>
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 py-4">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="w-full pl-9 pr-3 py-1.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-blue-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(
            [
              ['all', t.filterAll],
              ['arrival', t.eventArrival],
              ['departure', t.eventDeparture],
              ['calibration', t.eventCalibration],
              ['sensor_fault', t.eventFault],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setEventFilter(key)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                eventFilter === key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Data Grid */}
      {filtered.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-500">{t.noLogs}</div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-2.5 pr-4">{t.colTime}</th>
                <th className="py-2.5 px-3">{t.colBay}</th>
                <th className="py-2.5 px-3">{t.colNode}</th>
                <th className="py-2.5 px-3">{t.colEvent}</th>
                <th className="py-2.5 px-3 text-right">{t.colDistance}</th>
                <th className="py-2.5 px-3 text-right">{t.colEcho}</th>
                <th className="py-2.5 pl-4">{t.colDetails}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((log) => (
                <tr key={log.id} className="h-10 hover:bg-slate-50/70 transition-colors">
                  <td className="py-2 pr-4 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleTimeString(lang === 'fr' ? 'fr-FR' : 'en-US', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </td>
                  <td className="py-2 px-3 font-mono font-medium text-slate-900 whitespace-nowrap">
                    {log.bayId}
                  </td>
                  <td className="py-2 px-3 font-mono text-xs text-slate-600 whitespace-nowrap">
                    {log.nodeId}
                  </td>
                  <td className={`py-2 px-3 text-xs font-medium whitespace-nowrap ${eventColor(log.eventType)}`}>
                    {eventLabel(log.eventType)}
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                    {log.distanceCm.toFixed(1)} cm
                  </td>
                  <td className="py-2 px-3 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                    {log.echoDurationUs.toLocaleString()} µs
                  </td>
                  <td className="py-2 pl-4 text-xs text-slate-700">
                    {lang === 'fr' ? log.messageFr : log.messageEn}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
