import type { GeneratedOutput, MikrotikConfig } from '../types/mikrotik';
import { parseCidr } from './mikrotikGenerator';

export type LabCheckStatus = 'pass' | 'warn' | 'fail';

export interface LabAuditItem {
  id: string;
  title: string;
  status: LabCheckStatus;
  detail: string;
}

export interface LabAuditReport {
  overallStatus: LabCheckStatus;
  passedCount: number;
  totalCount: number;
  items: LabAuditItem[];
}

export function runLabAudit(
  config: MikrotikConfig,
  generated: GeneratedOutput,
): LabAuditReport {
  const script = generated.fullScript;
  const parsedBridge = parseCidr(config.part1.bridge.ipCidr);
  const items: LabAuditItem[] = [];

  // 1. PCC & Queue Tree Mangle Isolation
  const hasForwardOverwrite = /chain=forward[^\n]*action=mark-connection/.test(script);
  const hasBidirectionalQos =
    !config.part3.queueTree.enabled ||
    (/src-port=[^\n]*new-packet-mark=pkt-ff-dl/.test(script) &&
      /dst-port=[^\n]*new-packet-mark=pkt-ff-ul/.test(script));

  items.push({
    id: 'pcc-qos-isolation',
    title: 'Isolasi Mangle PCC & Queue Tree CoDel',
    status: !hasForwardOverwrite && hasBidirectionalQos ? 'pass' : 'fail',
    detail: !hasForwardOverwrite && hasBidirectionalQos
      ? 'Rule Queue Tree di chain=forward langsung memakai mark-packet (src-port DL / dst-port UL) tanpa menimpa connection-mark PCC.'
      : 'Terdeteksi bentrok connection-mark antara PCC dan Queue Tree.',
  });

  // 2. FastTrack compatibility
  const fasttrackDisabled =
    !config.part2.dnsFirewall.disableFasttrackForQos
      ? 'warn'
      : /disable \[find action=fasttrack-connection\]/.test(script)
        ? 'pass'
        : 'fail';
  items.push({
    id: 'fasttrack-qos',
    title: 'FastTrack Dinonaktifkan untuk PCC & CoDel',
    status: fasttrackDisabled,
    detail:
      fasttrackDisabled === 'pass'
        ? 'FastTrack dinonaktifkan sehingga seluruh trafik hotspot melewati Mangle PCC dan antrean FQ-CoDel.'
        : 'Aktifkan opsi nonaktifkan FastTrack agar Mangle PCC dan Queue Tree CoDel tidak terlewati.',
  });

  // 3. Recursive Route & Check-Gateway
  const activeWans = config.part1.wans.filter((w) => w.enabled);
  let routeStatus: LabCheckStatus = 'pass';
  let routeDetail = 'Tabel routing FIB to-wanX dan failover terkonfigurasi valid.';
  if (activeWans.length < 2) {
    routeStatus = 'warn';
    routeDetail = 'Hanya 1 WAN aktif; PCC membutuhkan minimal 2 WAN untuk pembagian beban.';
  } else if (config.part2.pcc.recursiveFailover) {
    const hasUniqueProbes =
      /comment="PROBE-WAN1"/.test(script) &&
      /comment="PROBE-WAN2"/.test(script) &&
      /target-scope=11/.test(script);
    if (!hasUniqueProbes) {
      routeStatus = 'fail';
      routeDetail = 'Rute recursive belum memiliki IP probe unik atau target-scope=11.';
    } else {
      routeDetail = `Recursive failover aktif dengan IP probe terpisah per WAN dan target-scope=11 (${activeWans.length} jalur).`;
    }
  }
  items.push({
    id: 'pcc-recursive-route',
    title: 'Validitas Route PCC & Failover RouterOS v7',
    status: routeStatus,
    detail: routeDetail,
  });

  // 4. OpenDNS 443 + Hotspot Local DNS Coexistence
  const hasOpenDns443 =
    new RegExp(`to-ports=${config.part2.dnsFirewall.targetPort}`).test(script) &&
    new RegExp(`dst-address=!${parsedBridge.ip.replace(/\./g, '\\.')}`).test(script);
  const hasWalledGarden =
    !config.part3.hotspot.enabled ||
    script.includes(`dst-address=${config.part2.dnsFirewall.primaryOpenDns}`);

  items.push({
    id: 'opendns-hotspot-dns',
    title: 'Redirect OpenDNS Port 443 & Login Hotspot',
    status: hasOpenDns443 && hasWalledGarden ? 'pass' : 'fail',
    detail:
      hasOpenDns443 && hasWalledGarden
        ? `DNS eksternal port 53 diarahkan ke OpenDNS port ${config.part2.dnsFirewall.targetPort}, sedangkan IP gateway ${parsedBridge.ip} tetap melayani portal login Hotspot.`
        : 'Periksa aturan dst-nat OpenDNS atau Walled Garden IP pada Hotspot.',
  });

  // 5. hAP ax2 WiFi 1 5GHz & Bridge Ports
  const wifi1 = config.part1.wans.find((w) => w.id === 'wifi1');
  const wifiValid =
    !wifi1?.enabled ||
    (Boolean(wifi1.ssid?.trim()) &&
      (wifi1.securityType === 'open' || (wifi1.passphrase?.length || 0) >= 8) &&
      script.includes('/interface wifi set [find default-name=wifi1]'));
  const bridgePortsOk = config.part1.bridge.lanPorts.some((p) => p.enabled);
  items.push({
    id: 'hap-ax2-wifi-bridge',
    title: 'Sintaks WiFi 1 (5GHz) & Bridge hAP ax²',
    status: wifiValid && bridgePortsOk && parsedBridge.valid ? 'pass' : 'fail',
    detail:
      wifiValid && bridgePortsOk && parsedBridge.valid
        ? `Menggunakan paket /interface wifi RouterOS v7 (station 5GHz) dan Bridge ${parsedBridge.ip}/${parsedBridge.prefix}.`
        : 'Periksa SSID/passphrase WiFi 1 5GHz, format IP Bridge, atau port Bridge aktif.',
  });

  // 6. IP Pool vs Bridge Gateway Overlap Check
  const bridgeNetPrefix = parsedBridge.network.split('/')[0].split('.').slice(0, 3).join('.');
  const poolRange = config.part2.dhcp.poolRange.trim();
  const poolStartsWithGateway = poolRange.startsWith(`${parsedBridge.ip}-`);
  const poolMatchesSubnet = poolRange.includes(bridgeNetPrefix);
  items.push({
    id: 'dhcp-pool-subnet',
    title: 'Kesesuaian Subnet Bridge & IP Pool DHCP',
    status: parsedBridge.valid && poolMatchesSubnet && !poolStartsWithGateway ? 'pass' : 'warn',
    detail:
      parsedBridge.valid && poolMatchesSubnet && !poolStartsWithGateway
        ? `IP Pool (${poolRange}) berada dalam subnet ${parsedBridge.network} tanpa bentrok dengan gateway ${parsedBridge.ip}.`
        : `Pastikan rentang IP Pool (${poolRange}) sesuai subnet ${parsedBridge.network} dan tidak memakai IP gateway ${parsedBridge.ip}.`,
  });

  // 7. Queue Tree CoDel Priority & Bandwidth Sum
  if (config.part3.queueTree.enabled) {
    const ff = config.part3.queueTree.classes.find((c) => c.id === 'freefire')!;
    const sosmed = config.part3.queueTree.classes.find((c) => c.id === 'sosmed')!;
    const browser = config.part3.queueTree.classes.find((c) => c.id === 'browser')!;
    const dlLimitAtSum =
      ff.downloadLimitAtMbps + sosmed.downloadLimitAtMbps + browser.downloadLimitAtMbps;
    const ulLimitAtSum =
      ff.uploadLimitAtMbps + sosmed.uploadLimitAtMbps + browser.uploadLimitAtMbps;
    const prioOk = ff.priority < sosmed.priority && ff.priority < browser.priority;
    const mathOk =
      dlLimitAtSum <= config.part3.queueTree.totalDownloadMbps &&
      ulLimitAtSum <= config.part3.queueTree.totalUploadMbps;

    items.push({
      id: 'codel-priority-math',
      title: 'Prioritas Free Fire & Kapasitas Queue Tree CoDel',
      status: prioOk && mathOk ? 'pass' : 'warn',
      detail:
        prioOk && mathOk
          ? `Free Fire Prioritas ${ff.priority} tertinggi. Total limit-at (${dlLimitAtSum}M DL / ${ulLimitAtSum}M UL) berada di bawah total parent (${config.part3.queueTree.totalDownloadMbps}M / ${config.part3.queueTree.totalUploadMbps}M).`
          : `Periksa prioritas Free Fire (${ff.priority}) atau total limit-at (${dlLimitAtSum}M DL / ${ulLimitAtSum}M UL) agar tidak melebihi kapasitas total parent.`,
    });
  }

  // 8. DHCP Client WAN (Port 1-3 & WiFi 1) & NAT Mangle Pisah Trafik Ordering
  const allDhcpClientsPresent = config.part1.wans.every(
    (w) =>
      script.includes(`/ip dhcp-client add interface=${w.id}`) &&
      script.includes(`/ip dhcp-client remove [find interface=${w.id}]`),
  );
  const leaseScriptSafe =
    !config.part2.dhcp.autoUpdateGatewayScript ||
    script.includes('\\$bound=1');
  const activeNatCount = (config.part3.trafficNat || []).filter((n) => n.enabled).length;
  const mangleNatOrdered =
    !config.part3.queueTree.enabled ||
    activeNatCount === 0 ||
    script.includes('place-before=[find comment="NAT Masquerade Semua WAN PCC"]');

  items.push({
    id: 'dhcp-client-and-mangle-nat',
    title: 'DHCP Client WAN & NAT Mangle Pisah Trafik',
    status: allDhcpClientsPresent && leaseScriptSafe && mangleNatOrdered ? 'pass' : 'fail',
    detail:
      allDhcpClientsPresent && leaseScriptSafe && mangleNatOrdered
        ? `Keempat interface WAN (ether1, ether2, ether3, wifi1) dibersihkan dari bentrok bridge/client lama & memakai variabel lease ter-escape, serta ${activeNatCount} rule NAT Mangle ditempatkan sebelum Masquerade umum.`
        : 'Periksa entri /ip dhcp-client WAN, escaping script lease, atau urutan place-before rule NAT Mangle Pisah Trafik.',
  });

  const hasFail = items.some((i) => i.status === 'fail');
  const hasWarn = items.some((i) => i.status === 'warn');

  return {
    overallStatus: hasFail ? 'fail' : hasWarn ? 'warn' : 'pass',
    passedCount: items.filter((i) => i.status === 'pass').length,
    totalCount: items.length,
    items,
  };
}
