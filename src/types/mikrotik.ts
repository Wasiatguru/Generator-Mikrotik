export type WanInterfaceId = 'ether1' | 'ether2' | 'ether3' | 'wifi1';
export type LanPortId = 'ether4' | 'ether5' | 'wifi2';
export type WanMode = 'dhcp-client' | 'static';
export type WifiAuthType = 'wpa2-psk' | 'wpa3-psk' | 'wpa2-psk,wpa3-psk' | 'open';
export type PccClassifier =
  | 'both-addresses-and-ports'
  | 'both-addresses'
  | 'src-address'
  | 'src-address-and-port';

export interface WanInterfaceConfig {
  id: WanInterfaceId;
  portLabel: string;
  description: string;
  enabled: boolean;
  dhcpClientEnabled: boolean;
  mode: WanMode;
  staticIp: string;
  gatewayIp: string;
  weight: number;
  maxBandwidthMbps: number;
  // Khusus wifi1 (5GHz Station penerima internet)
  isWifi?: boolean;
  ssid?: string;
  securityType?: WifiAuthType;
  passphrase?: string;
  band?: '5ghz-ax' | '5ghz-ac';
}

export interface LanPortConfig {
  id: LanPortId;
  portLabel: string;
  description: string;
  enabled: boolean;
  isWifiAp?: boolean;
  apSsid?: string;
  apSecurityPassphrase?: string;
}

export interface BridgeConfig {
  name: string;
  ipCidr: string;
  arpMode: 'enabled' | 'reply-only';
  lanPorts: LanPortConfig[];
}

export interface DhcpServerConfig {
  poolName: string;
  poolRange: string;
  serverName: string;
  leaseTime: string;
  autoUpdateGatewayScript: boolean;
}

export interface LocalIpEntry {
  id: string;
  enabled: boolean;
  addressCidr: string;
  interfaceName: string;
  comment: string;
}

export interface LocalIpConfig {
  extraAddresses: LocalIpEntry[];
  bypassLocalPcc: boolean;
  localSubnets: string[];
}

export interface PccRoutingConfig {
  classifier: PccClassifier;
  checkGateway: 'ping' | 'arp' | 'none';
  recursiveFailover: boolean;
  dnsProbeHost: string;
}

export interface CustomDnsNatRule {
  id: string;
  enabled: boolean;
  comment: string;
  protocol: 'udp' | 'tcp';
  dstPort: string;
  toAddresses: string;
  toPorts: string;
  srcAddressList: string;
}

export interface DnsFirewallConfig {
  primaryOpenDns: string;
  secondaryOpenDns: string;
  targetPort: string;
  allowRemoteRequests: boolean;
  cacheSizeKib: number;
  blockExternalDnsBypass: boolean;
  disableFasttrackForQos: boolean;
  customRules: CustomDnsNatRule[];
}

export interface HotspotConfig {
  enabled: boolean;
  profileName: string;
  serverName: string;
  dnsName: string;
  loginBy: string[];
  adminUsername: string;
  adminPassword: string;
  adminRateLimit: string;
  adminSharedUsers: number;
  clientProfileName: string;
  clientRateLimit: string;
}

export interface CodelParams {
  kind: 'fq-codel' | 'codel';
  limit: number;
  quantum: number;
  targetMs: number;
  intervalMs: number;
  ecn: boolean;
}

export interface TrafficClassConfig {
  id: 'freefire' | 'sosmed' | 'browser';
  name: string;
  priority: number;
  downloadLimitAtMbps: number;
  downloadMaxLimitMbps: number;
  uploadLimitAtMbps: number;
  uploadMaxLimitMbps: number;
  tcpPorts: string;
  udpPorts: string;
  domains: string[];
}

export interface QueueTreeConfig {
  enabled: boolean;
  totalDownloadMbps: number;
  totalUploadMbps: number;
  codel: CodelParams;
  classes: TrafficClassConfig[];
}

export interface MangleTrafficNatRule {
  id: 'freefire' | 'sosmed' | 'browser';
  label: string;
  enabled: boolean;
  outInterface: 'WAN-LIST' | WanInterfaceId;
  packetMark: string;
  bypassDstNat: boolean;
  comment: string;
}

export interface MikrotikConfig {
  routerIdentity: string;
  part1: {
    wans: WanInterfaceConfig[];
    bridge: BridgeConfig;
  };
  part2: {
    localIp: LocalIpConfig;
    dhcp: DhcpServerConfig;
    pcc: PccRoutingConfig;
    dnsFirewall: DnsFirewallConfig;
  };
  part3: {
    hotspot: HotspotConfig;
    queueTree: QueueTreeConfig;
    trafficNat: MangleTrafficNatRule[];
  };
}

export interface GeneratedSection {
  part: 'part1' | 'part2' | 'part3';
  title: string;
  script: string;
}

export interface ValidationIssue {
  severity: 'error' | 'warning';
  part: 'part1' | 'part2' | 'part3';
  message: string;
}

export interface GeneratedOutput {
  fullScript: string;
  sections: GeneratedSection[];
  issues: ValidationIssue[];
  stats: {
    activeWanCount: number;
    totalPccStreams: number;
    activeBridgePortCount: number;
    totalLines: number;
    dnsRuleCount: number;
  };
}
