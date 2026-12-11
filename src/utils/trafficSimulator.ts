import type { MikrotikConfig } from '../types/mikrotik';

export type MonitorScenario = 'normal' | 'peak-gaming-sosmed' | 'wan-failover';

export interface WanMetricSnapshot {
  id: string;
  label: string;
  rxMbps: number;
  txMbps: number;
  maxBandwidthMbps: number;
  activeConnections: number;
  latencyMs: number;
  status: 'online' | 'failover-down' | 'disabled';
}

export interface QueueMetricSnapshot {
  id: 'freefire' | 'sosmed' | 'browser';
  name: string;
  priority: number;
  downloadMbps: number;
  uploadMbps: number;
  downloadLimitMbps: number;
  uploadLimitMbps: number;
  codelSojournMs: number;
  codelDropsPerSec: number;
}

export interface TelemetryPoint {
  tick: number;
  timestamp: string;
  freefireMbps: number;
  sosmedMbps: number;
  browserMbps: number;
  totalWanRxMbps: number;
}

export interface HotspotSessionSnapshot {
  user: string;
  profile: string;
  ipAddress: string;
  macAddress: string;
  uptime: string;
  rxMbps: number;
  txMbps: number;
  isAdmin: boolean;
}

export interface MonitorSnapshot {
  tick: number;
  scenario: MonitorScenario;
  wans: WanMetricSnapshot[];
  queues: QueueMetricSnapshot[];
  history: TelemetryPoint[];
  openDnsHits443: number;
  openDnsHitsSec: number;
  hotspotSessions: HotspotSessionSnapshot[];
}

function pseudoWave(tick: number, seed: number, min: number, max: number): number {
  const wave =
    0.5 +
    0.3 * Math.sin(tick * 0.55 + seed * 1.7) +
    0.2 * Math.cos(tick * 1.15 + seed * 3.1);
  const clamped = Math.max(0, Math.min(1, wave));
  return Number((min + clamped * (max - min)).toFixed(2));
}

export function createInitialMonitorSnapshot(
  config: MikrotikConfig,
  scenario: MonitorScenario = 'normal',
): MonitorSnapshot {
  let snapshot: MonitorSnapshot = {
    tick: 0,
    scenario,
    wans: [],
    queues: [],
    history: [],
    openDnsHits443: 14820,
    openDnsHitsSec: 42,
    hotspotSessions: [],
  };
  for (let i = 0; i < 20; i += 1) {
    snapshot = stepMonitorSnapshot(snapshot, config, scenario);
  }
  return snapshot;
}

export function stepMonitorSnapshot(
  prev: MonitorSnapshot,
  config: MikrotikConfig,
  scenario: MonitorScenario = prev.scenario,
): MonitorSnapshot {
  const tick = prev.tick + 1;
  const now = new Date();
  const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

  const ffClass = config.part3.queueTree.classes.find((c) => c.id === 'freefire')!;
  const sosmedClass = config.part3.queueTree.classes.find((c) => c.id === 'sosmed')!;
  const browserClass = config.part3.queueTree.classes.find((c) => c.id === 'browser')!;

  const isPeak = scenario === 'peak-gaming-sosmed';
  const isFailover = scenario === 'wan-failover';

  // Free Fire traffic gets strict Priority 1 and minimal CoDel sojourn latency
  const ffDl = Math.min(
    ffClass.downloadMaxLimitMbps,
    pseudoWave(tick, 1.1, isPeak ? 12 : 4, isPeak ? 28 : 11),
  );
  const ffUl = Math.min(
    ffClass.uploadMaxLimitMbps,
    pseudoWave(tick, 1.8, isPeak ? 4 : 1.5, isPeak ? 11 : 4.5),
  );

  // Sosmed scales sharply during peak hours, shaped by FQ-CoDel
  const sosmedDl = Math.min(
    sosmedClass.downloadMaxLimitMbps,
    pseudoWave(tick, 2.4, isPeak ? 48 : 14, isPeak ? 86 : 36),
  );
  const sosmedUl = Math.min(
    sosmedClass.uploadMaxLimitMbps,
    pseudoWave(tick, 2.9, isPeak ? 12 : 3, isPeak ? 24 : 9),
  );

  // Browser general HTTP/HTTPS
  const browserDl = Math.min(
    browserClass.downloadMaxLimitMbps,
    pseudoWave(tick, 3.6, isPeak ? 22 : 8, isPeak ? 48 : 22),
  );
  const browserUl = Math.min(
    browserClass.uploadMaxLimitMbps,
    pseudoWave(tick, 4.1, isPeak ? 6 : 2, isPeak ? 14 : 6),
  );

  const totalDl = Number((ffDl + sosmedDl + browserDl).toFixed(2));
  const totalUl = Number((ffUl + sosmedUl + browserUl).toFixed(2));

  const queues: QueueMetricSnapshot[] = [
    {
      id: 'freefire',
      name: ffClass.name,
      priority: ffClass.priority,
      downloadMbps: ffDl,
      uploadMbps: ffUl,
      downloadLimitMbps: ffClass.downloadMaxLimitMbps,
      uploadLimitMbps: ffClass.uploadMaxLimitMbps,
      codelSojournMs: pseudoWave(tick, 5.2, isPeak ? 2.1 : 1.2, isPeak ? 4.4 : 2.6),
      codelDropsPerSec: isPeak ? Math.round(pseudoWave(tick, 5.5, 0, 1)) : 0,
    },
    {
      id: 'sosmed',
      name: sosmedClass.name,
      priority: sosmedClass.priority,
      downloadMbps: sosmedDl,
      uploadMbps: sosmedUl,
      downloadLimitMbps: sosmedClass.downloadMaxLimitMbps,
      uploadLimitMbps: sosmedClass.uploadMaxLimitMbps,
      codelSojournMs: pseudoWave(tick, 6.1, isPeak ? 6.5 : 3.2, isPeak ? 14.2 : 6.4),
      codelDropsPerSec: isPeak
        ? Math.round(pseudoWave(tick, 6.7, 14, 46))
        : Math.round(pseudoWave(tick, 6.7, 1, 5)),
    },
    {
      id: 'browser',
      name: browserClass.name,
      priority: browserClass.priority,
      downloadMbps: browserDl,
      uploadMbps: browserUl,
      downloadLimitMbps: browserClass.downloadMaxLimitMbps,
      uploadLimitMbps: browserClass.uploadMaxLimitMbps,
      codelSojournMs: pseudoWave(tick, 7.3, isPeak ? 8.0 : 3.8, isPeak ? 18.5 : 7.5),
      codelDropsPerSec: isPeak
        ? Math.round(pseudoWave(tick, 7.9, 10, 32))
        : Math.round(pseudoWave(tick, 7.9, 0, 3)),
    },
  ];

  // Distribute totalDl / totalUl proportionally by PCC weight across active & online WANs
  const enabledWans = config.part1.wans.filter((w) => w.enabled);
  const failoverDownId = isFailover && enabledWans.length > 1 ? enabledWans[1].id : null;
  const onlineWans = enabledWans.filter((w) => w.id !== failoverDownId);
  const totalWeight = onlineWans.reduce((acc, w) => acc + Math.max(1, w.weight), 0) || 1;

  const wans: WanMetricSnapshot[] = config.part1.wans.map((wan, idx) => {
    if (!wan.enabled) {
      return {
        id: wan.id,
        label: wan.portLabel,
        rxMbps: 0,
        txMbps: 0,
        maxBandwidthMbps: wan.maxBandwidthMbps,
        activeConnections: 0,
        latencyMs: 0,
        status: 'disabled',
      };
    }
    if (wan.id === failoverDownId) {
      return {
        id: wan.id,
        label: wan.portLabel,
        rxMbps: 0,
        txMbps: 0,
        maxBandwidthMbps: wan.maxBandwidthMbps,
        activeConnections: 0,
        latencyMs: 0,
        status: 'failover-down',
      };
    }
    const share = Math.max(1, wan.weight) / totalWeight;
    const jitterFactor = pseudoWave(tick, 9 + idx, 0.92, 1.08);
    const rxMbps = Number(Math.min(wan.maxBandwidthMbps, totalDl * share * jitterFactor).toFixed(2));
    const txMbps = Number((totalUl * share * jitterFactor).toFixed(2));
    const basePing = wan.isWifi ? 14 : 7;
    return {
      id: wan.id,
      label: wan.portLabel,
      rxMbps,
      txMbps,
      maxBandwidthMbps: wan.maxBandwidthMbps,
      activeConnections: Math.round((isPeak ? 640 : 280) * share * jitterFactor),
      latencyMs: Number(pseudoWave(tick, 12 + idx, basePing, basePing + (isPeak ? 9 : 4)).toFixed(1)),
      status: 'online',
    };
  });

  const totalWanRxMbps = Number(
    wans.reduce((sum, w) => sum + w.rxMbps, 0).toFixed(2),
  );

  const dnsHitsStep = isPeak
    ? Math.round(pseudoWave(tick, 15.1, 68, 125))
    : Math.round(pseudoWave(tick, 15.1, 22, 48));

  const nextPoint: TelemetryPoint = {
    tick,
    timestamp: timeStr,
    freefireMbps: ffDl,
    sosmedMbps: sosmedDl,
    browserMbps: browserDl,
    totalWanRxMbps,
  };

  const history = [...prev.history.slice(-23), nextPoint];

  const baseNetworkParts = config.part1.bridge.ipCidr.split('/')[0].split('.');
  const subnetPrefix =
    baseNetworkParts.length === 4
      ? `${baseNetworkParts[0]}.${baseNetworkParts[1]}.${baseNetworkParts[2]}`
      : '10.0.10';

  const hotspotSessions: HotspotSessionSnapshot[] = config.part3.hotspot.enabled
    ? [
        {
          user: config.part3.hotspot.adminUsername || 'admin',
          profile: 'admin-unlimited',
          ipAddress: `${subnetPrefix}.2`,
          macAddress: 'D4:01:C3:88:1A:02',
          uptime: `04h 12m ${String((tick * 2) % 60).padStart(2, '0')}s`,
          rxMbps: pseudoWave(tick, 20.1, 2.1, 6.4),
          txMbps: pseudoWave(tick, 20.2, 0.5, 1.8),
          isAdmin: true,
        },
        {
          user: 'voucher-ff-01',
          profile: config.part3.hotspot.clientProfileName,
          ipAddress: `${subnetPrefix}.14`,
          macAddress: '4A:91:7B:22:09:B1',
          uptime: `01h 45m ${String((tick * 3) % 60).padStart(2, '0')}s`,
          rxMbps: pseudoWave(tick, 21.1, 1.8, 5.2),
          txMbps: pseudoWave(tick, 21.2, 0.8, 2.4),
          isAdmin: false,
        },
        {
          user: 'voucher-sosmed-04',
          profile: config.part3.hotspot.clientProfileName,
          ipAddress: `${subnetPrefix}.28`,
          macAddress: '92:E4:11:54:C8:30',
          uptime: `00h 52m ${String((tick * 5) % 60).padStart(2, '0')}s`,
          rxMbps: pseudoWave(tick, 22.1, 4.2, 9.5),
          txMbps: pseudoWave(tick, 22.2, 0.6, 2.1),
          isAdmin: false,
        },
        {
          user: 'voucher-ff-08',
          profile: config.part3.hotspot.clientProfileName,
          ipAddress: `${subnetPrefix}.35`,
          macAddress: 'B8:27:EB:61:44:7F',
          uptime: `02h 18m ${String((tick * 4) % 60).padStart(2, '0')}s`,
          rxMbps: pseudoWave(tick, 23.1, 2.4, 7.1),
          txMbps: pseudoWave(tick, 23.2, 1.1, 3.0),
          isAdmin: false,
        },
      ]
    : [];

  return {
    tick,
    scenario,
    wans,
    queues,
    history,
    openDnsHits443: prev.openDnsHits443 + dnsHitsStep,
    openDnsHitsSec: dnsHitsStep,
    hotspotSessions,
  };
}
