import type {
  GeneratedOutput,
  GeneratedSection,
  MikrotikConfig,
  ValidationIssue,
  WanInterfaceConfig,
} from '../types/mikrotik';

function escapeRscString(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function escapeRscScriptAttr(value: string): string {
  return escapeRscString(value).replace(/\$/g, '\\$');
}

export function parseCidr(cidr: string): {
  ip: string;
  prefix: number;
  network: string;
  valid: boolean;
} {
  const match = cidr.trim().match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\/(\d{1,2})$/);
  if (!match) {
    return { ip: '10.0.10.1', prefix: 24, network: '10.0.10.0/24', valid: false };
  }
  const octets = [Number(match[1]), Number(match[2]), Number(match[3]), Number(match[4])];
  const prefix = Number(match[5]);
  if (octets.some((o) => o < 0 || o > 255) || prefix < 8 || prefix > 30) {
    return { ip: '10.0.10.1', prefix: 24, network: '10.0.10.0/24', valid: false };
  }
  const ipInt =
    ((octets[0] << 24) | (octets[1] << 16) | (octets[2] << 8) | octets[3]) >>> 0;
  const mask = prefix === 0 ? 0 : (0xffffffff << (32 - prefix)) >>> 0;
  const netInt = (ipInt & mask) >>> 0;
  const netStr = [
    (netInt >>> 24) & 255,
    (netInt >>> 16) & 255,
    (netInt >>> 8) & 255,
    netInt & 255,
  ].join('.');
  return {
    ip: octets.join('.'),
    prefix,
    network: `${netStr}/${prefix}`,
    valid: true,
  };
}

export function suggestPoolRangeFromCidr(cidr: string): string {
  const parsed = parseCidr(cidr);
  if (!parsed.valid) return '10.0.10.2-10.0.10.254';
  const parts = parsed.ip.split('.').map(Number);
  const netParts = parsed.network.split('/')[0].split('.').map(Number);
  // Standard /24 suggestion
  if (parsed.prefix === 24) {
    const startOctet = parts[3] === 1 ? 2 : 10;
    return `${netParts[0]}.${netParts[1]}.${netParts[2]}.${startOctet}-${netParts[0]}.${netParts[1]}.${netParts[2]}.254`;
  }
  return `${netParts[0]}.${netParts[1]}.${netParts[2]}.${netParts[3] + 2}-${netParts[0]}.${netParts[1]}.${netParts[2]}.254`;
}

function buildPccBucketMap(activeWans: WanInterfaceConfig[]): {
  totalBuckets: number;
  buckets: Array<{ index: number; wan: WanInterfaceConfig; wanSlot: number }>;
} {
  const buckets: Array<{ index: number; wan: WanInterfaceConfig; wanSlot: number }> = [];
  let idx = 0;
  activeWans.forEach((wan, slotIdx) => {
    const weight = Math.max(1, Math.min(4, Math.round(wan.weight || 1)));
    for (let w = 0; w < weight; w += 1) {
      buckets.push({ index: idx, wan, wanSlot: slotIdx + 1 });
      idx += 1;
    }
  });
  return { totalBuckets: buckets.length, buckets };
}

export function validateMikrotikConfig(config: MikrotikConfig): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const activeWans = config.part1.wans.filter((w) => w.enabled);
  const activeLanPorts = config.part1.bridge.lanPorts.filter((p) => p.enabled);

  if (activeWans.length === 0) {
    issues.push({
      severity: 'error',
      part: 'part1',
      message: 'Minimal 1 interface WAN harus diaktifkan pada Part 1.',
    });
  } else if (activeWans.length === 1) {
    issues.push({
      severity: 'warning',
      part: 'part1',
      message: 'PCC Load Balancing optimal dengan minimal 2 interface WAN aktif.',
    });
  }

  const wifi1 = config.part1.wans.find((w) => w.id === 'wifi1');
  if (wifi1?.enabled) {
    if (!wifi1.ssid?.trim()) {
      issues.push({
        severity: 'error',
        part: 'part1',
        message: 'SSID WiFi 1 (5GHz) wajib diisi saat WiFi 1 aktif sebagai WAN.',
      });
    }
    if (
      wifi1.securityType !== 'open' &&
      (!wifi1.passphrase || wifi1.passphrase.length < 8)
    ) {
      issues.push({
        severity: 'error',
        part: 'part1',
        message: 'Passphrase Security WiFi 1 (5GHz) minimal 8 karakter untuk WPA2/WPA3.',
      });
    }
  }

  if (activeLanPorts.length === 0) {
    issues.push({
      severity: 'error',
      part: 'part1',
      message: 'Minimal 1 port LAN (ether4 / ether5) harus masuk ke Bridge Hotspot.',
    });
  }

  const parsedBridge = parseCidr(config.part1.bridge.ipCidr);
  if (!parsedBridge.valid) {
    issues.push({
      severity: 'error',
      part: 'part1',
      message: 'Format IP Bridge tidak valid. Gunakan format CIDR seperti 10.0.10.1/24.',
    });
  }

  const targetPort = Number(config.part2.dnsFirewall.targetPort);
  if (Number.isNaN(targetPort) || targetPort < 1 || targetPort > 65535) {
    issues.push({
      severity: 'error',
      part: 'part2',
      message: 'Target port OpenDNS harus berupa angka port valid (1-65535, default 443).',
    });
  }

  for (const extra of config.part2.localIp?.extraAddresses || []) {
    if (extra.enabled && !parseCidr(extra.addressCidr).valid) {
      issues.push({
        severity: 'error',
        part: 'part2',
        message: `Format IP Local "${extra.addressCidr || '(kosong)'}" tidak valid. Gunakan CIDR seperti 192.168.88.1/24.`,
      });
    }
  }

  if (config.part3.hotspot.enabled) {
    if (!config.part3.hotspot.adminUsername.trim()) {
      issues.push({
        severity: 'error',
        part: 'part3',
        message: 'Username akun Admin Hotspot tidak boleh kosong.',
      });
    }
    if (!config.part3.hotspot.adminPassword.trim()) {
      issues.push({
        severity: 'warning',
        part: 'part3',
        message: 'Password akun Admin Hotspot disarankan diisi demi keamanan.',
      });
    }
  }

  return issues;
}

export function generatePart1Script(config: MikrotikConfig): string {
  const { routerIdentity, part1 } = config;
  const activeWans = part1.wans.filter((w) => w.enabled);
  const bridgeName = part1.bridge.name.trim() || 'bridge-hotspot';
  const parsedBridge = parseCidr(part1.bridge.ipCidr);
  const lines: string[] = [];

  lines.push(`# ================================================================`);
  lines.push(`# PART 1: INTERFACE, WIFI 1 (5GHz STATION), BRIDGE & PENYALUR HOTSPOT (hAP ax2)`);
  lines.push(`# Target Perangkat : MikroTik hAP ax2 (RouterOS v7.x)`);
  lines.push(`# ================================================================`);
  lines.push(`/system identity set name="${escapeRscString(routerIdentity || 'hAP-ax2-PCC')}"`);
  lines.push(``);
  lines.push(`# 1.1 Interface List WAN & LAN Hotspot`);
  lines.push(
    `:do { /interface list add name=WAN-LIST comment="Interface Penerima Internet" } on-error={}`,
  );
  lines.push(
    `:do { /interface list add name=LAN-HOTSPOT comment="Interface Penyalur Hotspot" } on-error={}`,
  );
  lines.push(``);
  lines.push(`# 1.2 Lepas Port WAN dari Bridge Bawaan (jika ada) & Penamaan Ethernet`);
  for (const wan of part1.wans) {
    if (!wan.isWifi) {
      const status = wan.enabled ? 'no' : 'yes';
      lines.push(`:do { /interface bridge port remove [find interface=${wan.id}] } on-error={}`);
      lines.push(
        `/interface ethernet set [find default-name=${wan.id}] disabled=${status} comment="${escapeRscString(
          `${wan.portLabel} - ${wan.description}${wan.enabled ? ' [WAN AKTIF]' : ' [NONAKTIF]'}`,
        )}"`,
      );
    }
  }

  const wifi1 = part1.wans.find((w) => w.id === 'wifi1');
  if (wifi1) {
    lines.push(``);
    lines.push(`# 1.3 Pengaturan WiFi 1 (5GHz) Penerima Paket Internet (Station Mode)`);
    lines.push(`:do { /interface bridge port remove [find interface=wifi1] } on-error={}`);
    if (wifi1.enabled) {
      const ssidEscaped = escapeRscString(wifi1.ssid || 'Upstream-5GHz');
      if (wifi1.securityType && wifi1.securityType !== 'open') {
        lines.push(
          `:do { /interface wifi security remove [find name=sec-wan-5ghz] } on-error={}`,
        );
        lines.push(
          `:do { /interface wifi security add name=sec-wan-5ghz authentication-types=${wifi1.securityType} passphrase="${escapeRscString(
            wifi1.passphrase || '',
          )}" } on-error={}`,
        );
        lines.push(
          `:do { /interface wifi set [find default-name=wifi1] configuration.mode=station configuration.ssid="${ssidEscaped}" configuration.country=Indonesia channel.band=${
            wifi1.band || '5ghz-ax'
          } security=sec-wan-5ghz disabled=no comment="WAN WiFi 1 5GHz - ${escapeRscString(
            wifi1.description,
          )}" } on-error={}`,
        );
      } else {
        lines.push(
          `:do { /interface wifi set [find default-name=wifi1] configuration.mode=station configuration.ssid="${ssidEscaped}" configuration.country=Indonesia channel.band=${
            wifi1.band || '5ghz-ax'
          } security.authentication-types="" disabled=no comment="WAN WiFi 1 5GHz (Open) - ${escapeRscString(
            wifi1.description,
          )}" } on-error={}`,
        );
      }
    } else {
      lines.push(
        `:do { /interface wifi set [find default-name=wifi1] disabled=yes comment="WiFi 1 5GHz Nonaktif" } on-error={}`,
      );
    }
  }

  const wifi2 = part1.bridge.lanPorts.find((p) => p.id === 'wifi2');
  if (wifi2) {
    lines.push(``);
    lines.push(`# 1.4 Pengaturan WiFi 2 (2.4GHz) Penyalur Hotspot (Opsional)`);
    if (wifi2.enabled) {
      const apSsid = escapeRscString(wifi2.apSsid || 'Hotspot-hAP-ax2');
      if (wifi2.apSecurityPassphrase && wifi2.apSecurityPassphrase.length >= 8) {
        lines.push(
          `:do { /interface wifi security remove [find name=sec-ap-hotspot] } on-error={}`,
        );
        lines.push(
          `:do { /interface wifi security add name=sec-ap-hotspot authentication-types=wpa2-psk passphrase="${escapeRscString(
            wifi2.apSecurityPassphrase,
          )}" } on-error={}`,
        );
        lines.push(
          `:do { /interface wifi set [find default-name=wifi2] configuration.mode=ap configuration.ssid="${apSsid}" security=sec-ap-hotspot disabled=no comment="Hotspot AP 2.4GHz" } on-error={}`,
        );
      } else {
        lines.push(
          `:do { /interface wifi set [find default-name=wifi2] configuration.mode=ap configuration.ssid="${apSsid}" disabled=no comment="Hotspot AP 2.4GHz (Open Hotspot)" } on-error={}`,
        );
      }
    } else {
      lines.push(`:do { /interface wifi set [find default-name=wifi2] disabled=yes } on-error={}`);
    }
  }

  lines.push(``);
  lines.push(`# 1.5 Registrasi Interface List WAN-LIST`);
  for (const wan of activeWans) {
    lines.push(`:do { /interface list member add list=WAN-LIST interface=${wan.id} } on-error={}`);
  }

  lines.push(``);
  lines.push(`# 1.6 Pembuatan Bridge & Penyalur Hotspot (LAN 4 & LAN 5)`);
  lines.push(
    `:do { /interface bridge add name=${bridgeName} arp=${part1.bridge.arpMode} fast-forward=yes comment="Bridge Penyalur Hotspot" } on-error={}`,
  );
  for (const port of part1.bridge.lanPorts) {
    if (port.enabled) {
      if (!port.isWifiAp) {
        lines.push(
          `/interface ethernet set [find default-name=${port.id}] disabled=no comment="${escapeRscString(
            port.description,
          )}"`,
        );
      }
      lines.push(
        `:do { /interface bridge port remove [find interface=${port.id} bridge!=${bridgeName}] } on-error={}`,
      );
      lines.push(
        `:do { /interface bridge port add bridge=${bridgeName} interface=${port.id} comment="${escapeRscString(
          port.portLabel,
        )}" } on-error={}`,
      );
    }
  }
  lines.push(
    `:do { /interface list member add list=LAN-HOTSPOT interface=${bridgeName} } on-error={}`,
  );
  lines.push(``);
  lines.push(`# 1.7 Pemberian IP Address pada Bridge Hotspot`);
  lines.push(
    `:do { /ip address add address=${parsedBridge.ip}/${parsedBridge.prefix} interface=${bridgeName} network=${
      parsedBridge.network.split('/')[0]
    } comment="IP Gateway Hotspot Bridge" } on-error={}`,
  );

  return lines.join('\n');
}

export function generateDhcpClientScript(config: MikrotikConfig): string {
  const { part1, part2 } = config;
  const activeWans = part1.wans.filter((w) => w.enabled);
  const lines: string[] = [];

  lines.push(`# Pengaturan DHCP Client (Port 1, Port 2, Port 3 & WiFi 1) & Static IP`);
  part1.wans.forEach((wan) => {
    const activeSlotIndex = activeWans.findIndex((aw) => aw.id === wan.id);
    const slot = activeSlotIndex >= 0 ? activeSlotIndex + 1 : 1;
    const isClientActive = wan.enabled && wan.dhcpClientEnabled !== false;
    const disabledFlag = isClientActive ? 'no' : 'yes';

    if (!wan.isWifi) {
      lines.push(`:do { /interface bridge port remove [find interface=${wan.id}] } on-error={}`);
    }

    if (wan.mode === 'static' && wan.enabled && !wan.dhcpClientEnabled) {
      lines.push(
        `:do { /ip address remove [find interface=${wan.id} comment~"Static IP WAN"] } on-error={}`,
      );
      lines.push(
        `/ip address add address=${wan.staticIp} interface=${wan.id} comment="Static IP WAN${slot} (${wan.id})"`,
      );
    }

    lines.push(`:do { /ip dhcp-client remove [find interface=${wan.id}] } on-error={}`);

    if (part2.dhcp.autoUpdateGatewayScript) {
      const leaseScript =
        part2.pcc.recursiveFailover && activeWans.length >= 2
          ? `:if ($bound=1) do={ /ip route set [find comment="PROBE-WAN${slot}"] gateway=$"gateway-address" }`
          : `:if ($bound=1) do={ /ip route set [find comment="PCC-WAN${slot}"] gateway=$"gateway-address"; /ip route set [find comment="FAILOVER-WAN${slot}"] gateway=$"gateway-address" }`;
      lines.push(
        `/ip dhcp-client add interface=${wan.id} add-default-route=no use-peer-dns=no use-peer-ntp=no disabled=${disabledFlag} comment="DHCP Client ${wan.portLabel}" script="${escapeRscScriptAttr(
          leaseScript,
        )}"`,
      );
    } else {
      lines.push(
        `/ip dhcp-client add interface=${wan.id} add-default-route=no use-peer-dns=no use-peer-ntp=no disabled=${disabledFlag} comment="DHCP Client ${wan.portLabel}"`,
      );
    }
  });

  return lines.join('\n');
}

export function generateLocalIpScript(config: MikrotikConfig): string {
  const { part1, part2 } = config;
  const bridgeName = part1.bridge.name.trim() || 'bridge-hotspot';
  const parsedBridge = parseCidr(part1.bridge.ipCidr);
  const localIp = part2.localIp;
  const lines: string[] = [];

  lines.push(`# Pengaturan IP Address Local (${bridgeName}) & Daftar Subnet LOCAL-IP`);
  lines.push(
    `:do { /ip address add address=${parsedBridge.ip}/${parsedBridge.prefix} interface=${bridgeName} network=${
      parsedBridge.network.split('/')[0]
    } comment="IP Gateway Hotspot Bridge" } on-error={}`,
  );

  for (const entry of localIp?.extraAddresses || []) {
    if (!entry.addressCidr.trim()) continue;
    const parsedExtra = parseCidr(entry.addressCidr);
    const iface = entry.interfaceName.trim() || bridgeName;
    const commentText = entry.comment.trim() || `IP Local ${iface}`;
    const disabledFlag = entry.enabled ? 'no' : 'yes';
    const networkClause = parsedExtra.valid
      ? ` network=${parsedExtra.network.split('/')[0]}`
      : '';

    lines.push(
      `:do { /ip address remove [find interface=${iface} address="${escapeRscString(entry.addressCidr.trim())}"] } on-error={}`,
    );
    lines.push(
      `:do { /ip address add address=${entry.addressCidr.trim()} interface=${iface}${networkClause} disabled=${disabledFlag} comment="${escapeRscString(
        commentText,
      )}${entry.enabled ? '' : ' [NONAKTIF]'}" } on-error={}`,
    );
  }

  if (localIp?.bypassLocalPcc !== false) {
    const subnets = new Set<string>(
      (localIp?.localSubnets || ['10.0.0.0/8', '172.16.0.0/12', '192.168.0.0/16'])
        .map((s) => s.trim())
        .filter(Boolean),
    );
    if (parsedBridge.valid) {
      subnets.add(parsedBridge.network);
    }
    for (const entry of localIp?.extraAddresses || []) {
      if (entry.enabled) {
        const parsedExtra = parseCidr(entry.addressCidr);
        if (parsedExtra.valid) subnets.add(parsedExtra.network);
      }
    }
    for (const subnet of subnets) {
      lines.push(
        `:do { /ip firewall address-list add list=LOCAL-IP address=${subnet} comment="IP Local Bypass PCC" } on-error={}`,
      );
    }
  }

  return lines.join('\n');
}

export function generatePart2Script(config: MikrotikConfig): string {
  const { part1, part2 } = config;
  const activeWans = part1.wans.filter((w) => w.enabled);
  const bridgeName = part1.bridge.name.trim() || 'bridge-hotspot';
  const parsedBridge = parseCidr(part1.bridge.ipCidr);
  const { totalBuckets, buckets } = buildPccBucketMap(activeWans);
  const lines: string[] = [];

  lines.push(`# ================================================================`);
  lines.push(`# PART 2: DHCP CLIENT, IP POOL, DHCP SERVER, ROUTE PCC & OPENDNS PORT 443 NAT`);
  lines.push(`# ================================================================`);
  lines.push(``);
  lines.push(`# 2.1 Pengaturan DHCP Client (Port 1, Port 2, Port 3 & WiFi 1) & Static IP`);
  lines.push(generateDhcpClientScript(config));
  const probeIps = ['1.1.1.1', '8.8.8.8', '9.9.9.9', '1.0.0.1'];
  lines.push(``);
  lines.push(`# 2.2 Pengaturan IP Local (/ip address & LOCAL-IP), IP Pool & DHCP Server`);
  lines.push(generateLocalIpScript(config));
  lines.push(
    `:do { /ip pool add name=${part2.dhcp.poolName} ranges=${part2.dhcp.poolRange} comment="Pool Client Hotspot" } on-error={}`,
  );
  lines.push(
    `:do { /ip dhcp-server add name=${part2.dhcp.serverName} interface=${bridgeName} address-pool=${part2.dhcp.poolName} lease-time=${part2.dhcp.leaseTime} disabled=no } on-error={}`,
  );
  lines.push(
    `:do { /ip dhcp-server network add address=${parsedBridge.network} gateway=${parsedBridge.ip} dns-server=${parsedBridge.ip} comment="Network Bridge Hotspot" } on-error={}`,
  );

  lines.push(``);
  lines.push(`# 2.3 Pengaturan DNS & Redirect OpenDNS ke Port ${part2.dnsFirewall.targetPort}`);
  lines.push(
    `/ip dns set servers=${part2.dnsFirewall.primaryOpenDns},${part2.dnsFirewall.secondaryOpenDns} allow-remote-requests=${
      part2.dnsFirewall.allowRemoteRequests ? 'yes' : 'no'
    } cache-size=${part2.dnsFirewall.cacheSizeKib}KiB`,
  );

  lines.push(``);
  lines.push(`# 2.4 Routing Table Khusus PCC (RouterOS v7 FIB)`);
  activeWans.forEach((wan, idx) => {
    const slot = idx + 1;
    lines.push(
      `:do { /routing table add disabled=no fib name=to-wan${slot} comment="Routing Table PCC ${wan.id}" } on-error={}`,
    );
  });

  lines.push(``);
  lines.push(`# 2.5 Firewall Mangle PCC (Per-Connection Classifier)`);
  lines.push(`# Kecualikan trafik lokal ke IP Bridge Hotspot agar akses router/hotspot tidak berbelok`);
  lines.push(
    `/ip firewall mangle add chain=prerouting in-interface=${bridgeName} dst-address=${parsedBridge.network} action=accept comment="Bypass PCC untuk Subnet Hotspot Lokal"`,
  );
  if (part2.localIp?.bypassLocalPcc !== false) {
    lines.push(
      `/ip firewall mangle add chain=prerouting in-interface=${bridgeName} dst-address-list=LOCAL-IP action=accept comment="Bypass PCC untuk Daftar IP Local (LOCAL-IP)"`,
    );
  }

  activeWans.forEach((wan, idx) => {
    const slot = idx + 1;
    lines.push(
      `/ip firewall mangle add chain=input in-interface=${wan.id} connection-mark=no-mark action=mark-connection new-connection-mark=conn-wan${slot} passthrough=yes comment="Tandai Koneksi Masuk ${wan.id}"`,
    );
    lines.push(
      `/ip firewall mangle add chain=output connection-mark=conn-wan${slot} action=mark-routing new-routing-mark=to-wan${slot} passthrough=no comment="Kembalikan Output via ${wan.id}"`,
    );
  });

  if (totalBuckets > 0) {
    lines.push(`# Distribusi PCC (${totalBuckets} stream aktif sesuai bobot WAN)`);
    for (const bucket of buckets) {
      lines.push(
        `/ip firewall mangle add chain=prerouting in-interface=${bridgeName} dst-address-type=!local connection-mark=no-mark per-connection-classifier=${part2.pcc.classifier}:${totalBuckets}/${bucket.index} action=mark-connection new-connection-mark=conn-wan${bucket.wanSlot} passthrough=yes comment="PCC ${totalBuckets}/${bucket.index} -> ${bucket.wan.id}"`,
      );
    }
    activeWans.forEach((wan, idx) => {
      const slot = idx + 1;
      lines.push(
        `/ip firewall mangle add chain=prerouting in-interface=${bridgeName} connection-mark=conn-wan${slot} action=mark-routing new-routing-mark=to-wan${slot} passthrough=no comment="Route PCC ke to-wan${slot} (${wan.id})"`,
      );
    });
  }

  lines.push(``);
  lines.push(`# 2.6 Pengaturan Route (ROOT) PCC & Failover`);
  const checkGw = part2.pcc.checkGateway === 'none' ? '' : ` check-gateway=${part2.pcc.checkGateway}`;
  if (part2.pcc.recursiveFailover && activeWans.length >= 2) {
    lines.push(`# Recursive Failover: tiap WAN memakai IP probe unik agar isolasi jalur akurat`);
    activeWans.forEach((wan, idx) => {
      const slot = idx + 1;
      const gw = wan.gatewayIp || `192.168.${slot}.1`;
      const probeIp = idx === 0 && part2.pcc.dnsProbeHost.trim() ? part2.pcc.dnsProbeHost.trim() : probeIps[idx % probeIps.length];
      lines.push(
        `/ip route add dst-address=${probeIp}/32 gateway=${gw} scope=10 target-scope=10 comment="PROBE-WAN${slot}"`,
      );
      lines.push(
        `/ip route add dst-address=0.0.0.0/0 gateway=${probeIp} routing-table=to-wan${slot}${checkGw} target-scope=11 distance=1 comment="PCC-WAN${slot}"`,
      );
      lines.push(
        `/ip route add dst-address=0.0.0.0/0 gateway=${probeIp} routing-table=main${checkGw} target-scope=11 distance=${slot} comment="FAILOVER-WAN${slot}"`,
      );
    });
  } else {
    activeWans.forEach((wan, idx) => {
      const slot = idx + 1;
      const gw = wan.gatewayIp || `192.168.${slot}.1`;
      lines.push(
        `/ip route add dst-address=0.0.0.0/0 gateway=${gw} routing-table=to-wan${slot}${checkGw} distance=1 comment="PCC-WAN${slot}"`,
      );
    });
    activeWans.forEach((wan, idx) => {
      const slot = idx + 1;
      const gw = wan.gatewayIp || `192.168.${slot}.1`;
      lines.push(
        `/ip route add dst-address=0.0.0.0/0 gateway=${gw} routing-table=main${checkGw} distance=${slot} comment="FAILOVER-WAN${slot}"`,
      );
    });
  }

  lines.push(``);
  lines.push(`# 2.7 Firewall NAT: Redirect DNS Port 53 -> OpenDNS Port ${part2.dnsFirewall.targetPort} (Custom Rule Sets) & Masquerade`);
  lines.push(
    `:do { /ip firewall address-list add list=opendns-secondary address=10.0.10.200-10.0.10.254 comment="Subnet Opsional untuk OpenDNS Secondary" } on-error={}`,
  );

  for (const rule of part2.dnsFirewall.customRules) {
    if (!rule.enabled) continue;
    const srcListClause = rule.srcAddressList.trim()
      ? ` src-address-list=${rule.srcAddressList.trim()}`
      : '';
    lines.push(
      `/ip firewall nat add chain=dstnat action=dst-nat protocol=${rule.protocol} dst-port=${rule.dstPort} dst-address=!${parsedBridge.ip} in-interface=${bridgeName}${srcListClause} to-addresses=${rule.toAddresses} to-ports=${rule.toPorts} comment="${escapeRscString(
        rule.comment,
      )}"`,
    );
  }

  lines.push(
    `/ip firewall nat add chain=srcnat out-interface-list=WAN-LIST action=masquerade comment="NAT Masquerade Semua WAN PCC"`,
  );

  lines.push(``);
  lines.push(`# 2.8 Firewall Filter Security & QoS Compatibility`);
  if (part2.dnsFirewall.disableFasttrackForQos) {
    lines.push(
      `:do { /ip firewall filter disable [find action=fasttrack-connection] } on-error={} ; # Nonaktifkan FastTrack agar Mangle PCC & Queue Tree CoDel akurat`,
    );
  }
  lines.push(
    `/ip firewall filter add chain=input connection-state=established,related,untracked action=accept comment="Accept Established/Related Input"`,
  );
  lines.push(
    `/ip firewall filter add chain=input connection-state=invalid action=drop comment="Drop Invalid Input"`,
  );
  lines.push(
    `/ip firewall filter add chain=forward connection-state=established,related,untracked action=accept comment="Accept Established/Related Forward"`,
  );
  lines.push(
    `/ip firewall filter add chain=forward connection-state=invalid action=drop comment="Drop Invalid Forward"`,
  );
  if (part2.dnsFirewall.blockExternalDnsBypass) {
    lines.push(
      `/ip firewall filter add chain=input in-interface-list=WAN-LIST protocol=udp dst-port=53 action=drop comment="Blokir DNS Resolver Terbuka dari WAN (UDP)"`,
    );
    lines.push(
      `/ip firewall filter add chain=input in-interface-list=WAN-LIST protocol=tcp dst-port=53 action=drop comment="Blokir DNS Resolver Terbuka dari WAN (TCP)"`,
    );
  }

  return lines.join('\n');
}

export function generatePart3Script(config: MikrotikConfig): string {
  const { part1, part2, part3 } = config;
  const bridgeName = part1.bridge.name.trim() || 'bridge-hotspot';
  const parsedBridge = parseCidr(part1.bridge.ipCidr);
  const lines: string[] = [];

  lines.push(`# ==============================================================================`);
  lines.push(`# PART 3: HOTSPOT LENGKAP + AKUN ADMIN & QUEUE TREE FQ-CODEL FREE FIRE / SOSMED`);
  lines.push(`# ==============================================================================`);

  if (part3.hotspot.enabled) {
    lines.push(``);
    lines.push(`# 3.1 Aktivasi Hotspot Server Lengkap & Akun Admin`);
    const loginMethods = part3.hotspot.loginBy.length > 0 ? part3.hotspot.loginBy.join(',') : 'http-chap';
    lines.push(
      `:do { /ip hotspot profile add name=${part3.hotspot.profileName} hotspot-address=${parsedBridge.ip} dns-name="${escapeRscString(
        part3.hotspot.dnsName,
      )}" login-by=${loginMethods} html-directory=hotspot use-radius=no } on-error={}`,
    );
    lines.push(
      `:do { /ip hotspot add name=${part3.hotspot.serverName} interface=${bridgeName} address-pool=${part2.dhcp.poolName} profile=${part3.hotspot.profileName} disabled=no } on-error={}`,
    );
    lines.push(
      `:do { /ip hotspot user profile add name=admin-unlimited shared-users=${part3.hotspot.adminSharedUsers} transparent-proxy=no comment="Profil Admin Tanpa Batas" } on-error={}`,
    );
    lines.push(
      `:do { /ip hotspot user profile add name=${part3.hotspot.clientProfileName} rate-limit=${part3.hotspot.clientRateLimit} shared-users=1 comment="Profil Client Hotspot Standar" } on-error={}`,
    );
    lines.push(
      `:do { /ip hotspot user add name="${escapeRscString(
        part3.hotspot.adminUsername,
      )}" password="${escapeRscString(
        part3.hotspot.adminPassword,
      )}" profile=admin-unlimited comment="Akun Admin Hotspot Utama" } on-error={}`,
    );
    lines.push(
      `:do { /ip hotspot walled-garden ip add action=accept dst-address=${part2.dnsFirewall.primaryOpenDns} comment="Izinkan OpenDNS Primary" } on-error={}`,
    );
    lines.push(
      `:do { /ip hotspot walled-garden ip add action=accept dst-address=${part2.dnsFirewall.secondaryOpenDns} comment="Izinkan OpenDNS Secondary" } on-error={}`,
    );
  } else {
    lines.push(``);
    lines.push(`# 3.1 Hotspot Dinonaktifkan oleh Pengguna`);
  }

  if (part3.queueTree.enabled) {
    const codel = part3.queueTree.codel;
    const ffClass = part3.queueTree.classes.find((c) => c.id === 'freefire') || part3.queueTree.classes[0];
    const sosmedClass = part3.queueTree.classes.find((c) => c.id === 'sosmed') || part3.queueTree.classes[1];
    const browserClass = part3.queueTree.classes.find((c) => c.id === 'browser') || part3.queueTree.classes[2];

    lines.push(``);
    lines.push(`# 3.2 Queue Type FQ-CoDel / CoDel untuk Upload & Download Anti-Bufferbloat`);
    if (codel.kind === 'fq-codel') {
      lines.push(
        `:do { /queue type add name=codel-download kind=fq-codel fq-codel-ecn=${
          codel.ecn ? 'yes' : 'no'
        } fq-codel-limit=${codel.limit} fq-codel-quantum=${codel.quantum} fq-codel-target=${
          codel.targetMs
        }ms fq-codel-interval=${codel.intervalMs}ms } on-error={}`,
      );
      lines.push(
        `:do { /queue type add name=codel-upload kind=fq-codel fq-codel-ecn=${
          codel.ecn ? 'yes' : 'no'
        } fq-codel-limit=${codel.limit} fq-codel-quantum=${codel.quantum} fq-codel-target=${
          codel.targetMs
        }ms fq-codel-interval=${codel.intervalMs}ms } on-error={}`,
      );
    } else {
      lines.push(
        `:do { /queue type add name=codel-download kind=codel codel-ecn=${codel.ecn ? 'yes' : 'no'} codel-limit=${
          codel.limit
        } codel-target=${codel.targetMs}ms codel-interval=${codel.intervalMs}ms } on-error={}`,
      );
      lines.push(
        `:do { /queue type add name=codel-upload kind=codel codel-ecn=${codel.ecn ? 'yes' : 'no'} codel-limit=${
          codel.limit
        } codel-target=${codel.targetMs}ms codel-interval=${codel.intervalMs}ms } on-error={}`,
      );
    }

    lines.push(``);
    lines.push(`# 3.3 Address-List & Firewall Mangle Pemisah Trafik (Free Fire Utama, Sosmed, Browser)`);
    for (const domain of ffClass.domains) {
      if (domain.trim()) {
        lines.push(`:do { /ip firewall address-list add list=addr-freefire address=${domain.trim()} comment="Domain Free Fire" } on-error={}`);
      }
    }
    for (const domain of sosmedClass.domains) {
      if (domain.trim()) {
        lines.push(`:do { /ip firewall address-list add list=addr-sosmed address=${domain.trim()} comment="Domain Sosial Media" } on-error={}`);
      }
    }

    lines.push(`# --- Packet Mark GAME FREE FIRE (Tanpa menimpa connection-mark PCC) ---`);
    if (ffClass.tcpPorts.trim()) {
      lines.push(
        `/ip firewall mangle add chain=forward in-interface-list=WAN-LIST protocol=tcp src-port=${ffClass.tcpPorts.trim()} action=mark-packet new-packet-mark=pkt-ff-dl passthrough=no comment="Free Fire Download TCP"`,
      );
      lines.push(
        `/ip firewall mangle add chain=forward out-interface-list=WAN-LIST protocol=tcp dst-port=${ffClass.tcpPorts.trim()} action=mark-packet new-packet-mark=pkt-ff-ul passthrough=no comment="Free Fire Upload TCP"`,
      );
    }
    if (ffClass.udpPorts.trim()) {
      lines.push(
        `/ip firewall mangle add chain=forward in-interface-list=WAN-LIST protocol=udp src-port=${ffClass.udpPorts.trim()} action=mark-packet new-packet-mark=pkt-ff-dl passthrough=no comment="Free Fire Download UDP"`,
      );
      lines.push(
        `/ip firewall mangle add chain=forward out-interface-list=WAN-LIST protocol=udp dst-port=${ffClass.udpPorts.trim()} action=mark-packet new-packet-mark=pkt-ff-ul passthrough=no comment="Free Fire Upload UDP"`,
      );
    }
    lines.push(
      `/ip firewall mangle add chain=forward in-interface-list=WAN-LIST src-address-list=addr-freefire action=mark-packet new-packet-mark=pkt-ff-dl passthrough=no comment="Free Fire Download Address-List"`,
    );
    lines.push(
      `/ip firewall mangle add chain=forward out-interface-list=WAN-LIST dst-address-list=addr-freefire action=mark-packet new-packet-mark=pkt-ff-ul passthrough=no comment="Free Fire Upload Address-List"`,
    );

    lines.push(`# --- Packet Mark SOSIAL MEDIA (Tanpa menimpa connection-mark PCC) ---`);
    if (sosmedClass.tcpPorts.trim()) {
      lines.push(
        `/ip firewall mangle add chain=forward in-interface-list=WAN-LIST protocol=tcp src-port=${sosmedClass.tcpPorts.trim()} action=mark-packet new-packet-mark=pkt-sosmed-dl passthrough=no comment="Sosmed Download TCP"`,
      );
      lines.push(
        `/ip firewall mangle add chain=forward out-interface-list=WAN-LIST protocol=tcp dst-port=${sosmedClass.tcpPorts.trim()} action=mark-packet new-packet-mark=pkt-sosmed-ul passthrough=no comment="Sosmed Upload TCP"`,
      );
    }
    if (sosmedClass.udpPorts.trim()) {
      lines.push(
        `/ip firewall mangle add chain=forward in-interface-list=WAN-LIST protocol=udp src-port=${sosmedClass.udpPorts.trim()} action=mark-packet new-packet-mark=pkt-sosmed-dl passthrough=no comment="Sosmed Download UDP"`,
      );
      lines.push(
        `/ip firewall mangle add chain=forward out-interface-list=WAN-LIST protocol=udp dst-port=${sosmedClass.udpPorts.trim()} action=mark-packet new-packet-mark=pkt-sosmed-ul passthrough=no comment="Sosmed Upload UDP"`,
      );
    }
    lines.push(
      `/ip firewall mangle add chain=forward in-interface-list=WAN-LIST src-address-list=addr-sosmed action=mark-packet new-packet-mark=pkt-sosmed-dl passthrough=no comment="Sosmed Download Address-List"`,
    );
    lines.push(
      `/ip firewall mangle add chain=forward out-interface-list=WAN-LIST dst-address-list=addr-sosmed action=mark-packet new-packet-mark=pkt-sosmed-ul passthrough=no comment="Sosmed Upload Address-List"`,
    );

    lines.push(`# --- Packet Mark BROWSER / HTTP-HTTPS UMUM ---`);
    if (browserClass.tcpPorts.trim()) {
      lines.push(
        `/ip firewall mangle add chain=forward in-interface-list=WAN-LIST protocol=tcp src-port=${browserClass.tcpPorts.trim()} action=mark-packet new-packet-mark=pkt-browser-dl passthrough=no comment="Browser Download HTTP/HTTPS"`,
      );
      lines.push(
        `/ip firewall mangle add chain=forward out-interface-list=WAN-LIST protocol=tcp dst-port=${browserClass.tcpPorts.trim()} action=mark-packet new-packet-mark=pkt-browser-ul passthrough=no comment="Browser Upload HTTP/HTTPS"`,
      );
    }
    if (browserClass.udpPorts.trim()) {
      lines.push(
        `/ip firewall mangle add chain=forward in-interface-list=WAN-LIST protocol=udp src-port=${browserClass.udpPorts.trim()} action=mark-packet new-packet-mark=pkt-browser-dl passthrough=no comment="Browser Download QUIC UDP"`,
      );
      lines.push(
        `/ip firewall mangle add chain=forward out-interface-list=WAN-LIST protocol=udp dst-port=${browserClass.udpPorts.trim()} action=mark-packet new-packet-mark=pkt-browser-ul passthrough=no comment="Browser Upload QUIC UDP"`,
      );
    }

    lines.push(``);
    lines.push(`# 3.4 Queue Tree Download & Upload Menggunakan CoDel Terkoneksi Firewall`);
    lines.push(
      `/queue tree add name=TOTAL-DOWNLOAD parent=${bridgeName} max-limit=${part3.queueTree.totalDownloadMbps}M queue=codel-download comment="Parent Queue Tree Download Hotspot"`,
    );
    lines.push(
      `/queue tree add name=01-FREEFIRE-DL parent=TOTAL-DOWNLOAD packet-mark=pkt-ff-dl priority=${ffClass.priority} limit-at=${ffClass.downloadLimitAtMbps}M max-limit=${ffClass.downloadMaxLimitMbps}M queue=codel-download comment="Prioritas 1: Game Free Fire Download"`,
    );
    lines.push(
      `/queue tree add name=02-SOSMED-DL parent=TOTAL-DOWNLOAD packet-mark=pkt-sosmed-dl priority=${sosmedClass.priority} limit-at=${sosmedClass.downloadLimitAtMbps}M max-limit=${sosmedClass.downloadMaxLimitMbps}M queue=codel-download comment="Prioritas ${sosmedClass.priority}: Sosial Media Download"`,
    );
    lines.push(
      `/queue tree add name=03-BROWSER-DL parent=TOTAL-DOWNLOAD packet-mark=pkt-browser-dl priority=${browserClass.priority} limit-at=${browserClass.downloadLimitAtMbps}M max-limit=${browserClass.downloadMaxLimitMbps}M queue=codel-download comment="Prioritas ${browserClass.priority}: Browser Download"`,
    );

    lines.push(
      `/queue tree add name=TOTAL-UPLOAD parent=global max-limit=${part3.queueTree.totalUploadMbps}M queue=codel-upload comment="Parent Queue Tree Upload WAN"`,
    );
    lines.push(
      `/queue tree add name=01-FREEFIRE-UL parent=TOTAL-UPLOAD packet-mark=pkt-ff-ul priority=${ffClass.priority} limit-at=${ffClass.uploadLimitAtMbps}M max-limit=${ffClass.uploadMaxLimitMbps}M queue=codel-upload comment="Prioritas 1: Game Free Fire Upload"`,
    );
    lines.push(
      `/queue tree add name=02-SOSMED-UL parent=TOTAL-UPLOAD packet-mark=pkt-sosmed-ul priority=${sosmedClass.priority} limit-at=${sosmedClass.uploadLimitAtMbps}M max-limit=${sosmedClass.uploadMaxLimitMbps}M queue=codel-upload comment="Prioritas ${sosmedClass.priority}: Sosial Media Upload"`,
    );
    lines.push(
      `/queue tree add name=03-BROWSER-UL parent=TOTAL-UPLOAD packet-mark=pkt-browser-ul priority=${browserClass.priority} limit-at=${browserClass.uploadLimitAtMbps}M max-limit=${browserClass.uploadMaxLimitMbps}M queue=codel-upload comment="Prioritas ${browserClass.priority}: Browser Upload"`,
    );

    const trafficNatRules = part3.trafficNat || [];
    if (trafficNatRules.length > 0) {
      lines.push(``);
      lines.push(`# 3.5 Pengaturan Firewall NAT Terhubung ke Mangle Pisah Trafik`);
      for (const natRule of trafficNatRules) {
        const outClause =
          natRule.outInterface === 'WAN-LIST'
            ? `out-interface-list=WAN-LIST`
            : `out-interface=${natRule.outInterface}`;
        if (!natRule.enabled) {
          lines.push(
            `/ip firewall nat add chain=srcnat packet-mark=${natRule.packetMark} ${outClause} action=masquerade disabled=yes comment="${escapeRscString(
              natRule.comment,
            )} [NONAKTIF]"`,
          );
          continue;
        }
        if (natRule.id === 'freefire' && natRule.bypassDstNat) {
          lines.push(
            `:do { /ip firewall nat add chain=dstnat in-interface=${bridgeName} dst-address-list=addr-freefire action=accept place-before=0 comment="Bypass dst-nat Mangle Free Fire (Address-List)" } on-error={ /ip firewall nat add chain=dstnat in-interface=${bridgeName} dst-address-list=addr-freefire action=accept comment="Bypass dst-nat Mangle Free Fire (Address-List)" }`,
          );
          if (ffClass.udpPorts.trim()) {
            lines.push(
              `:do { /ip firewall nat add chain=dstnat in-interface=${bridgeName} protocol=udp dst-port=${ffClass.udpPorts.trim()} action=accept place-before=0 comment="Bypass dst-nat Port UDP Free Fire" } on-error={ /ip firewall nat add chain=dstnat in-interface=${bridgeName} protocol=udp dst-port=${ffClass.udpPorts.trim()} action=accept comment="Bypass dst-nat Port UDP Free Fire" }`,
            );
          }
        }
        lines.push(
          `:do { /ip firewall nat add chain=srcnat packet-mark=${natRule.packetMark} ${outClause} action=masquerade place-before=[find comment="NAT Masquerade Semua WAN PCC"] comment="${escapeRscString(
            natRule.comment,
          )}" } on-error={ /ip firewall nat add chain=srcnat packet-mark=${natRule.packetMark} ${outClause} action=masquerade comment="${escapeRscString(
            natRule.comment,
          )}" }`,
        );
      }
    }
  }

  return lines.join('\n');
}

export function generateFullMikrotikConfig(config: MikrotikConfig): GeneratedOutput {
  const part1Script = generatePart1Script(config);
  const part2Script = generatePart2Script(config);
  const part3Script = generatePart3Script(config);

  const sections: GeneratedSection[] = [
    { part: 'part1', title: 'Part 1: Interface, WiFi 5GHz & Bridge', script: part1Script },
    { part: 'part2', title: 'Part 2: IP, DHCP, PCC Route & OpenDNS 443', script: part2Script },
    { part: 'part3', title: 'Part 3: Hotspot Admin & Queue Tree CoDel', script: part3Script },
  ];

  const fullScript = [part1Script, part2Script, part3Script].join('\n\n');
  const activeWans = config.part1.wans.filter((w) => w.enabled);
  const { totalBuckets } = buildPccBucketMap(activeWans);
  const issues = validateMikrotikConfig(config);

  return {
    fullScript,
    sections,
    issues,
    stats: {
      activeWanCount: activeWans.length,
      totalPccStreams: totalBuckets,
      activeBridgePortCount: config.part1.bridge.lanPorts.filter((p) => p.enabled).length,
      totalLines: fullScript.split('\n').length,
      dnsRuleCount: config.part2.dnsFirewall.customRules.filter((r) => r.enabled).length,
    },
  };
}
