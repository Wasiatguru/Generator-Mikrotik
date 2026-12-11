import React from 'react';
import { RotateCcw } from 'lucide-react';
import { Part1Interfaces } from './components/Part1Interfaces';
import { Part2NetworkDns } from './components/Part2NetworkDns';
import { Part3HotspotQueue } from './components/Part3HotspotQueue';
import { RealtimeMonitor } from './components/RealtimeMonitor';
import { ScriptPreviewPanel } from './components/ScriptPreviewPanel';
import type {
  BridgeConfig,
  CodelParams,
  CustomDnsNatRule,
  DhcpServerConfig,
  DnsFirewallConfig,
  HotspotConfig,
  LanPortConfig,
  LocalIpConfig,
  LocalIpEntry,
  MangleTrafficNatRule,
  MikrotikConfig,
  PccRoutingConfig,
  QueueTreeConfig,
  TrafficClassConfig,
  WanInterfaceConfig,
  WanInterfaceId,
} from './types/mikrotik';
import { DEFAULT_MIKROTIK_CONFIG } from './utils/mikrotikDefaults';
import {
  generateDhcpClientScript,
  generateFullMikrotikConfig,
  generateLocalIpScript,
} from './utils/mikrotikGenerator';
import { runLabAudit } from './utils/labAuditor';

type ActiveSection = 'part1' | 'part2' | 'part3' | 'monitor';

const STORAGE_KEY = 'mikrotik-hap-ax2-pcc-config-v1';

function loadInitialConfig(): MikrotikConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_MIKROTIK_CONFIG;
    const parsed = JSON.parse(raw) as MikrotikConfig;
    if (!parsed?.part1?.wans || !parsed?.part2?.dnsFirewall || !parsed?.part3?.queueTree) {
      return DEFAULT_MIKROTIK_CONFIG;
    }
    return {
      ...parsed,
      part1: {
        ...parsed.part1,
        wans: parsed.part1.wans.map((wan) => ({
          ...wan,
          dhcpClientEnabled: wan.dhcpClientEnabled ?? wan.mode === 'dhcp-client',
        })),
      },
      part2: {
        ...parsed.part2,
        localIp: parsed.part2.localIp ?? DEFAULT_MIKROTIK_CONFIG.part2.localIp,
      },
      part3: {
        ...parsed.part3,
        trafficNat:
          Array.isArray(parsed.part3.trafficNat) && parsed.part3.trafficNat.length > 0
            ? parsed.part3.trafficNat
            : DEFAULT_MIKROTIK_CONFIG.part3.trafficNat,
      },
    };
  } catch {
    return DEFAULT_MIKROTIK_CONFIG;
  }
}

export default function App() {
  const [config, setConfig] = React.useState<MikrotikConfig>(loadInitialConfig);
  const [activeTab, setActiveTab] = React.useState<ActiveSection>('part1');

  React.useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage quota errors
    }
  }, [config]);

  const generated = React.useMemo(() => generateFullMikrotikConfig(config), [config]);
  const dhcpClientScript = React.useMemo(() => generateDhcpClientScript(config), [config]);
  const localIpScript = React.useMemo(() => generateLocalIpScript(config), [config]);
  const labReport = React.useMemo(
    () => runLabAudit(config, generated),
    [config, generated],
  );

  const handleDownloadRsc = () => {
    const blob = new Blob([generated.fullScript], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const safeName = (config.routerIdentity || 'hap-ax2-pcc').replace(/[^a-zA-Z0-9_-]/g, '_');
    link.href = url;
    link.download = `${safeName}.rsc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleResetDefault = () => {
    setConfig(DEFAULT_MIKROTIK_CONFIG);
  };

  const handleUpdateWan = (
    id: WanInterfaceConfig['id'],
    patch: Partial<WanInterfaceConfig>,
  ) => {
    const syncedPatch: Partial<WanInterfaceConfig> = { ...patch };
    if (patch.mode !== undefined && patch.dhcpClientEnabled === undefined) {
      syncedPatch.dhcpClientEnabled = patch.mode === 'dhcp-client';
    }
    setConfig((prev) => ({
      ...prev,
      part1: {
        ...prev.part1,
        wans: prev.part1.wans.map((w) => (w.id === id ? { ...w, ...syncedPatch } : w)),
      },
    }));
  };

  const handleToggleWanDhcpClient = (id: WanInterfaceId, enabled: boolean) => {
    setConfig((prev) => ({
      ...prev,
      part1: {
        ...prev.part1,
        wans: prev.part1.wans.map((w) =>
          w.id === id
            ? {
                ...w,
                dhcpClientEnabled: enabled,
                mode: enabled ? 'dhcp-client' : 'static',
              }
            : w,
        ),
      },
    }));
  };

  const handleUpdateBridge = (patch: Partial<BridgeConfig>, autoPoolRange?: string) => {
    setConfig((prev) => ({
      ...prev,
      part1: {
        ...prev.part1,
        bridge: { ...prev.part1.bridge, ...patch },
      },
      part2: autoPoolRange
        ? {
            ...prev.part2,
            dhcp: { ...prev.part2.dhcp, poolRange: autoPoolRange },
          }
        : prev.part2,
    }));
  };

  const handleUpdateLanPort = (id: LanPortConfig['id'], patch: Partial<LanPortConfig>) => {
    setConfig((prev) => ({
      ...prev,
      part1: {
        ...prev.part1,
        bridge: {
          ...prev.part1.bridge,
          lanPorts: prev.part1.bridge.lanPorts.map((p) =>
            p.id === id ? { ...p, ...patch } : p,
          ),
        },
      },
    }));
  };

  const handleUpdateDhcp = (patch: Partial<DhcpServerConfig>) => {
    setConfig((prev) => ({
      ...prev,
      part2: { ...prev.part2, dhcp: { ...prev.part2.dhcp, ...patch } },
    }));
  };

  const handleUpdateLocalIp = (patch: Partial<LocalIpConfig>) => {
    setConfig((prev) => ({
      ...prev,
      part2: {
        ...prev.part2,
        localIp: { ...prev.part2.localIp, ...patch },
      },
    }));
  };

  const handleAddLocalIpEntry = () => {
    const newEntry: LocalIpEntry = {
      id: `local-${Date.now()}`,
      enabled: true,
      addressCidr: '192.168.89.1/24',
      interfaceName: config.part1.bridge.name || 'bridge-hotspot',
      comment: 'IP Local Tambahan',
    };
    setConfig((prev) => ({
      ...prev,
      part2: {
        ...prev.part2,
        localIp: {
          ...prev.part2.localIp,
          extraAddresses: [...prev.part2.localIp.extraAddresses, newEntry],
        },
      },
    }));
  };

  const handleUpdateLocalIpEntry = (id: string, patch: Partial<LocalIpEntry>) => {
    setConfig((prev) => ({
      ...prev,
      part2: {
        ...prev.part2,
        localIp: {
          ...prev.part2.localIp,
          extraAddresses: prev.part2.localIp.extraAddresses.map((item) =>
            item.id === id ? { ...item, ...patch } : item,
          ),
        },
      },
    }));
  };

  const handleRemoveLocalIpEntry = (id: string) => {
    setConfig((prev) => ({
      ...prev,
      part2: {
        ...prev.part2,
        localIp: {
          ...prev.part2.localIp,
          extraAddresses: prev.part2.localIp.extraAddresses.filter((item) => item.id !== id),
        },
      },
    }));
  };

  const handleUpdatePcc = (patch: Partial<PccRoutingConfig>) => {
    setConfig((prev) => ({
      ...prev,
      part2: { ...prev.part2, pcc: { ...prev.part2.pcc, ...patch } },
    }));
  };

  const handleUpdateDnsFirewall = (patch: Partial<DnsFirewallConfig>) => {
    setConfig((prev) => ({
      ...prev,
      part2: {
        ...prev.part2,
        dnsFirewall: { ...prev.part2.dnsFirewall, ...patch },
      },
    }));
  };

  const handleUpdateCustomRule = (id: string, patch: Partial<CustomDnsNatRule>) => {
    setConfig((prev) => ({
      ...prev,
      part2: {
        ...prev.part2,
        dnsFirewall: {
          ...prev.part2.dnsFirewall,
          customRules: prev.part2.dnsFirewall.customRules.map((r) =>
            r.id === id ? { ...r, ...patch } : r,
          ),
        },
      },
    }));
  };

  const handleAddCustomRule = () => {
    const newRule: CustomDnsNatRule = {
      id: `custom-${Date.now()}`,
      enabled: true,
      comment: 'Custom OpenDNS Rule 443',
      protocol: 'udp',
      dstPort: '53',
      toAddresses: config.part2.dnsFirewall.primaryOpenDns || '208.67.222.222',
      toPorts: config.part2.dnsFirewall.targetPort || '443',
      srcAddressList: '',
    };
    setConfig((prev) => ({
      ...prev,
      part2: {
        ...prev.part2,
        dnsFirewall: {
          ...prev.part2.dnsFirewall,
          customRules: [...prev.part2.dnsFirewall.customRules, newRule],
        },
      },
    }));
  };

  const handleRemoveCustomRule = (id: string) => {
    setConfig((prev) => ({
      ...prev,
      part2: {
        ...prev.part2,
        dnsFirewall: {
          ...prev.part2.dnsFirewall,
          customRules: prev.part2.dnsFirewall.customRules.filter((r) => r.id !== id),
        },
      },
    }));
  };

  const handleUpdateHotspot = (patch: Partial<HotspotConfig>) => {
    setConfig((prev) => ({
      ...prev,
      part3: { ...prev.part3, hotspot: { ...prev.part3.hotspot, ...patch } },
    }));
  };

  const handleUpdateQueueTree = (patch: Partial<QueueTreeConfig>) => {
    setConfig((prev) => ({
      ...prev,
      part3: { ...prev.part3, queueTree: { ...prev.part3.queueTree, ...patch } },
    }));
  };

  const handleUpdateCodel = (patch: Partial<CodelParams>) => {
    setConfig((prev) => ({
      ...prev,
      part3: {
        ...prev.part3,
        queueTree: {
          ...prev.part3.queueTree,
          codel: { ...prev.part3.queueTree.codel, ...patch },
        },
      },
    }));
  };

  const handleUpdateTrafficClass = (
    id: TrafficClassConfig['id'],
    patch: Partial<TrafficClassConfig>,
  ) => {
    setConfig((prev) => ({
      ...prev,
      part3: {
        ...prev.part3,
        queueTree: {
          ...prev.part3.queueTree,
          classes: prev.part3.queueTree.classes.map((c) =>
            c.id === id ? { ...c, ...patch } : c,
          ),
        },
      },
    }));
  };

  const handleUpdateTrafficNat = (
    id: MangleTrafficNatRule['id'],
    patch: Partial<MangleTrafficNatRule>,
  ) => {
    setConfig((prev) => ({
      ...prev,
      part3: {
        ...prev.part3,
        trafficNat: prev.part3.trafficNat.map((r) =>
          r.id === id ? { ...r, ...patch } : r,
        ),
      },
    }));
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Three-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('part1');
            }}
            className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            hAP ax² PCC Studio
          </a>

          <nav aria-label="Navigasi Bagian Konfigurasi" className="hidden md:flex items-center gap-6 text-sm font-medium">
            {(
              [
                ['part1', 'Part 1: Interface'],
                ['part2', 'Part 2: IP & DNS'],
                ['part3', 'Part 3: Hotspot & CoDel'],
                ['monitor', 'Monitoring Live'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveTab(key)}
                className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === key
                    ? 'border-sky-600 text-sky-700 font-semibold'
                    : 'border-transparent text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleDownloadRsc}
              className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-sky-600 hover:bg-sky-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Unduh .rsc
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6">
        {/* Workspace Toolbar: Mobile Nav + Summary Metadata + Reset */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6 pb-4 border-b border-slate-200">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
              Generator MikroTik hAP ax² — PCC Load Balancing &amp; FQ-CoDel
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1 font-mono tabular-nums">
              <span>{generated.stats.activeWanCount} WAN Aktif</span>
              <span aria-hidden="true">·</span>
              <span>{generated.stats.totalPccStreams} Stream PCC</span>
              <span aria-hidden="true">·</span>
              <span>Bridge {config.part1.bridge.ipCidr}</span>
              <span aria-hidden="true">·</span>
              <span>OpenDNS Port {config.part2.dnsFirewall.targetPort}</span>
              <span aria-hidden="true">·</span>
              <span>{generated.stats.totalLines} Baris Script</span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  labReport.overallStatus === 'pass'
                    ? 'text-emerald-700 font-medium'
                    : labReport.overallStatus === 'warn'
                      ? 'text-amber-700 font-medium'
                      : 'text-rose-700 font-medium'
                }
              >
                Audit Lab {labReport.passedCount}/{labReport.totalCount} Lulus
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Mobile Section Switcher */}
            <div className="flex md:hidden items-center gap-1 p-1 bg-slate-200/70 rounded-lg overflow-x-auto max-w-full">
              {(
                [
                  ['part1', 'Part 1'],
                  ['part2', 'Part 2'],
                  ['part3', 'Part 3'],
                  ['monitor', 'Monitor'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setActiveTab(key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={handleResetDefault}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Reset Default
            </button>
          </div>
        </div>

        {/* Split Workbench Grid: Left Config/Monitor + Right Live RouterOS v7 Script */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-7">
            {activeTab === 'part1' && (
              <Part1Interfaces
                routerIdentity={config.routerIdentity}
                wans={config.part1.wans}
                bridge={config.part1.bridge}
                onChangeIdentity={(routerIdentity) =>
                  setConfig((prev) => ({ ...prev, routerIdentity }))
                }
                onUpdateWan={handleUpdateWan}
                onUpdateBridge={handleUpdateBridge}
                onUpdateLanPort={handleUpdateLanPort}
              />
            )}

            {activeTab === 'part2' && (
              <Part2NetworkDns
                bridgeName={config.part1.bridge.name || 'bridge-hotspot'}
                bridgeIpCidr={config.part1.bridge.ipCidr}
                activeWanCount={generated.stats.activeWanCount}
                wans={config.part1.wans}
                localIp={config.part2.localIp}
                dhcp={config.part2.dhcp}
                pcc={config.part2.pcc}
                dnsFirewall={config.part2.dnsFirewall}
                dhcpClientScript={dhcpClientScript}
                localIpScript={localIpScript}
                onChangeBridgeIp={(ipCidr, autoPoolRange) =>
                  handleUpdateBridge({ ipCidr }, autoPoolRange)
                }
                onUpdateLocalIp={handleUpdateLocalIp}
                onAddLocalIpEntry={handleAddLocalIpEntry}
                onUpdateLocalIpEntry={handleUpdateLocalIpEntry}
                onRemoveLocalIpEntry={handleRemoveLocalIpEntry}
                onToggleWanDhcpClient={handleToggleWanDhcpClient}
                onUpdateDhcp={handleUpdateDhcp}
                onUpdatePcc={handleUpdatePcc}
                onUpdateDnsFirewall={handleUpdateDnsFirewall}
                onUpdateCustomRule={handleUpdateCustomRule}
                onAddCustomRule={handleAddCustomRule}
                onRemoveCustomRule={handleRemoveCustomRule}
              />
            )}

            {activeTab === 'part3' && (
              <Part3HotspotQueue
                bridgeIpCidr={config.part1.bridge.ipCidr}
                wans={config.part1.wans}
                hotspot={config.part3.hotspot}
                queueTree={config.part3.queueTree}
                trafficNat={config.part3.trafficNat}
                onUpdateHotspot={handleUpdateHotspot}
                onUpdateQueueTree={handleUpdateQueueTree}
                onUpdateCodel={handleUpdateCodel}
                onUpdateTrafficClass={handleUpdateTrafficClass}
                onUpdateTrafficNat={handleUpdateTrafficNat}
              />
            )}

            {activeTab === 'monitor' && <RealtimeMonitor config={config} />}
          </div>

          <div className="xl:col-span-5 xl:sticky xl:top-20">
            <ScriptPreviewPanel
              output={generated}
              labReport={labReport}
              onDownload={handleDownloadRsc}
            />
          </div>
        </div>
      </main>
    </div>
  );
}
