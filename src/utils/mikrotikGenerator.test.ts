import test from 'node:test';
import assert from 'node:assert/strict';
import { runLabAudit } from './labAuditor';
import { DEFAULT_MIKROTIK_CONFIG } from './mikrotikDefaults';
import {
  generateDhcpClientScript,
  generateFullMikrotikConfig,
  generateLocalIpScript,
  parseCidr,
  suggestPoolRangeFromCidr,
  validateMikrotikConfig,
} from './mikrotikGenerator';
import { createInitialMonitorSnapshot, stepMonitorSnapshot } from './trafficSimulator';

test('parseCidr parses 10.0.10.1/24 accurately', () => {
  const parsed = parseCidr('10.0.10.1/24');
  assert.equal(parsed.valid, true);
  assert.equal(parsed.ip, '10.0.10.1');
  assert.equal(parsed.prefix, 24);
  assert.equal(parsed.network, '10.0.10.0/24');
});

test('suggestPoolRangeFromCidr calculates valid pool range', () => {
  assert.equal(suggestPoolRangeFromCidr('10.0.10.1/24'), '10.0.10.2-10.0.10.254');
  assert.equal(suggestPoolRangeFromCidr('172.16.50.1/24'), '172.16.50.2-172.16.50.254');
});

test('default config generates complete Part 1, Part 2, Part 3 RouterOS v7 script with lab fixes', () => {
  const output = generateFullMikrotikConfig(DEFAULT_MIKROTIK_CONFIG);
  assert.equal(output.issues.filter((i) => i.severity === 'error').length, 0);
  assert.equal(output.stats.activeWanCount, 4);
  assert.equal(output.stats.totalPccStreams, 4);

  // Part 1 assertions: LAN1-3, WiFi 1 5GHz SSID & Security, Bridge 10.0.10.1/24 with ether4 & ether5
  assert.match(output.fullScript, /configuration\.mode=station configuration\.ssid="Upstream-5GHz-ISP"/);
  assert.match(output.fullScript, /passphrase="PasswordWiFi5GHz"/);
  assert.match(output.fullScript, /\/interface bridge add name=bridge-hotspot/);
  assert.match(output.fullScript, /\/interface bridge port add bridge=bridge-hotspot interface=ether4/);
  assert.match(output.fullScript, /\/interface bridge port add bridge=bridge-hotspot interface=ether5/);
  assert.match(output.fullScript, /\/ip address add address=10\.0\.10\.1\/24 interface=bridge-hotspot/);

  // Part 2 assertions: DHCP Client with escaped RouterOS vars, Pool, DHCP Server, PCC 4/0..4/3, Recursive Probes, OpenDNS Port 443 dst-nat
  assert.match(output.fullScript, /\/ip pool add name=pool-hotspot ranges=10\.0\.10\.2-10\.0\.10\.254/);
  assert.match(output.fullScript, /\/ip dhcp-server add name=dhcp-hotspot interface=bridge-hotspot/);
  assert.match(output.fullScript, /script=":if \(\\\$bound=1\) do=.*gateway=\\\$\\"gateway-address\\"/);
  assert.match(output.fullScript, /per-connection-classifier=both-addresses-and-ports:4\/0/);
  assert.match(output.fullScript, /per-connection-classifier=both-addresses-and-ports:4\/3/);
  assert.match(output.fullScript, /target-scope=11 distance=1 comment="PCC-WAN1"/);
  assert.match(output.fullScript, /dst-address=!10\.0\.10\.1/);
  assert.match(output.fullScript, /to-addresses=208\.67\.222\.222 to-ports=443/);
  assert.match(output.fullScript, /to-addresses=208\.67\.220\.220 to-ports=443/);

  // Part 3 assertions: Hotspot + Admin account, bidirectional packet-mark without overwriting PCC connection-mark
  assert.match(output.fullScript, /\/ip hotspot user add name="admin" password="AdminHotspot!2026"/);
  assert.match(output.fullScript, /\/queue type add name=codel-download kind=fq-codel/);
  assert.match(output.fullScript, /\/queue type add name=codel-upload kind=fq-codel/);
  assert.equal(/chain=forward[^\n]*action=mark-connection/.test(output.fullScript), false);
  assert.match(output.fullScript, /in-interface-list=WAN-LIST protocol=tcp src-port=39003/);
  assert.match(output.fullScript, /out-interface-list=WAN-LIST protocol=tcp dst-port=39003/);
  assert.match(output.fullScript, /name=01-FREEFIRE-DL parent=TOTAL-DOWNLOAD packet-mark=pkt-ff-dl priority=1/);
  assert.match(output.fullScript, /name=01-FREEFIRE-UL parent=TOTAL-UPLOAD packet-mark=pkt-ff-ul priority=1/);
  assert.match(output.fullScript, /name=02-SOSMED-DL parent=TOTAL-DOWNLOAD packet-mark=pkt-sosmed-dl/);
  assert.match(output.fullScript, /name=03-BROWSER-DL parent=TOTAL-DOWNLOAD packet-mark=pkt-browser-dl/);
});

test('runLabAudit passes all 8 RouterOS v7 lab checks on default configuration', () => {
  const output = generateFullMikrotikConfig(DEFAULT_MIKROTIK_CONFIG);
  const report = runLabAudit(DEFAULT_MIKROTIK_CONFIG, output);
  assert.equal(report.overallStatus, 'pass');
  assert.equal(report.passedCount, 8);
  assert.equal(report.totalCount, 8);
});

test('disabling ether3 and weighting ether1=2 updates PCC bucket count to 4', () => {
  const custom = structuredClone(DEFAULT_MIKROTIK_CONFIG);
  custom.part1.wans[0].weight = 2;
  custom.part1.wans[2].enabled = false;
  const output = generateFullMikrotikConfig(custom);
  assert.equal(output.stats.activeWanCount, 3);
  assert.equal(output.stats.totalPccStreams, 4);
  assert.match(output.fullScript, /per-connection-classifier=both-addresses-and-ports:4\/0 action=mark-connection new-connection-mark=conn-wan1/);
  assert.match(output.fullScript, /per-connection-classifier=both-addresses-and-ports:4\/1 action=mark-connection new-connection-mark=conn-wan1/);
});

test('DHCP Client Hidup/Mati toggles emit disabled=no|yes for ether1, ether2, ether3, and wifi1', () => {
  const custom = structuredClone(DEFAULT_MIKROTIK_CONFIG);
  // Matikan DHCP Client Port 2 (ether2) dan WiFi 1 (wifi1), biarkan Port 1 & Port 3 Hidup
  custom.part1.wans[1].dhcpClientEnabled = false;
  custom.part1.wans[1].mode = 'static';
  custom.part1.wans[3].dhcpClientEnabled = false;
  custom.part1.wans[3].mode = 'static';

  const dhcpOnly = generateDhcpClientScript(custom);
  assert.match(dhcpOnly, /:do \{ \/interface bridge port remove \[find interface=ether1\] \} on-error=\{\}/);
  assert.match(dhcpOnly, /:do \{ \/ip dhcp-client remove \[find interface=ether1\] \} on-error=\{\}/);

  const output = generateFullMikrotikConfig(custom);
  assert.match(output.fullScript, /\/ip dhcp-client add interface=ether1 [^\n]*disabled=no/);
  assert.match(output.fullScript, /\/ip dhcp-client add interface=ether2 [^\n]*disabled=yes/);
  assert.match(output.fullScript, /\/ip dhcp-client add interface=ether3 [^\n]*disabled=no/);
  assert.match(output.fullScript, /\/ip dhcp-client add interface=wifi1 [^\n]*disabled=yes/);
  assert.match(output.fullScript, /\/ip address add address=192\.168\.2\.2\/24 interface=ether2/);
  assert.match(output.fullScript, /\/ip address add address=192\.168\.4\.2\/24 interface=wifi1/);
});

test('Mangle Pisah Trafik NAT rules connect packet-marks to srcnat masquerade and Free Fire dstnat bypass', () => {
  const custom = structuredClone(DEFAULT_MIKROTIK_CONFIG);
  custom.part3.trafficNat[0].outInterface = 'ether1'; // Pin Free Fire NAT ke ether1
  custom.part3.trafficNat[2].enabled = false; // Matikan NAT khusus Browser

  const output = generateFullMikrotikConfig(custom);
  assert.match(
    output.fullScript,
    /\/ip firewall nat add chain=dstnat in-interface=bridge-hotspot dst-address-list=addr-freefire action=accept place-before=0/,
  );
  assert.match(
    output.fullScript,
    /\/ip firewall nat add chain=srcnat packet-mark=pkt-ff-ul out-interface=ether1 action=masquerade place-before=\[find comment="NAT Masquerade Semua WAN PCC"\]/,
  );
  assert.match(
    output.fullScript,
    /\/ip firewall nat add chain=srcnat packet-mark=pkt-sosmed-ul out-interface-list=WAN-LIST action=masquerade place-before=\[find comment="NAT Masquerade Semua WAN PCC"\]/,
  );
  assert.match(
    output.fullScript,
    /\/ip firewall nat add chain=srcnat packet-mark=pkt-browser-ul out-interface-list=WAN-LIST action=masquerade disabled=yes/,
  );
});

test('validation catches missing WiFi 1 SSID and invalid Bridge IP', () => {
  const broken = structuredClone(DEFAULT_MIKROTIK_CONFIG);
  broken.part1.wans[3].ssid = '';
  broken.part1.bridge.ipCidr = '999.999.1.1/24';
  const issues = validateMikrotikConfig(broken);
  assert.ok(issues.some((i) => i.severity === 'error' && i.message.includes('SSID WiFi 1')));
  assert.ok(issues.some((i) => i.severity === 'error' && i.message.includes('Format IP Bridge')));
});

test('IP Local generates /ip address, LOCAL-IP address-list, Mangle bypass, and toggles extra Local IP', () => {
  const defaultLocal = generateLocalIpScript(DEFAULT_MIKROTIK_CONFIG);
  assert.match(defaultLocal, /\/ip address add address=10\.0\.10\.1\/24 interface=bridge-hotspot network=10\.0\.10\.0/);
  assert.match(defaultLocal, /\/ip address add address=192\.168\.88\.1\/24 interface=bridge-hotspot network=192\.168\.88\.0 disabled=yes/);
  assert.match(defaultLocal, /\/ip firewall address-list add list=LOCAL-IP address=10\.0\.0\.0\/8/);
  assert.match(defaultLocal, /\/ip firewall address-list add list=LOCAL-IP address=10\.0\.10\.0\/24/);

  const defaultFull = generateFullMikrotikConfig(DEFAULT_MIKROTIK_CONFIG);
  assert.match(
    defaultFull.fullScript,
    /\/ip firewall mangle add chain=prerouting in-interface=bridge-hotspot dst-address-list=LOCAL-IP action=accept/,
  );

  const enabledExtra = structuredClone(DEFAULT_MIKROTIK_CONFIG);
  enabledExtra.part2.localIp.extraAddresses[0].enabled = true;
  const enabledLocal = generateLocalIpScript(enabledExtra);
  assert.match(enabledLocal, /\/ip address add address=192\.168\.88\.1\/24 interface=bridge-hotspot network=192\.168\.88\.0 disabled=no/);
  assert.match(enabledLocal, /\/ip firewall address-list add list=LOCAL-IP address=192\.168\.88\.0\/24/);
});

test('validation catches invalid CIDR on enabled extra IP Local entry', () => {
  const broken = structuredClone(DEFAULT_MIKROTIK_CONFIG);
  broken.part2.localIp.extraAddresses[0].enabled = true;
  broken.part2.localIp.extraAddresses[0].addressCidr = '999.168.88.1/24';
  const issues = validateMikrotikConfig(broken);
  assert.ok(issues.some((i) => i.severity === 'error' && i.part === 'part2' && i.message.includes('Format IP Local')));
});

test('traffic simulator produces WAN failover and CoDel latency hierarchy', () => {
  const initial = createInitialMonitorSnapshot(DEFAULT_MIKROTIK_CONFIG, 'peak-gaming-sosmed');
  const next = stepMonitorSnapshot(initial, DEFAULT_MIKROTIK_CONFIG, 'wan-failover');
  const ffQueue = next.queues.find((q) => q.id === 'freefire')!;
  const sosmedQueue = next.queues.find((q) => q.id === 'sosmed')!;
  assert.ok(ffQueue.codelSojournMs < sosmedQueue.codelSojournMs);
  assert.equal(next.wans.filter((w) => w.status === 'failover-down').length, 1);
  assert.ok(next.openDnsHits443 > initial.openDnsHits443);
});
