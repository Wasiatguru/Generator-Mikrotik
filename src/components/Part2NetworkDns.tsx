import React from 'react';
import { Check, Copy, Plus, Trash2 } from 'lucide-react';
import type {
  CustomDnsNatRule,
  DhcpServerConfig,
  DnsFirewallConfig,
  LocalIpConfig,
  LocalIpEntry,
  PccClassifier,
  PccRoutingConfig,
  WanInterfaceConfig,
  WanInterfaceId,
} from '../types/mikrotik';
import { parseCidr, suggestPoolRangeFromCidr } from '../utils/mikrotikGenerator';

interface Part2NetworkDnsProps {
  bridgeName: string;
  bridgeIpCidr: string;
  activeWanCount: number;
  wans: WanInterfaceConfig[];
  localIp: LocalIpConfig;
  dhcp: DhcpServerConfig;
  pcc: PccRoutingConfig;
  dnsFirewall: DnsFirewallConfig;
  dhcpClientScript: string;
  localIpScript: string;
  onChangeBridgeIp: (ipCidr: string, autoPoolRange?: string) => void;
  onUpdateLocalIp: (patch: Partial<LocalIpConfig>) => void;
  onAddLocalIpEntry: () => void;
  onUpdateLocalIpEntry: (id: string, patch: Partial<LocalIpEntry>) => void;
  onRemoveLocalIpEntry: (id: string) => void;
  onToggleWanDhcpClient: (id: WanInterfaceId, enabled: boolean) => void;
  onUpdateDhcp: (patch: Partial<DhcpServerConfig>) => void;
  onUpdatePcc: (patch: Partial<PccRoutingConfig>) => void;
  onUpdateDnsFirewall: (patch: Partial<DnsFirewallConfig>) => void;
  onUpdateCustomRule: (id: string, patch: Partial<CustomDnsNatRule>) => void;
  onAddCustomRule: () => void;
  onRemoveCustomRule: (id: string) => void;
}

const WAN_DHCP_LABELS: Record<WanInterfaceId, string> = {
  ether1: 'Port 1 (ether1)',
  ether2: 'Port 2 (ether2)',
  ether3: 'Port 3 (ether3)',
  wifi1: 'WiFi 1 (wifi1 · 5GHz)',
};

export const Part2NetworkDns: React.FC<Part2NetworkDnsProps> = ({
  bridgeName,
  bridgeIpCidr,
  activeWanCount,
  wans,
  localIp,
  dhcp,
  pcc,
  dnsFirewall,
  dhcpClientScript,
  localIpScript,
  onChangeBridgeIp,
  onUpdateLocalIp,
  onAddLocalIpEntry,
  onUpdateLocalIpEntry,
  onRemoveLocalIpEntry,
  onToggleWanDhcpClient,
  onUpdateDhcp,
  onUpdatePcc,
  onUpdateDnsFirewall,
  onUpdateCustomRule,
  onAddCustomRule,
  onRemoveCustomRule,
}) => {
  const [copiedDhcp, setCopiedDhcp] = React.useState(false);
  const [copiedLocal, setCopiedLocal] = React.useState(false);

  const activeDhcpClientCount = wans.filter(
    (w) => w.enabled && w.dhcpClientEnabled !== false,
  ).length;

  const copyText = async (text: string, onDone: (v: boolean) => void) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    onDone(true);
    window.setTimeout(() => onDone(false), 2000);
  };

  return (
    <div className="space-y-6">
      {/* DHCP Client Port 1, 2, 3 & WiFi 1 (Hidup / Mati) */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">
              Part 2. DHCP Client (Port 1, 2, 3 &amp; WiFi 1), IP Pool &amp; DHCP Server
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Atur tombol Hidup / Mati DHCP Client pada tiap interface penerima internet, alokasi IP client Bridge (<span className="font-mono">{bridgeIpCidr}</span>), dan pembaruan gateway otomatis.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums whitespace-nowrap">
            {activeDhcpClientCount}/{wans.length} DHCP Client Hidup
          </span>
        </div>

        {/* Per-port DHCP Client Hidup / Mati Controls */}
        <div className="py-5 border-b border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-semibold text-slate-800">
              Sakelar DHCP Client WAN (Port 1, Port 2, Port 3 &amp; WiFi 1)
            </h3>
            <button
              type="button"
              onClick={() => copyText(dhcpClientScript, setCopiedDhcp)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedDhcp ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  Tersalin
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  Salin Script DHCP Client
                </>
              )}
            </button>
          </div>

          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
            {wans.map((wan) => {
              const isDhcpOn = wan.dhcpClientEnabled !== false;
              const effectiveOn = wan.enabled && isDhcpOn;
              return (
                <div
                  key={wan.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 bg-white hover:bg-slate-50/70 transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {WAN_DHCP_LABELS[wan.id] || wan.portLabel}
                      </span>
                      <span className="text-xs text-slate-500 truncate">
                        · {wan.description}
                      </span>
                    </div>
                    <p className="text-xs font-mono text-slate-500 mt-0.5">
                      {!wan.enabled
                        ? 'Port WAN nonaktif di Part 1 (script otomatis disabled=yes)'
                        : effectiveOn
                          ? 'DHCP Client Hidup (disabled=no · ambil IP otomatis dari ISP)'
                          : `DHCP Client Mati (disabled=yes · pakai Static IP ${wan.staticIp})`}
                    </p>
                  </div>

                  <div
                    role="group"
                    aria-label={`Sakelar DHCP Client ${WAN_DHCP_LABELS[wan.id] || wan.portLabel}`}
                    className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-lg shrink-0 self-start sm:self-center"
                  >
                    <button
                      type="button"
                      onClick={() => onToggleWanDhcpClient(wan.id, true)}
                      aria-label={`Hidupkan DHCP Client ${WAN_DHCP_LABELS[wan.id] || wan.portLabel}`}
                      aria-pressed={isDhcpOn}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        isDhcpOn
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Hidup
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleWanDhcpClient(wan.id, false)}
                      aria-label={`Matikan DHCP Client ${WAN_DHCP_LABELS[wan.id] || wan.portLabel}`}
                      aria-pressed={!isDhcpOn}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        !isDhcpOn
                          ? 'bg-slate-700 text-white shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Mati
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-3 rounded-lg bg-slate-900 text-slate-100 p-3.5 overflow-x-auto">
            <div className="text-[11px] font-mono text-slate-400 mb-1.5">
              Terminal WinBox (langsung tempel untuk membuat DHCP Client Port 1, 2, 3 &amp; WiFi 1):
            </div>
            <pre
              data-testid="dhcp-client-only-script"
              className="text-xs font-mono leading-relaxed text-sky-200 whitespace-pre-wrap break-words"
            >
              {dhcpClientScript}
            </pre>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-4 py-5 border-b border-slate-100">
          <div className="lg:col-span-3">
            <label htmlFor="pool-name" className="block text-xs font-medium text-slate-600 mb-1">
              Nama IP Pool
            </label>
            <input
              id="pool-name"
              type="text"
              value={dhcp.poolName}
              onChange={(e) => onUpdateDhcp({ poolName: e.target.value })}
              className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>

          <div className="lg:col-span-4">
            <label htmlFor="pool-range" className="block text-xs font-medium text-slate-600 mb-1">
              Rentang IP Pool
            </label>
            <input
              id="pool-range"
              type="text"
              value={dhcp.poolRange}
              onChange={(e) => onUpdateDhcp({ poolRange: e.target.value })}
              className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="dhcp-server-name" className="block text-xs font-medium text-slate-600 mb-1">
              Nama DHCP Server
            </label>
            <input
              id="dhcp-server-name"
              type="text"
              value={dhcp.serverName}
              onChange={(e) => onUpdateDhcp({ serverName: e.target.value })}
              className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>

          <div className="lg:col-span-2">
            <label htmlFor="dhcp-lease" className="block text-xs font-medium text-slate-600 mb-1">
              Lease Time
            </label>
            <input
              id="dhcp-lease"
              type="text"
              value={dhcp.leaseTime}
              onChange={(e) => onUpdateDhcp({ leaseTime: e.target.value })}
              placeholder="1d"
              className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>
        </div>

        <div className="pt-4 flex items-start gap-3">
          <input
            id="auto-gw-script"
            type="checkbox"
            checked={dhcp.autoUpdateGatewayScript}
            onChange={(e) => onUpdateDhcp({ autoUpdateGatewayScript: e.target.checked })}
            className="mt-1 h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-600 cursor-pointer"
          />
          <div>
            <label htmlFor="auto-gw-script" className="text-sm font-medium text-slate-900 cursor-pointer">
              Sertakan Script Auto-Update Gateway pada DHCP Client WAN
            </label>
            <p className="text-xs text-slate-500 mt-0.5">
              Saat modem ISP memperbarui IP gateway dinamis, script lease otomatis memperbarui entri{' '}
              <span className="font-mono">/ip route</span> pada tabel <span className="font-mono">to-wanX</span> dan failover.
            </p>
          </div>
        </div>
      </section>

      {/* IP Local (/ip address & Daftar Subnet LOCAL-IP Bypass PCC) */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              2.1 Pengaturan IP Local (<span className="font-mono">/ip address</span> &amp; Bypass <span className="font-mono">LOCAL-IP</span>)
            </h3>
            <p className="text-sm text-slate-600 mt-0.5">
              Atur IP Gateway lokal pada Bridge, tambahkan IP Local cadangan/LAN, dan tentukan subnet <span className="font-mono">LOCAL-IP</span> agar trafik lokal tidak dibelokkan PCC.
            </p>
          </div>
          <button
            type="button"
            onClick={() => copyText(localIpScript, setCopiedLocal)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copiedLocal ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                Tersalin
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                Salin Script IP Local
              </>
            )}
          </button>
        </div>

        {/* Primary Local IP (Bridge Gateway) & LOCAL-IP Bypass */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 py-5 border-b border-slate-100">
          <div className="md:col-span-4">
            <label htmlFor="local-primary-ip" className="block text-xs font-medium text-slate-600 mb-1">
              IP Local Utama Bridge ({bridgeName})
            </label>
            <input
              id="local-primary-ip"
              type="text"
              value={bridgeIpCidr}
              onChange={(e) => {
                const next = e.target.value;
                const parsed = parseCidr(next);
                onChangeBridgeIp(next, parsed.valid ? suggestPoolRangeFromCidr(next) : undefined);
              }}
              placeholder="10.0.10.1/24"
              className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>

          <div className="md:col-span-8">
            <label htmlFor="local-subnets-list" className="block text-xs font-medium text-slate-600 mb-1">
              Daftar Subnet LOCAL-IP Bypass PCC (pisahkan koma)
            </label>
            <input
              id="local-subnets-list"
              type="text"
              value={localIp.localSubnets.join(', ')}
              onChange={(e) =>
                onUpdateLocalIp({
                  localSubnets: e.target.value
                    .split(',')
                    .map((s) => s.trim())
                    .filter(Boolean),
                })
              }
              disabled={!localIp.bypassLocalPcc}
              placeholder="10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16"
              className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 disabled:bg-slate-100"
            />
          </div>

          <div className="md:col-span-12 flex items-center gap-2.5">
            <input
              id="local-bypass-pcc"
              type="checkbox"
              checked={localIp.bypassLocalPcc}
              onChange={(e) => onUpdateLocalIp({ bypassLocalPcc: e.target.checked })}
              className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-600 cursor-pointer"
            />
            <label htmlFor="local-bypass-pcc" className="text-sm text-slate-700 cursor-pointer">
              Bypass Mangle PCC untuk seluruh subnet <span className="font-mono">LOCAL-IP</span> agar akses ke router, modem ISP, dan perangkat LAN lokal selalu lancar
            </label>
          </div>
        </div>

        {/* Extra Local IPs */}
        <div className="py-5 border-b border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h4 className="text-sm font-semibold text-slate-800">
              IP Address Local Tambahan (<span className="font-mono">/ip address</span>)
            </h4>
            <button
              type="button"
              onClick={onAddLocalIpEntry}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Tambah IP Local
            </button>
          </div>

          {localIp.extraAddresses.length === 0 ? (
            <p className="text-xs text-slate-500">
              Belum ada IP Local tambahan. Klik Tambah IP Local bila memerlukan IP LAN cadangan atau manajemen.
            </p>
          ) : (
            <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
              {localIp.extraAddresses.map((entry) => (
                <div
                  key={entry.id}
                  className="p-3.5 bg-white grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
                >
                  <div className="md:col-span-3">
                    <label
                      htmlFor={`local-cidr-${entry.id}`}
                      className="block text-xs font-medium text-slate-600 mb-1"
                    >
                      IP Local (CIDR)
                    </label>
                    <input
                      id={`local-cidr-${entry.id}`}
                      type="text"
                      value={entry.addressCidr}
                      onChange={(e) =>
                        onUpdateLocalIpEntry(entry.id, { addressCidr: e.target.value })
                      }
                      placeholder="192.168.88.1/24"
                      className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                    />
                  </div>

                  <div className="md:col-span-3">
                    <label
                      htmlFor={`local-iface-${entry.id}`}
                      className="block text-xs font-medium text-slate-600 mb-1"
                    >
                      Interface
                    </label>
                    <select
                      id={`local-iface-${entry.id}`}
                      value={entry.interfaceName}
                      onChange={(e) =>
                        onUpdateLocalIpEntry(entry.id, { interfaceName: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                    >
                      <option value={bridgeName}>{bridgeName}</option>
                      <option value="ether4">ether4 (LAN 4)</option>
                      <option value="ether5">ether5 (LAN 5)</option>
                      <option value="wifi2">wifi2 (WiFi 2.4GHz)</option>
                    </select>
                  </div>

                  <div className="md:col-span-3">
                    <label
                      htmlFor={`local-comment-${entry.id}`}
                      className="block text-xs font-medium text-slate-600 mb-1"
                    >
                      Komentar
                    </label>
                    <input
                      id={`local-comment-${entry.id}`}
                      type="text"
                      value={entry.comment}
                      onChange={(e) =>
                        onUpdateLocalIpEntry(entry.id, { comment: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
                    />
                  </div>

                  <div className="md:col-span-3 flex items-center justify-between md:justify-end gap-2">
                    <div
                      role="group"
                      aria-label={`Status IP Local ${entry.addressCidr}`}
                      className="inline-flex items-center p-0.5 bg-slate-100 border border-slate-200 rounded-lg"
                    >
                      <button
                        type="button"
                        onClick={() => onUpdateLocalIpEntry(entry.id, { enabled: true })}
                        aria-label={`Hidupkan IP Local ${entry.addressCidr}`}
                        aria-pressed={entry.enabled}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                          entry.enabled
                            ? 'bg-emerald-600 text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Hidup
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateLocalIpEntry(entry.id, { enabled: false })}
                        aria-label={`Matikan IP Local ${entry.addressCidr}`}
                        aria-pressed={!entry.enabled}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                          !entry.enabled
                            ? 'bg-slate-700 text-white shadow-xs'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        Mati
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => onRemoveLocalIpEntry(entry.id)}
                      aria-label={`Hapus IP Local ${entry.addressCidr}`}
                      className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="pt-4">
          <div className="rounded-lg bg-slate-900 text-slate-100 p-3.5 overflow-x-auto">
            <div className="text-[11px] font-mono text-slate-400 mb-1.5">
              Terminal WinBox (langsung tempel untuk membuat IP Address Local &amp; LOCAL-IP):
            </div>
            <pre
              data-testid="local-ip-only-script"
              className="text-xs font-mono leading-relaxed text-emerald-200 whitespace-pre-wrap break-words"
            >
              {localIpScript}
            </pre>
          </div>
        </div>
      </section>

      {/* Route (ROOT) & PCC Load Balancing */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              2.2 Pengaturan Route (ROOT) &amp; Metode PCC
            </h3>
            <p className="text-sm text-slate-600 mt-0.5">
              Konfigurasi algoritma Per-Connection Classifier dan mekanisme pengecekan gateway failover.
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 tabular-nums">
            {activeWanCount} WAN terdaftar di Routing Table FIB
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 py-5 border-b border-slate-100">
          <div>
            <label htmlFor="pcc-classifier" className="block text-xs font-medium text-slate-600 mb-1">
              Klasifikasi PCC (Classifier)
            </label>
            <select
              id="pcc-classifier"
              value={pcc.classifier}
              onChange={(e) => onUpdatePcc({ classifier: e.target.value as PccClassifier })}
              className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            >
              <option value="both-addresses-and-ports">both-addresses-and-ports (Seimbang)</option>
              <option value="both-addresses">both-addresses (Stabil HTTPS/Game)</option>
              <option value="src-address">src-address (Per Client IP)</option>
              <option value="src-address-and-port">src-address-and-port</option>
            </select>
          </div>

          <div>
            <label htmlFor="pcc-check-gw" className="block text-xs font-medium text-slate-600 mb-1">
              Check Gateway Route
            </label>
            <select
              id="pcc-check-gw"
              value={pcc.checkGateway}
              onChange={(e) =>
                onUpdatePcc({ checkGateway: e.target.value as PccRoutingConfig['checkGateway'] })
              }
              className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            >
              <option value="ping">ping (Rekomendasi)</option>
              <option value="arp">arp</option>
              <option value="none">Nonaktif</option>
            </select>
          </div>

          <div>
            <label htmlFor="pcc-probe" className="block text-xs font-medium text-slate-600 mb-1">
              Host Probe Failover
            </label>
            <input
              id="pcc-probe"
              type="text"
              value={pcc.dnsProbeHost}
              onChange={(e) => onUpdatePcc({ dnsProbeHost: e.target.value })}
              disabled={!pcc.recursiveFailover}
              className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600 disabled:bg-slate-100"
            />
          </div>
        </div>

        <div className="pt-4 flex items-center gap-3">
          <input
            id="pcc-recursive"
            type="checkbox"
            checked={pcc.recursiveFailover}
            onChange={(e) => onUpdatePcc({ recursiveFailover: e.target.checked })}
            className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-600 cursor-pointer"
          />
          <label htmlFor="pcc-recursive" className="text-sm text-slate-700 cursor-pointer">
            Aktifkan rute probe /32 untuk deteksi putus koneksi internet di balik modem ISP
          </label>
        </div>
      </section>

      {/* DNS & OpenDNS Port 443 Redirect (NAT dst-nat) + Custom Rule Sets */}
      <section className="bg-white border border-slate-200 rounded-xl p-6">
        <div className="pb-4 border-b border-slate-100">
          <h3 className="text-base font-semibold text-slate-900">
            2.3 Pengaturan DNS &amp; Redirect OpenDNS ke Port 443 (Custom Rule Sets)
          </h3>
          <p className="text-sm text-slate-600 mt-0.5">
            Mengarahkan traffic DNS port <span className="font-mono">53</span> dari Hotspot ke IP OpenDNS (<span className="font-mono">208.67.222.222</span> &amp; <span className="font-mono">208.67.220.220</span>) pada <span className="font-mono">to-ports=443</span> menggunakan aturan NAT <span className="font-mono">dst-nat</span>.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 py-5 border-b border-slate-100">
          <div>
            <label htmlFor="opendns-primary" className="block text-xs font-medium text-slate-600 mb-1">
              OpenDNS Primary IP
            </label>
            <input
              id="opendns-primary"
              type="text"
              value={dnsFirewall.primaryOpenDns}
              onChange={(e) => onUpdateDnsFirewall({ primaryOpenDns: e.target.value })}
              className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>

          <div>
            <label htmlFor="opendns-secondary" className="block text-xs font-medium text-slate-600 mb-1">
              OpenDNS Secondary IP
            </label>
            <input
              id="opendns-secondary"
              type="text"
              value={dnsFirewall.secondaryOpenDns}
              onChange={(e) => onUpdateDnsFirewall({ secondaryOpenDns: e.target.value })}
              className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>

          <div>
            <label htmlFor="opendns-port" className="block text-xs font-medium text-slate-600 mb-1">
              Target Redirect Port (to-ports)
            </label>
            <input
              id="opendns-port"
              type="text"
              value={dnsFirewall.targetPort}
              onChange={(e) => onUpdateDnsFirewall({ targetPort: e.target.value })}
              className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>

          <div>
            <label htmlFor="dns-cache" className="block text-xs font-medium text-slate-600 mb-1">
              DNS Cache Size (KiB)
            </label>
            <input
              id="dns-cache"
              type="number"
              min={512}
              max={32768}
              step={512}
              value={dnsFirewall.cacheSizeKib}
              onChange={(e) =>
                onUpdateDnsFirewall({ cacheSizeKib: Math.max(512, Number(e.target.value)) })
              }
              className="w-full px-3 py-1.5 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-600"
            />
          </div>
        </div>

        {/* Custom Rule Sets Table */}
        <div className="py-5 border-b border-slate-100">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h4 className="text-sm font-semibold text-slate-800">
              Custom Rule Sets NAT Redirect DNS (dst-nat)
            </h4>
            <button
              type="button"
              onClick={onAddCustomRule}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-sky-700 bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              Tambah Rule NAT
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Aktif</th>
                  <th className="py-2 pr-3 font-medium">Protokol</th>
                  <th className="py-2 pr-3 font-medium">Dst Port</th>
                  <th className="py-2 pr-3 font-medium">To OpenDNS IP</th>
                  <th className="py-2 pr-3 font-medium">To Ports</th>
                  <th className="py-2 pr-3 font-medium">Src Address-List</th>
                  <th className="py-2 pr-3 font-medium">Komentar Rule</th>
                  <th className="py-2 text-right font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dnsFirewall.customRules.map((rule) => (
                  <tr key={rule.id} className="hover:bg-slate-50/70">
                    <td className="py-2 pr-3">
                      <input
                        aria-label={`Aktifkan rule ${rule.comment}`}
                        type="checkbox"
                        checked={rule.enabled}
                        onChange={(e) => onUpdateCustomRule(rule.id, { enabled: e.target.checked })}
                        className="h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-600 cursor-pointer"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <select
                        aria-label={`Protokol rule ${rule.comment}`}
                        value={rule.protocol}
                        onChange={(e) =>
                          onUpdateCustomRule(rule.id, {
                            protocol: e.target.value as 'udp' | 'tcp',
                          })
                        }
                        className="px-2 py-1 font-mono bg-white border border-slate-300 rounded"
                      >
                        <option value="udp">udp</option>
                        <option value="tcp">tcp</option>
                      </select>
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        aria-label={`Dst port rule ${rule.comment}`}
                        type="text"
                        value={rule.dstPort}
                        onChange={(e) => onUpdateCustomRule(rule.id, { dstPort: e.target.value })}
                        className="w-14 px-2 py-1 font-mono bg-white border border-slate-300 rounded"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        aria-label={`To addresses rule ${rule.comment}`}
                        type="text"
                        value={rule.toAddresses}
                        onChange={(e) =>
                          onUpdateCustomRule(rule.id, { toAddresses: e.target.value })
                        }
                        className="w-32 px-2 py-1 font-mono bg-white border border-slate-300 rounded"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        aria-label={`To ports rule ${rule.comment}`}
                        type="text"
                        value={rule.toPorts}
                        onChange={(e) => onUpdateCustomRule(rule.id, { toPorts: e.target.value })}
                        className="w-16 px-2 py-1 font-mono bg-white border border-slate-300 rounded"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        aria-label={`Source address list rule ${rule.comment}`}
                        type="text"
                        value={rule.srcAddressList}
                        onChange={(e) =>
                          onUpdateCustomRule(rule.id, { srcAddressList: e.target.value })
                        }
                        placeholder="(semua)"
                        className="w-32 px-2 py-1 font-mono bg-white border border-slate-300 rounded"
                      />
                    </td>
                    <td className="py-2 pr-3">
                      <input
                        aria-label={`Komentar rule ${rule.comment}`}
                        type="text"
                        value={rule.comment}
                        onChange={(e) => onUpdateCustomRule(rule.id, { comment: e.target.value })}
                        className="w-48 px-2 py-1 bg-white border border-slate-300 rounded"
                      />
                    </td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() => onRemoveCustomRule(rule.id)}
                        aria-label={`Hapus rule ${rule.comment}`}
                        className="p-1.5 text-slate-400 hover:text-red-600 rounded transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Firewall Protection Options */}
        <div className="pt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={dnsFirewall.blockExternalDnsBypass}
              onChange={(e) =>
                onUpdateDnsFirewall({ blockExternalDnsBypass: e.target.checked })
              }
              className="mt-1 h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-600"
            />
            <span>Blokir port 53 masuk dari WAN (cegah Open DNS Resolver abuse)</span>
          </label>
          <label className="flex items-start gap-2.5 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={dnsFirewall.disableFasttrackForQos}
              onChange={(e) =>
                onUpdateDnsFirewall({ disableFasttrackForQos: e.target.checked })
              }
              className="mt-1 h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-600"
            />
            <span>Nonaktifkan FastTrack agar PCC Mangle &amp; Queue Tree CoDel berjalan penuh</span>
          </label>
        </div>
      </section>
    </div>
  );
};
