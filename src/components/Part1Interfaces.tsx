import React from 'react';
import { Eye, EyeOff, Network, Radio, Router, ShieldCheck, Wifi } from 'lucide-react';
import type {
  BridgeConfig,
  LanPortConfig,
  WanInterfaceConfig,
  WifiAuthType,
} from '../types/mikrotik';
import { suggestPoolRangeFromCidr } from '../utils/mikrotikGenerator';

interface Part1InterfacesProps {
  routerIdentity: string;
  wans: WanInterfaceConfig[];
  bridge: BridgeConfig;
  onChangeIdentity: (identity: string) => void;
  onUpdateWan: (id: WanInterfaceConfig['id'], patch: Partial<WanInterfaceConfig>) => void;
  onUpdateBridge: (patch: Partial<BridgeConfig>, autoPoolRange?: string) => void;
  onUpdateLanPort: (id: LanPortConfig['id'], patch: Partial<LanPortConfig>) => void;
}

export const Part1Interfaces: React.FC<Part1InterfacesProps> = ({
  routerIdentity,
  wans,
  bridge,
  onChangeIdentity,
  onUpdateWan,
  onUpdateBridge,
  onUpdateLanPort,
}) => {
  const [showWifiPass, setShowWifiPass] = React.useState(false);

  const activeWanCount = wans.filter((w) => w.enabled).length;
  const activeBridgeCount = bridge.lanPorts.filter((p) => p.enabled).length;

  return (
    <div className="space-y-6">
      {/* Hardware Port Overview & Identity */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Part 1. Pemetaan Port hAP ax² &amp; Interface WAN / Bridge
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Pilih dan isi interface penerima internet (LAN 1, LAN 2, LAN 3, WiFi 1 5GHz) serta port penyalur Hotspot (LAN 4, LAN 5) pada Bridge.
            </p>
          </div>
          <div className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
            <span>{activeWanCount} WAN Aktif</span>
            <span aria-hidden="true" className="mx-2">·</span>
            <span>{activeBridgeCount} Port Bridge</span>
          </div>
        </div>

        {/* Visual Port Topology Strip for MikroTik hAP ax2 */}
        <div className="py-5 border-b border-slate-100">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs font-medium text-slate-500">
              Peta Fisik Perangkat MikroTik hAP ax² (C52iG-5HaxD2HaxD)
            </span>
            <span className="text-xs text-slate-500 font-mono">RouterOS v7</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
            {wans.map((wan) => (
              <button
                key={wan.id}
                type="button"
                onClick={() => onUpdateWan(wan.id, { enabled: !wan.enabled })}
                aria-pressed={wan.enabled}
                className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                  wan.enabled
                    ? 'bg-sky-50/70 border-sky-300 text-slate-900'
                    : 'bg-slate-50 border-slate-200 text-slate-400'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="text-xs font-mono font-semibold">{wan.id}</span>
                  {wan.isWifi ? (
                    <Wifi className="w-3.5 h-3.5 text-sky-700" aria-hidden="true" />
                  ) : (
                    <Network className="w-3.5 h-3.5 text-sky-700" aria-hidden="true" />
                  )}
                </div>
                <div className="text-xs font-medium truncate">
                  {wan.portLabel.replace(/\s*\([^)]*\)/, '')}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {wan.enabled ? 'WAN PCC Aktif' : 'Nonaktif'}
                </div>
              </button>
            ))}

            {bridge.lanPorts.map((port) => (
              <button
                key={port.id}
                type="button"
                onClick={() => onUpdateLanPort(port.id, { enabled: !port.enabled })}
                aria-pressed={port.enabled}
                className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                  port.enabled
                    ? 'bg-emerald-50/70 border-emerald-300 text-slate-900'
                    : 'bg-slate-50 border-slate-200 text-slate-400'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className="text-xs font-mono font-semibold">{port.id}</span>
                  {port.isWifiAp ? (
                    <Radio className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  ) : (
                    <Router className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                  )}
                </div>
                <div className="text-xs font-medium truncate">
                  {port.portLabel.replace(/\s*\([^)]*\)/, '')}
                </div>
                <div className="text-[11px] text-slate-500 mt-0.5">
                  {port.enabled ? 'Bridge Hotspot' : 'Nonaktif'}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Router System Identity */}
        <div className="pt-5 grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="router-identity" className="block text-sm font-medium text-slate-700 mb-1.5">
              Identitas Router (/system identity)
            </label>
            <input
              id="router-identity"
              type="text"
              value={routerIdentity}
              onChange={(e) => onChangeIdentity(e.target.value)}
              placeholder="hAP-ax2-PCC-Hotspot"
              className="w-full px-3.5 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 focus:border-sky-600"
            />
          </div>
          <div className="flex items-end">
            <p className="text-xs text-slate-500 leading-relaxed">
              Klik kotak port di atas atau gunakan sakelar di bawah untuk mengaktifkan/menonaktifkan port WAN maupun port Bridge Hotspot.
            </p>
          </div>
        </div>
      </section>

      {/* WAN Interfaces (LAN 1, LAN 2, LAN 3, WiFi 1 5GHz) */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="pb-4 border-b border-slate-100">
          <h3 className="text-base font-semibold text-slate-900">
            1.1 Penerima Paket Internet (WAN Load Balancing PCC)
          </h3>
          <p className="text-sm text-slate-600 mt-0.5">
            Atur mode DHCP Client / Static, bobot rasio PCC, serta SSID dan Security WiFi 1 (5GHz).
          </p>
        </div>

        <div className="divide-y divide-slate-100">
          {wans.map((wan) => (
            <div key={wan.id} className="py-5 first:pt-4 last:pb-1">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-3">
                  <input
                    id={`wan-enable-${wan.id}`}
                    type="checkbox"
                    checked={wan.enabled}
                    onChange={(e) => onUpdateWan(wan.id, { enabled: e.target.checked })}
                    className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-600 cursor-pointer"
                  />
                  <label
                    htmlFor={`wan-enable-${wan.id}`}
                    className="text-sm font-semibold text-slate-900 cursor-pointer"
                  >
                    {wan.portLabel}
                  </label>
                  <span className="text-xs text-slate-500">
                    · {wan.isWifi ? 'Station 5GHz' : 'Ethernet Gigabit'}
                  </span>
                </div>

                <div className="text-xs font-mono text-slate-500 tabular-nums">
                  Status: {wan.enabled ? 'Aktif di PCC' : 'Nonaktif'}
                </div>
              </div>

              {wan.enabled && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pl-7">
                  <div>
                    <label
                      htmlFor={`wan-desc-${wan.id}`}
                      className="block text-xs font-medium text-slate-600 mb-1"
                    >
                      Label / Komentar ISP
                    </label>
                    <input
                      id={`wan-desc-${wan.id}`}
                      type="text"
                      value={wan.description}
                      onChange={(e) => onUpdateWan(wan.id, { description: e.target.value })}
                      className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor={`wan-mode-${wan.id}`}
                      className="block text-xs font-medium text-slate-600 mb-1"
                    >
                      Metode IP WAN
                    </label>
                    <select
                      id={`wan-mode-${wan.id}`}
                      value={wan.mode}
                      onChange={(e) =>
                        onUpdateWan(wan.id, { mode: e.target.value as WanInterfaceConfig['mode'] })
                      }
                      className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                    >
                      <option value="dhcp-client">DHCP Client</option>
                      <option value="static">Static IP</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor={`wan-gw-${wan.id}`}
                      className="block text-xs font-medium text-slate-600 mb-1"
                    >
                      Gateway Route / Fallback
                    </label>
                    <input
                      id={`wan-gw-${wan.id}`}
                      type="text"
                      value={wan.gatewayIp}
                      onChange={(e) => onUpdateWan(wan.id, { gatewayIp: e.target.value })}
                      placeholder="192.168.1.1"
                      className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label
                        htmlFor={`wan-weight-${wan.id}`}
                        className="block text-xs font-medium text-slate-600 mb-1"
                      >
                        Bobot PCC
                      </label>
                      <select
                        id={`wan-weight-${wan.id}`}
                        value={wan.weight}
                        onChange={(e) => onUpdateWan(wan.id, { weight: Number(e.target.value) })}
                        className="w-full px-2.5 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                      >
                        <option value={1}>1x</option>
                        <option value={2}>2x</option>
                        <option value={3}>3x</option>
                        <option value={4}>4x</option>
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor={`wan-bw-${wan.id}`}
                        className="block text-xs font-medium text-slate-600 mb-1"
                      >
                        Max (Mbps)
                      </label>
                      <input
                        id={`wan-bw-${wan.id}`}
                        type="number"
                        min={5}
                        max={1000}
                        value={wan.maxBandwidthMbps}
                        onChange={(e) =>
                          onUpdateWan(wan.id, { maxBandwidthMbps: Math.max(1, Number(e.target.value)) })
                        }
                        className="w-full px-2.5 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                      />
                    </div>
                  </div>

                  {wan.mode === 'static' && (
                    <div className="sm:col-span-2">
                      <label
                        htmlFor={`wan-static-ip-${wan.id}`}
                        className="block text-xs font-medium text-slate-600 mb-1"
                      >
                        Static IP Address (CIDR)
                      </label>
                      <input
                        id={`wan-static-ip-${wan.id}`}
                        type="text"
                        value={wan.staticIp}
                        onChange={(e) => onUpdateWan(wan.id, { staticIp: e.target.value })}
                        placeholder="192.168.1.2/24"
                        className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                      />
                    </div>
                  )}

                  {/* Kolom Pengaturan Manual SSID & Security untuk WiFi 1 5GHz */}
                  {wan.isWifi && (
                    <div className="sm:col-span-2 lg:col-span-4 mt-1 pt-4 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div>
                        <label
                          htmlFor="wifi1-ssid"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          SSID WiFi 1 (5GHz Target ISP)
                        </label>
                        <input
                          id="wifi1-ssid"
                          type="text"
                          value={wan.ssid || ''}
                          onChange={(e) => onUpdateWan(wan.id, { ssid: e.target.value })}
                          placeholder="Nama SSID 5GHz Upstream"
                          className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="wifi1-security"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Protokol Security WiFi 1
                        </label>
                        <select
                          id="wifi1-security"
                          value={wan.securityType || 'wpa2-psk,wpa3-psk'}
                          onChange={(e) =>
                            onUpdateWan(wan.id, { securityType: e.target.value as WifiAuthType })
                          }
                          className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                        >
                          <option value="wpa2-psk,wpa3-psk">WPA2 / WPA3 PSK</option>
                          <option value="wpa2-psk">WPA2 PSK</option>
                          <option value="wpa3-psk">WPA3 PSK</option>
                          <option value="open">Tanpa Password (Open)</option>
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="wifi1-passphrase"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Password / Passphrase Security
                        </label>
                        <div className="relative">
                          <input
                            id="wifi1-passphrase"
                            type={showWifiPass ? 'text' : 'password'}
                            disabled={wan.securityType === 'open'}
                            value={wan.passphrase || ''}
                            onChange={(e) => onUpdateWan(wan.id, { passphrase: e.target.value })}
                            placeholder={wan.securityType === 'open' ? 'Open Network' : 'Minimal 8 karakter'}
                            className="w-full pl-3 pr-9 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 disabled:bg-slate-100 disabled:text-slate-400"
                          />
                          <button
                            type="button"
                            onClick={() => setShowWifiPass((s) => !s)}
                            aria-label={showWifiPass ? 'Sembunyikan password WiFi 1' : 'Tampilkan password WiFi 1'}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800 cursor-pointer"
                          >
                            {showWifiPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </section>

      {/* Bridge & Penyalur Hotspot (LAN 4 & LAN 5) */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              1.2 Bridge &amp; Penyalur Hotspot (LAN 4 &amp; LAN 5)
            </h3>
            <p className="text-sm text-slate-600 mt-0.5">
              Menggabungkan port penyalur hotspot ke dalam satu interface Bridge dengan IP default{' '}
              <span className="font-mono text-slate-800">10.0.10.1/24</span>.
            </p>
          </div>
          <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 py-5 border-b border-slate-100">
          <div>
            <label htmlFor="bridge-name" className="block text-xs font-medium text-slate-600 mb-1">
              Nama Interface Bridge
            </label>
            <input
              id="bridge-name"
              type="text"
              value={bridge.name}
              onChange={(e) => onUpdateBridge({ name: e.target.value })}
              className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>

          <div>
            <label htmlFor="bridge-ip" className="block text-xs font-medium text-slate-600 mb-1">
              IP Address Bridge (CIDR)
            </label>
            <input
              id="bridge-ip"
              type="text"
              value={bridge.ipCidr}
              onChange={(e) => {
                const nextIp = e.target.value;
                onUpdateBridge({ ipCidr: nextIp }, suggestPoolRangeFromCidr(nextIp));
              }}
              placeholder="10.0.10.1/24"
              className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>

          <div>
            <label htmlFor="bridge-arp" className="block text-xs font-medium text-slate-600 mb-1">
              Mode ARP Bridge
            </label>
            <select
              id="bridge-arp"
              value={bridge.arpMode}
              onChange={(e) =>
                onUpdateBridge({ arpMode: e.target.value as BridgeConfig['arpMode'] })
              }
              className="w-full px-3 py-1.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            >
              <option value="enabled">enabled (Standar Hotspot)</option>
              <option value="reply-only">reply-only (Anti ARP Spoofing)</option>
            </select>
          </div>
        </div>

        <div className="pt-4 space-y-3">
          {bridge.lanPorts.map((port) => (
            <div
              key={port.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-2.5 border-b last:border-b-0 border-slate-100"
            >
              <div className="flex items-center gap-3">
                <input
                  id={`lan-enable-${port.id}`}
                  type="checkbox"
                  checked={port.enabled}
                  onChange={(e) => onUpdateLanPort(port.id, { enabled: e.target.checked })}
                  className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-600 cursor-pointer"
                />
                <div>
                  <label
                    htmlFor={`lan-enable-${port.id}`}
                    className="text-sm font-medium text-slate-900 cursor-pointer"
                  >
                    {port.portLabel}
                  </label>
                  <p className="text-xs text-slate-500">{port.description}</p>
                </div>
              </div>

              {port.isWifiAp && port.enabled && (
                <div className="flex flex-wrap items-center gap-2 pl-7 sm:pl-0">
                  <input
                    aria-label="SSID WiFi 2 Hotspot AP"
                    type="text"
                    value={port.apSsid || ''}
                    onChange={(e) => onUpdateLanPort(port.id, { apSsid: e.target.value })}
                    placeholder="SSID Hotspot 2.4GHz"
                    className="px-2.5 py-1 text-xs font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                  <input
                    aria-label="Password WiFi 2 Hotspot AP"
                    type="text"
                    value={port.apSecurityPassphrase || ''}
                    onChange={(e) =>
                      onUpdateLanPort(port.id, { apSecurityPassphrase: e.target.value })
                    }
                    placeholder="Kosong = Open Hotspot"
                    className="px-2.5 py-1 text-xs font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-sky-600"
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
