import React from 'react';
import { Activity, Pause, Play, RefreshCw } from 'lucide-react';
import type { MikrotikConfig } from '../types/mikrotik';
import {
  createInitialMonitorSnapshot,
  stepMonitorSnapshot,
  type MonitorScenario,
  type MonitorSnapshot,
} from '../utils/trafficSimulator';

interface RealtimeMonitorProps {
  config: MikrotikConfig;
}

export const RealtimeMonitor: React.FC<RealtimeMonitorProps> = ({ config }) => {
  const [scenario, setScenario] = React.useState<MonitorScenario>('normal');
  const [isRunning, setIsRunning] = React.useState(true);
  const [snapshot, setSnapshot] = React.useState<MonitorSnapshot>(() =>
    createInitialMonitorSnapshot(config, 'normal'),
  );

  // Sync immediate config updates into current snapshot
  React.useEffect(() => {
    setSnapshot((prev) => stepMonitorSnapshot(prev, config, scenario));
  }, [config, scenario]);

  // 1-second real-time telemetry ticker
  React.useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(() => {
      setSnapshot((prev) => stepMonitorSnapshot(prev, config, scenario));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isRunning, config, scenario]);

  const totalDlMbps = snapshot.queues.reduce((sum, q) => sum + q.downloadMbps, 0);
  const totalUlMbps = snapshot.queues.reduce((sum, q) => sum + q.uploadMbps, 0);
  const ffQueue = snapshot.queues.find((q) => q.id === 'freefire');

  // Compute SVG polyline points for 24-tick history
  const chartWidth = 640;
  const chartLeftGutter = 36;
  const chartHeight = 190;
  const maxChartMbps = Math.max(
    60,
    ...snapshot.history.map((h) => Math.max(h.freefireMbps, h.sosmedMbps, h.browserMbps)),
  );

  const buildPolyline = (getter: (p: (typeof snapshot.history)[number]) => number) => {
    if (snapshot.history.length < 2) return '';
    const plotWidth = chartWidth - chartLeftGutter - 6;
    return snapshot.history
      .map((point, idx) => {
        const x = chartLeftGutter + (idx / Math.max(1, snapshot.history.length - 1)) * plotWidth;
        const y = chartHeight - (getter(point) / maxChartMbps) * (chartHeight - 16) - 8;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  };

  return (
    <div className="space-y-6">
      {/* Control Bar */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <div className="flex items-start gap-2.5">
              <Activity className="w-5 h-5 text-sky-600 shrink-0 mt-1" aria-hidden="true" />
              <h2 className="text-lg font-semibold text-slate-900">
                Monitoring Real-Time PCC, Queue Tree CoDel &amp; OpenDNS 443
              </h2>
            </div>
            <p className="text-sm text-slate-600 mt-1">
              Simulasi telemetri langsung berdasarkan konfigurasi aktif pada {config.routerIdentity}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(
                [
                  ['normal', 'Normal'],
                  ['peak-gaming-sosmed', 'Beban Tinggi'],
                  ['wan-failover', 'Failover WAN2'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setScenario(key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    scenario === key
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setIsRunning((r) => !r)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isRunning ? (
                <>
                  <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                  Jeda
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  Lanjutkan
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setSnapshot(createInitialMonitorSnapshot(config, scenario))}
              aria-label="Reset grafik telemetri"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset
            </button>
          </div>
        </div>

        {/* 4-Column KPI Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 pt-5">
          <div>
            <div className="text-xs text-slate-500">Total Trafik Hotspot (DL / UL)</div>
            <div className="text-lg font-semibold text-slate-900 font-mono tabular-nums whitespace-nowrap mt-1">
              {totalDlMbps.toFixed(1)} / {totalUlMbps.toFixed(1)} Mbps
            </div>
            <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              Limit {config.part3.queueTree.totalDownloadMbps}M / {config.part3.queueTree.totalUploadMbps}M
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">Sojourn CoDel Free Fire (P1)</div>
            <div className="text-lg font-semibold text-emerald-700 font-mono tabular-nums whitespace-nowrap mt-1">
              {ffQueue ? ffQueue.codelSojournMs.toFixed(1) : '0.0'} ms
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Target {config.part3.queueTree.codel.targetMs}ms · Prioritas 1
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">Hit NAT OpenDNS Port 443</div>
            <div
              data-testid="opendns-hits-counter"
              className="text-lg font-semibold text-slate-900 font-mono tabular-nums whitespace-nowrap mt-1"
            >
              {snapshot.openDnsHits443.toLocaleString('id-ID')}
            </div>
            <div className="text-xs text-slate-500 mt-0.5 font-mono tabular-nums">
              +{snapshot.openDnsHitsSec} req/dtk · {config.part2.dnsFirewall.primaryOpenDns}
            </div>
          </div>

          <div>
            <div className="text-xs text-slate-500">Sesi Hotspot Aktif</div>
            <div className="text-lg font-semibold text-slate-900 font-mono tabular-nums whitespace-nowrap mt-1">
              {snapshot.hotspotSessions.length} Perangkat
            </div>
            <div className="text-xs text-slate-500 mt-0.5">
              Admin: {config.part3.hotspot.enabled ? config.part3.hotspot.adminUsername : 'Nonaktif'}
            </div>
          </div>
        </div>
      </section>

      {/* Live Queue Tree Time-Series SVG Chart */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Grafik Pemisahan Trafik Download (Real-Time)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Menampilkan respon FQ-CoDel saat trafik Sosmed/Browser bersaing dengan Game Free Fire.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
              <span className="w-3 h-0.5 bg-amber-600 inline-block" aria-hidden="true" />
              Free Fire (P1)
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
              <span className="w-3 h-0.5 bg-sky-600 inline-block" aria-hidden="true" />
              Sosial Media (P4)
            </span>
            <span className="inline-flex items-center gap-1.5 text-slate-700 font-medium">
              <span className="w-3 h-0.5 bg-slate-500 inline-block" aria-hidden="true" />
              Browser (P6)
            </span>
          </div>
        </div>

        <div className="pt-4">
          <svg
            viewBox={`0 0 ${chartWidth} ${chartHeight}`}
            className="w-full h-48 overflow-visible"
            role="img"
            aria-label="Grafik lalu lintas real-time Free Fire, Sosial Media, dan Browser"
          >
            {/* Horizontal grid lines */}
            {[0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = chartHeight - ratio * (chartHeight - 16) - 8;
              const val = Math.round(ratio * maxChartMbps);
              return (
                <g key={ratio}>
                  <line
                    x1={chartLeftGutter}
                    y1={y}
                    x2={chartWidth}
                    y2={y}
                    stroke="#e2e8f0"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={2}
                    y={y + 3}
                    fill="#64748b"
                    fontSize="10"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {val}M
                  </text>
                </g>
              );
            })}

            <polyline
              fill="none"
              stroke="#64748b"
              strokeWidth="2"
              strokeLinejoin="round"
              points={buildPolyline((p) => p.browserMbps)}
            />
            <polyline
              fill="none"
              stroke="#0284c7"
              strokeWidth="2.2"
              strokeLinejoin="round"
              points={buildPolyline((p) => p.sosmedMbps)}
            />
            <polyline
              fill="none"
              stroke="#d97706"
              strokeWidth="2.5"
              strokeLinejoin="round"
              points={buildPolyline((p) => p.freefireMbps)}
            />
          </svg>
        </div>
      </section>

      {/* WAN PCC Distribution & Queue Tree Table */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-100">
            Distribusi Beban WAN PCC
          </h3>
          <div className="divide-y divide-slate-100">
            {snapshot.wans.map((wan) => {
              const pct = Math.min(
                100,
                Math.round((wan.rxMbps / Math.max(1, wan.maxBandwidthMbps)) * 100),
              );
              return (
                <div key={wan.id} className="py-3.5 first:pt-4 last:pb-0">
                  <div className="flex items-center justify-between gap-2 text-sm mb-1.5">
                    <span className="font-medium text-slate-900">{wan.label}</span>
                    <span
                      className={`text-xs font-medium ${
                        wan.status === 'online'
                          ? 'text-emerald-700'
                          : wan.status === 'failover-down'
                            ? 'text-rose-700'
                            : 'text-slate-400'
                      }`}
                    >
                      {wan.status === 'online'
                        ? `Online · ${wan.latencyMs} ms`
                        : wan.status === 'failover-down'
                          ? 'Gateway Putus (Failover)'
                          : 'Nonaktif'}
                    </span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden mb-1.5">
                    <div
                      className={`h-full transition-all duration-300 ${
                        wan.status === 'online' ? 'bg-sky-600' : 'bg-rose-400'
                      }`}
                      style={{ width: `${wan.status === 'online' ? pct : 0}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500 font-mono tabular-nums">
                    <span>
                      RX {wan.rxMbps.toFixed(1)} Mbps · TX {wan.txMbps.toFixed(1)} Mbps
                    </span>
                    <span>{wan.activeConnections} koneksi</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-6">
          <h3 className="text-base font-semibold text-slate-900 pb-3 border-b border-slate-100">
            Statistik Queue Tree ({config.part3.queueTree.codel.kind})
          </h3>
          <div className="overflow-x-auto pt-2">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-2 font-medium">Kelas Trafik</th>
                  <th className="py-2 pr-2 font-medium text-right">Prio</th>
                  <th className="py-2 pr-2 font-medium text-right">DL (Mbps)</th>
                  <th className="py-2 pr-2 font-medium text-right">UL (Mbps)</th>
                  <th className="py-2 pr-2 font-medium text-right">Delay</th>
                  <th className="py-2 font-medium text-right">Drop/s</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {snapshot.queues.map((q) => (
                  <tr key={q.id}>
                    <td className="py-3 pr-2 font-sans font-medium text-slate-900">{q.name}</td>
                    <td className="py-3 pr-2 text-right text-slate-700">{q.priority}</td>
                    <td className="py-3 pr-2 text-right text-slate-900">{q.downloadMbps.toFixed(1)}</td>
                    <td className="py-3 pr-2 text-right text-slate-700">{q.uploadMbps.toFixed(1)}</td>
                    <td
                      className={`py-3 pr-2 text-right ${
                        q.codelSojournMs <= 5 ? 'text-emerald-700 font-semibold' : 'text-amber-700'
                      }`}
                    >
                      {q.codelSojournMs.toFixed(1)} ms
                    </td>
                    <td className="py-3 text-right text-slate-600">{q.codelDropsPerSec}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Active Hotspot Sessions Table */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h3 className="text-base font-semibold text-slate-900">
            Sesi Aktif Hotspot Bridge ({config.part1.bridge.name})
          </h3>
          <span className="text-xs font-mono text-slate-500">
            DNS Redirect: {config.part2.dnsFirewall.primaryOpenDns}:{config.part2.dnsFirewall.targetPort}
          </span>
        </div>

        {snapshot.hotspotSessions.length === 0 ? (
          <p className="text-sm text-slate-500 pt-4">
            Hotspot Server dinonaktifkan di Part 3. Aktifkan Hotspot untuk memantau sesi pengguna.
          </p>
        ) : (
          <div className="overflow-x-auto pt-2">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-medium">User</th>
                  <th className="py-2 pr-3 font-medium">Profil</th>
                  <th className="py-2 pr-3 font-medium">Alamat IP</th>
                  <th className="py-2 pr-3 font-medium">MAC Address</th>
                  <th className="py-2 pr-3 font-medium">Uptime</th>
                  <th className="py-2 text-right font-medium">Rate (DL / UL)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {snapshot.hotspotSessions.map((sess) => (
                  <tr key={sess.ipAddress}>
                    <td className="py-2.5 pr-3 font-semibold text-slate-900">
                      {sess.user} {sess.isAdmin ? '(Admin)' : ''}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600">{sess.profile}</td>
                    <td className="py-2.5 pr-3 text-slate-800">{sess.ipAddress}</td>
                    <td className="py-2.5 pr-3 text-slate-500">{sess.macAddress}</td>
                    <td className="py-2.5 pr-3 text-slate-600">{sess.uptime}</td>
                    <td className="py-2.5 text-right text-slate-900">
                      {sess.rxMbps.toFixed(1)}M / {sess.txMbps.toFixed(1)}M
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
