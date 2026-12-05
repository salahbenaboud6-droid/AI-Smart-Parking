import { useState } from 'react';
import { Check, Copy, Send } from 'lucide-react';
import type { Lang } from '../i18n/translations';
import { copy } from '../i18n/translations';
import type { Esp32Node, ParkingSettings, ParkingStateSnapshot } from '../types/parking';

interface Esp32HardwareViewProps {
  lang: Lang;
  nodes: Esp32Node[];
  settings: ParkingSettings;
  lastPayloadSample: ParkingStateSnapshot['lastPayloadSample'];
  onUpdateSettings: (patch: Partial<ParkingSettings>) => void;
  onSendTestTelemetry: (nodeId: string) => Promise<void>;
}

export function Esp32HardwareView({
  lang,
  nodes,
  settings,
  lastPayloadSample,
  onUpdateSettings,
  onSendTestTelemetry,
}: Esp32HardwareViewProps) {
  const t = copy[lang];
  const [copied, setCopied] = useState(false);
  const [sendingNode, setSendingNode] = useState<string | null>(null);

  const firmwareCode = `#include <WiFi.h>
#include <HTTPClient.h>

const char* SSID = "ParkSense_IoT";
const char* PASSWORD = "YOUR_WIFI_PASSWORD";
const char* API_URL = "${window.location.origin}/api/telemetry";
const char* NODE_ID = "ESP32-NODE-A";

const int TRIG_PINS[6] = {12, 14, 26, 33, 15, 4};
const int ECHO_PINS[6] = {13, 27, 25, 32, 2, 16};
const char* BAY_IDS[6] = {"A1", "A2", "A3", "A4", "A5", "A6"};

float readUltrasonicCm(int trigPin, int echoPin) {
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);
  long durationUs = pulseIn(echoPin, HIGH, 30000);
  if (durationUs == 0) return 390.0;
  return (durationUs * 0.0343) / 2.0;
}

void setup() {
  Serial.begin(115200);
  for (int i = 0; i < 6; i++) {
    pinMode(TRIG_PINS[i], OUTPUT);
    pinMode(ECHO_PINS[i], INPUT);
  }
  WiFi.begin(SSID, PASSWORD);
  while (WiFi.status() != WL_CONNECTED) delay(400);
}

void loop() {
  if (WiFi.status() == WL_CONNECTED) {
    HTTPClient http;
    http.begin(API_URL);
    http.addHeader("Content-Type", "application/json");
    String payload = "{\\"nodeId\\":\\"" + String(NODE_ID) + "\\",\\"rssiDbm\\":" + String(WiFi.RSSI()) + ",\\"readings\\":[";
    for (int i = 0; i < 6; i++) {
      float cm = readUltrasonicCm(TRIG_PINS[i], ECHO_PINS[i]);
      payload += "{\\"bayId\\":\\"" + String(BAY_IDS[i]) + "\\",\\"distanceCm\\":" + String(cm, 1) + "}";
      if (i < 5) payload += ",";
    }
    payload += "]}";
    http.POST(payload);
    http.end();
  }
  delay(2000);
}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(firmwareCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard blocked in non-HTTPS contexts
    }
  };

  const handleTest = async (nodeId: string) => {
    setSendingNode(nodeId);
    try {
      await onSendTestTelemetry(nodeId);
    } finally {
      setSendingNode(null);
    }
  };

  const formatUptime = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    return `${h}h ${String(m).padStart(2, '0')}m`;
  };

  return (
    <section className="space-y-6">
      {/* ESP32 Nodes Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">{t.nodesTitle}</h2>
            <p className="text-sm text-slate-500 mt-0.5">{t.nodesSubtitle}</p>
          </div>
          <span className="font-mono text-xs text-slate-500">POST /api/telemetry</span>
        </div>

        <div className="overflow-x-auto mt-4">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-2.5 pr-4">Node ID</th>
                <th className="py-2.5 px-4">IP / MAC</th>
                <th className="py-2.5 px-4">{lang === 'fr' ? 'Places' : 'Bays'}</th>
                <th className="py-2.5 px-4 text-right">Wi-Fi RSSI</th>
                <th className="py-2.5 px-4 text-right">{lang === 'fr' ? 'Fréquence' : 'Rate'}</th>
                <th className="py-2.5 px-4 text-right">{lang === 'fr' ? 'Paquets' : 'Packets'}</th>
                <th className="py-2.5 px-4 text-right">Uptime</th>
                <th className="py-2.5 pl-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {nodes.map((node) => (
                <tr key={node.nodeId} className="h-11 hover:bg-slate-50/70 transition-colors">
                  <td className="py-2.5 pr-4 font-mono font-medium text-slate-900 whitespace-nowrap">
                    {node.nodeId}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                    {node.ipAddress} · {node.macAddress}
                  </td>
                  <td className="py-2.5 px-4 font-mono text-xs text-slate-700 whitespace-nowrap">
                    {node.baysManaged.join(', ')}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {node.wifiRssiDbm} dBm
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {node.samplingRateHz} Hz
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                    {node.packetsSent.toLocaleString()}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-600 whitespace-nowrap">
                    {formatUptime(node.uptimeSec)}
                  </td>
                  <td className="py-2.5 pl-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      disabled={sendingNode === node.nodeId}
                      onClick={() => handleTest(node.nodeId)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Send className="w-3 h-3" />
                      <span>{t.sendTestPacket}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Calibration + JSON Payload + Firmware Sketch */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h3 className="text-base font-semibold text-slate-900">{t.calibrationTitle}</h3>
            <p className="text-xs text-slate-500 leading-relaxed">{t.thresholdDesc}</p>

            <div className="pt-1">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <label htmlFor="global-threshold-slider" className="font-medium text-slate-700">
                  {t.thresholdLabel}
                </label>
                <span className="font-mono tabular-nums font-semibold text-blue-600">
                  {settings.thresholdCm} cm (±{settings.hysteresisCm / 2} cm)
                </span>
              </div>
              <input
                id="global-threshold-slider"
                type="range"
                min={60}
                max={200}
                step={5}
                value={settings.thresholdCm}
                onChange={(e) => onUpdateSettings({ thresholdCm: Number(e.target.value) })}
                className="w-full accent-blue-600 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] font-mono text-slate-400 mt-1">
                <span>60 cm</span>
                <span>120 cm</span>
                <span>200 cm</span>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              <span className="text-sm text-slate-700">
                {lang === 'fr' ? 'Simulation trafic ESP32 automatique' : 'Automatic ESP32 traffic stream'}
              </span>
              <button
                type="button"
                onClick={() => onUpdateSettings({ autoSimulation: !settings.autoSimulation })}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  settings.autoSimulation
                    ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                    : 'bg-slate-200 text-slate-800 hover:bg-slate-300'
                }`}
              >
                {settings.autoSimulation ? t.autoSimOn : t.autoSimOff}
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900">{t.payloadTitle}</h3>
              <span className="font-mono text-xs text-slate-500">{lastPayloadSample.nodeId}</span>
            </div>
            <pre className="bg-slate-900 text-slate-100 rounded-lg p-4 text-xs font-mono overflow-x-auto leading-relaxed tabular-nums">
              {JSON.stringify(lastPayloadSample, null, 2)}
            </pre>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">{t.firmwareTitle}</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {lang === 'fr'
                  ? 'Prêt à flasher sur ESP32-WROOM-32 avec 6 capteurs HC-SR04'
                  : 'Ready to flash on ESP32-WROOM-32 with 6 HC-SR04 ultrasonic sensors'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? t.copied : t.copyCode}</span>
            </button>
          </div>
          <pre className="bg-slate-950 text-slate-200 rounded-lg p-4 text-xs font-mono overflow-x-auto max-h-[430px] leading-relaxed">
            {firmwareCode}
          </pre>
        </div>
      </div>
    </section>
  );
}
