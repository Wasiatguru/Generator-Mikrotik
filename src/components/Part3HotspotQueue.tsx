import React from 'react';
import { Eye, EyeOff, Flame, Globe, Share2 } from 'lucide-react';
import type {
  CodelParams,
  HotspotConfig,
  MangleTrafficNatRule,
  QueueTreeConfig,
  TrafficClassConfig,
  WanInterfaceConfig,
} from '../types/mikrotik';

interface Part3HotspotQueueProps {
  bridgeIpCidr: string;
  wans: WanInterfaceConfig[];
  hotspot: HotspotConfig;
  queueTree: QueueTreeConfig;
  trafficNat: MangleTrafficNatRule[];
  onUpdateHotspot: (patch: Partial<HotspotConfig>) => void;
  onUpdateQueueTree: (patch: Partial<QueueTreeConfig>) => void;
  onUpdateCodel: (patch: Partial<CodelParams>) => void;
  onUpdateTrafficClass: (
    id: TrafficClassConfig['id'],
    patch: Partial<TrafficClassConfig>,
  ) => void;
  onUpdateTrafficNat: (
    id: MangleTrafficNatRule['id'],
    patch: Partial<MangleTrafficNatRule>,
  ) => void;
}

export const Part3HotspotQueue: React.FC<Part3HotspotQueueProps> = ({
  bridgeIpCidr,
  wans,
  hotspot,
  queueTree,
  trafficNat,
  onUpdateHotspot,
  onUpdateQueueTree,
  onUpdateCodel,
  onUpdateTrafficClass,
  onUpdateTrafficNat,
}) => {
  const [showAdminPass, setShowAdminPass] = React.useState(false);

  const classIcon = (id: TrafficClassConfig['id']) => {
    if (id === 'freefire') return <Flame className="w-4 h-4 text-amber-600" aria-hidden="true" />;
    if (id === 'sosmed') return <Share2 className="w-4 h-4 text-sky-600" aria-hidden="true" />;
    return <Globe className="w-4 h-4 text-slate-600" aria-hidden="true" />;
  };

  return (
    <div className="space-y-6">
      {/* Aktivasi Hotspot Lengkap & Akun Admin */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Part 3. Pengaturan Hotspot Lengkap &amp; Akun Admin
            </h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Mengaktifkan Hotspot Server di atas Bridge (<span className="font-mono">{bridgeIpCidr}</span>) beserta profil dan akun Admin utama.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={hotspot.enabled}
              onChange={(e) => onUpdateHotspot({ enabled: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-600"
            />
            Aktifkan Hotspot Server
          </label>
        </div>

        {hotspot.enabled && (
          <div className="pt-5 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label htmlFor="hs-server" className="block text-xs font-medium text-slate-600 mb-1">
                  Nama Hotspot Server
                </label>
                <input
                  id="hs-server"
                  type="text"
                  value={hotspot.serverName}
                  onChange={(e) => onUpdateHotspot({ serverName: e.target.value })}
                  className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>
              <div>
                <label htmlFor="hs-profile" className="block text-xs font-medium text-slate-600 mb-1">
                  Nama Server Profile
                </label>
                <input
                  id="hs-profile"
                  type="text"
                  value={hotspot.profileName}
                  onChange={(e) => onUpdateHotspot({ profileName: e.target.value })}
                  className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>
              <div>
                <label htmlFor="hs-dns" className="block text-xs font-medium text-slate-600 mb-1">
                  DNS Name Halaman Login
                </label>
                <input
                  id="hs-dns"
                  type="text"
                  value={hotspot.dnsName}
                  onChange={(e) => onUpdateHotspot({ dnsName: e.target.value })}
                  className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>
              <div>
                <label htmlFor="hs-client-rate" className="block text-xs font-medium text-slate-600 mb-1">
                  Rate Limit Client Reguler
                </label>
                <input
                  id="hs-client-rate"
                  type="text"
                  value={hotspot.clientRateLimit}
                  onChange={(e) => onUpdateHotspot({ clientRateLimit: e.target.value })}
                  placeholder="5M/10M"
                  className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>
            </div>

            {/* Akun Admin Hotspot */}
            <div className="pt-4 border-t border-slate-100">
              <h3 className="text-sm font-semibold text-slate-800 mb-3">
                Kredensial Akun Admin Hotspot (Akses Unlimited)
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="hs-admin-user" className="block text-xs font-medium text-slate-600 mb-1">
                    Username Admin
                  </label>
                  <input
                    id="hs-admin-user"
                    type="text"
                    value={hotspot.adminUsername}
                    onChange={(e) => onUpdateHotspot({ adminUsername: e.target.value })}
                    className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>

                <div>
                  <label htmlFor="hs-admin-pass" className="block text-xs font-medium text-slate-600 mb-1">
                    Password Admin
                  </label>
                  <div className="relative">
                    <input
                      id="hs-admin-pass"
                      type={showAdminPass ? 'text' : 'password'}
                      value={hotspot.adminPassword}
                      onChange={(e) => onUpdateHotspot({ adminPassword: e.target.value })}
                      className="w-full pl-3 pr-9 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAdminPass((v) => !v)}
                      aria-label={showAdminPass ? 'Sembunyikan password admin' : 'Tampilkan password admin'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
                    >
                      {showAdminPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label htmlFor="hs-admin-shared" className="block text-xs font-medium text-slate-600 mb-1">
                    Shared Users (Perangkat Bersamaan)
                  </label>
                  <input
                    id="hs-admin-shared"
                    type="number"
                    min={1}
                    max={50}
                    value={hotspot.adminSharedUsers}
                    onChange={(e) =>
                      onUpdateHotspot({ adminSharedUsers: Math.max(1, Number(e.target.value)) })
                    }
                    className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Queue Tree FQ-CoDel: Free Fire Utama, Sosmed, Browser */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              3.1 Pisah Trafik Free Fire (Utama), Sosial Media &amp; Browser — Queue Tree CoDel
            </h3>
            <p className="text-sm text-slate-600 mt-0.5">
              Menggunakan <span className="font-mono">{queueTree.codel.kind}</span> terhubung ke Firewall Mangle untuk menjaga ping Free Fire tetap rendah saat trafik Sosmed &amp; Browser padat.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-800 cursor-pointer">
            <input
              type="checkbox"
              checked={queueTree.enabled}
              onChange={(e) => onUpdateQueueTree({ enabled: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-600"
            />
            Aktifkan Queue Tree CoDel
          </label>
        </div>

        {queueTree.enabled && (
          <div className="pt-5 space-y-6">
            {/* Total Parent Limits & CoDel Tuning */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4 pb-5 border-b border-slate-100">
              <div>
                <label htmlFor="qt-total-dl" className="block text-xs font-medium text-slate-600 mb-1">
                  Total Download (Mbps)
                </label>
                <input
                  id="qt-total-dl"
                  type="number"
                  min={5}
                  value={queueTree.totalDownloadMbps}
                  onChange={(e) =>
                    onUpdateQueueTree({ totalDownloadMbps: Math.max(5, Number(e.target.value)) })
                  }
                  className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              <div>
                <label htmlFor="qt-total-ul" className="block text-xs font-medium text-slate-600 mb-1">
                  Total Upload (Mbps)
                </label>
                <input
                  id="qt-total-ul"
                  type="number"
                  min={2}
                  value={queueTree.totalUploadMbps}
                  onChange={(e) =>
                    onUpdateQueueTree({ totalUploadMbps: Math.max(2, Number(e.target.value)) })
                  }
                  className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              <div>
                <label htmlFor="codel-kind" className="block text-xs font-medium text-slate-600 mb-1">
                  Algoritma CoDel
                </label>
                <select
                  id="codel-kind"
                  value={queueTree.codel.kind}
                  onChange={(e) =>
                    onUpdateCodel({ kind: e.target.value as CodelParams['kind'] })
                  }
                  className="w-full px-2.5 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                >
                  <option value="fq-codel">fq-codel</option>
                  <option value="codel">codel</option>
                </select>
              </div>

              <div>
                <label htmlFor="codel-target" className="block text-xs font-medium text-slate-600 mb-1">
                  Target Delay (ms)
                </label>
                <input
                  id="codel-target"
                  type="number"
                  min={1}
                  max={50}
                  value={queueTree.codel.targetMs}
                  onChange={(e) =>
                    onUpdateCodel({ targetMs: Math.max(1, Number(e.target.value)) })
                  }
                  className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              <div>
                <label htmlFor="codel-interval" className="block text-xs font-medium text-slate-600 mb-1">
                  Interval (ms)
                </label>
                <input
                  id="codel-interval"
                  type="number"
                  min={20}
                  max={500}
                  value={queueTree.codel.intervalMs}
                  onChange={(e) =>
                    onUpdateCodel({ intervalMs: Math.max(20, Number(e.target.value)) })
                  }
                  className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>

              <div>
                <label htmlFor="codel-limit" className="block text-xs font-medium text-slate-600 mb-1">
                  Queue Limit (Pkt)
                </label>
                <input
                  id="codel-limit"
                  type="number"
                  min={128}
                  max={10240}
                  value={queueTree.codel.limit}
                  onChange={(e) =>
                    onUpdateCodel({ limit: Math.max(128, Number(e.target.value)) })
                  }
                  className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                />
              </div>
            </div>

            {/* Per-Class Traffic Separation */}
            <div className="divide-y divide-slate-100">
              {queueTree.classes.map((cls) => (
                <div key={cls.id} className="py-5 first:pt-0 last:pb-0">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      {classIcon(cls.id)}
                      <h4 className="text-sm font-semibold text-slate-900">{cls.name}</h4>
                    </div>
                    <span className="text-xs font-mono text-slate-500 tabular-nums">
                      Prioritas Queue: {cls.priority} {cls.priority === 1 ? '(Tertinggi)' : ''}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-3">
                    <div>
                      <label
                        htmlFor={`cls-prio-${cls.id}`}
                        className="block text-xs font-medium text-slate-600 mb-1"
                      >
                        Prioritas (1-8)
                      </label>
                      <input
                        id={`cls-prio-${cls.id}`}
                        type="number"
                        min={1}
                        max={8}
                        value={cls.priority}
                        onChange={(e) =>
                          onUpdateTrafficClass(cls.id, {
                            priority: Math.min(8, Math.max(1, Number(e.target.value))),
                          })
                        }
                        className="w-full px-2.5 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`cls-dl-min-${cls.id}`}
                        className="block text-xs font-medium text-slate-600 mb-1"
                      >
                        DL Limit-At (Mbps)
                      </label>
                      <input
                        id={`cls-dl-min-${cls.id}`}
                        type="number"
                        min={1}
                        value={cls.downloadLimitAtMbps}
                        onChange={(e) =>
                          onUpdateTrafficClass(cls.id, {
                            downloadLimitAtMbps: Math.max(1, Number(e.target.value)),
                          })
                        }
                        className="w-full px-2.5 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`cls-dl-max-${cls.id}`}
                        className="block text-xs font-medium text-slate-600 mb-1"
                      >
                        DL Max-Limit (Mbps)
                      </label>
                      <input
                        id={`cls-dl-max-${cls.id}`}
                        type="number"
                        min={1}
                        value={cls.downloadMaxLimitMbps}
                        onChange={(e) =>
                          onUpdateTrafficClass(cls.id, {
                            downloadMaxLimitMbps: Math.max(1, Number(e.target.value)),
                          })
                        }
                        className="w-full px-2.5 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`cls-ul-min-${cls.id}`}
                        className="block text-xs font-medium text-slate-600 mb-1"
                      >
                        UL Limit-At (Mbps)
                      </label>
                      <input
                        id={`cls-ul-min-${cls.id}`}
                        type="number"
                        min={1}
                        value={cls.uploadLimitAtMbps}
                        onChange={(e) =>
                          onUpdateTrafficClass(cls.id, {
                            uploadLimitAtMbps: Math.max(1, Number(e.target.value)),
                          })
                        }
                        className="w-full px-2.5 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`cls-ul-max-${cls.id}`}
                        className="block text-xs font-medium text-slate-600 mb-1"
                      >
                        UL Max-Limit (Mbps)
                      </label>
                      <input
                        id={`cls-ul-max-${cls.id}`}
                        type="number"
                        min={1}
                        value={cls.uploadMaxLimitMbps}
                        onChange={(e) =>
                          onUpdateTrafficClass(cls.id, {
                            uploadMaxLimitMbps: Math.max(1, Number(e.target.value)),
                          })
                        }
                        className="w-full px-2.5 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label
                        htmlFor={`cls-tcp-${cls.id}`}
                        className="block text-xs font-medium text-slate-600 mb-1"
                      >
                        Port TCP Firewall Mangle
                      </label>
                      <input
                        id={`cls-tcp-${cls.id}`}
                        type="text"
                        value={cls.tcpPorts}
                        onChange={(e) => onUpdateTrafficClass(cls.id, { tcpPorts: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`cls-udp-${cls.id}`}
                        className="block text-xs font-medium text-slate-600 mb-1"
                      >
                        Port UDP Firewall Mangle
                      </label>
                      <input
                        id={`cls-udp-${cls.id}`}
                        type="text"
                        value={cls.udpPorts}
                        onChange={(e) => onUpdateTrafficClass(cls.id, { udpPorts: e.target.value })}
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`cls-dom-${cls.id}`}
                        className="block text-xs font-medium text-slate-600 mb-1"
                      >
                        Domain Address-List (pisahkan koma)
                      </label>
                      <input
                        id={`cls-dom-${cls.id}`}
                        type="text"
                        value={cls.domains.join(', ')}
                        onChange={(e) =>
                          onUpdateTrafficClass(cls.id, {
                            domains: e.target.value
                              .split(',')
                              .map((d) => d.trim())
                              .filter(Boolean),
                          })
                        }
                        placeholder="contoh: freefiremobile.com, garena.com"
                        className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Firewall NAT dari Mangle Pisah Trafik */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              3.2 Pengaturan Firewall NAT dari Mangle Pisah Trafik
            </h3>
            <p className="text-sm text-slate-600 mt-0.5">
              Menghubungkan tanda paket Upload Mangle (<span className="font-mono">pkt-ff-ul</span>, <span className="font-mono">pkt-sosmed-ul</span>, <span className="font-mono">pkt-browser-ul</span>) ke rule <span className="font-mono">srcnat masquerade</span> sebelum NAT umum PCC, serta opsi bypass <span className="font-mono">dstnat</span> untuk Free Fire.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums whitespace-nowrap">
            {trafficNat.filter((n) => n.enabled).length}/{trafficNat.length} Rule NAT Aktif
          </span>
        </div>

        {!queueTree.enabled ? (
          <p className="pt-4 text-sm text-amber-700">
            Aktifkan Queue Tree CoDel (Bagian 3.1) agar Mangle packet-mark dan rule NAT Pisah Trafik ikut dihasilkan di script RouterOS.
          </p>
        ) : (
          <div className="divide-y divide-slate-100">
            {trafficNat.map((rule) => (
              <div key={rule.id} className="py-5 first:pt-4 last:pb-1">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2.5">
                    {classIcon(rule.id)}
                    <div>
                      <h4 className="text-sm font-semibold text-slate-900">{rule.label}</h4>
                      <p className="text-xs font-mono text-slate-500">
                        chain=srcnat packet-mark={rule.packetMark}
                      </p>
                    </div>
                  </div>

                  <div
                    role="group"
                    aria-label={`Status ${rule.label}`}
                    className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-lg shrink-0 self-start sm:self-center"
                  >
                    <button
                      type="button"
                      onClick={() => onUpdateTrafficNat(rule.id, { enabled: true })}
                      aria-label={`Hidupkan ${rule.label}`}
                      aria-pressed={rule.enabled}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        rule.enabled
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Hidup
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateTrafficNat(rule.id, { enabled: false })}
                      aria-label={`Matikan ${rule.label}`}
                      aria-pressed={!rule.enabled}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        !rule.enabled
                          ? 'bg-slate-700 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Mati
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3 pl-6">
                  <div className="md:col-span-5">
                    <label
                      htmlFor={`nat-out-${rule.id}`}
                      className="block text-xs font-medium text-slate-600 mb-1"
                    >
                      Out-Interface Keluar (NAT)
                    </label>
                    <select
                      id={`nat-out-${rule.id}`}
                      value={rule.outInterface}
                      onChange={(e) =>
                        onUpdateTrafficNat(rule.id, {
                          outInterface: e.target.value as MangleTrafficNatRule['outInterface'],
                        })
                      }
                      className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                    >
                      <option value="WAN-LIST">WAN-LIST (Ikut PCC)</option>
                      {wans.map((wan) => (
                        <option key={wan.id} value={wan.id}>
                          {wan.id} — {wan.description}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-7">
                    <label
                      htmlFor={`nat-comment-${rule.id}`}
                      className="block text-xs font-medium text-slate-600 mb-1"
                    >
                      Komentar Firewall NAT
                    </label>
                    <input
                      id={`nat-comment-${rule.id}`}
                      type="text"
                      value={rule.comment}
                      onChange={(e) => onUpdateTrafficNat(rule.id, { comment: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                    />
                  </div>
                </div>

                {rule.id === 'freefire' && (
                  <label className="mt-3 pl-6 flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      id={`nat-bypass-${rule.id}`}
                      type="checkbox"
                      checked={rule.bypassDstNat}
                      onChange={(e) =>
                        onUpdateTrafficNat(rule.id, { bypassDstNat: e.target.checked })
                      }
                      className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-600"
                    />
                    <span>
                      Bypass <span className="font-mono">dstnat</span> untuk domain &amp; port UDP Free Fire (<span className="font-mono">place-before=0</span> agar paket game tidak dibelokkan NAT lain)
                    </span>
                  </label>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
