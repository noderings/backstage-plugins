import type {
  DnsRecordsResponse,
  EntityVirtualMachinesResponse,
  PowerAction,
  SnapshotsResponse,
  VirtualMachineSummary,
} from '@noderings/backstage-plugin-noderings-common';
import type { NodeRingsApi } from '../src';

// Documentation addresses only (RFC 5737 / RFC 3849).
export const mockVirtualMachines: VirtualMachineSummary[] = [
  {
    id: '0b6f4c1e-1d2a-4c55-9a51-6f0d3a1e2b01',
    hostname: 'web-1',
    status: 'OPERATION_STATUS_STARTED',
    city: 'Ashburn',
    country: 'US',
    provider: 'Example Cloud',
    planCode: 'SC-GC-2C-4G-80',
    billingType: 'BILLING_TYPE_USAGE',
    vcpus: 2,
    memoryMb: 4096,
    ipv4: '203.0.113.10',
    ipv6: '2001:db8::10',
    additionalIpv4: [],
    distro: 'DISTRO_UBUNTU_24_04',
    tags: ['example-website', 'backstage-default-component-example-website'],
    createdAt: '2026-11-02T09:14:00Z',
  },
  {
    id: '0b6f4c1e-1d2a-4c55-9a51-6f0d3a1e2b02',
    hostname: 'web-2',
    status: 'OPERATION_STATUS_STARTED',
    city: 'Frankfurt',
    country: 'DE',
    provider: 'Example Hosting',
    planCode: 'VPS-4C-8G-160',
    billingType: 'BILLING_TYPE_SUBSCRIPTION',
    vcpus: 4,
    memoryMb: 8192,
    ipv4: '203.0.113.11',
    ipv6: '2001:db8::11',
    additionalIpv4: ['203.0.113.50'],
    distro: 'DISTRO_DEBIAN_13',
    tags: ['example-website', 'backstage-default-component-example-website'],
    createdAt: '2026-11-05T16:40:00Z',
  },
  {
    id: '0b6f4c1e-1d2a-4c55-9a51-6f0d3a1e2b03',
    hostname: 'db-1',
    status: 'OPERATION_STATUS_STOPPED',
    city: 'Amsterdam',
    country: 'NL',
    provider: 'Example Hosting',
    planCode: 'VPS-2C-4G-80',
    billingType: 'BILLING_TYPE_SUBSCRIPTION',
    vcpus: 2,
    memoryMb: 4096,
    ipv4: '203.0.113.12',
    additionalIpv4: [],
    distro: 'DISTRO_ROCKY_10',
    tags: ['example-website', 'database'],
    createdAt: '2026-10-21T08:05:00Z',
  },
];

const snapshots: SnapshotsResponse = {
  items: [
    {
      id: 'snap-1',
      name: 'before-upgrade',
      description: 'Before the kernel upgrade',
      status: 'SNAPSHOT_STATUS_ACTIVE',
      createdAt: '2026-11-20T10:00:00Z',
    },
    {
      id: 'snap-2',
      name: 'weekly',
      status: 'SNAPSHOT_STATUS_ACTIVE',
      createdAt: '2026-11-27T03:00:00Z',
    },
  ],
};

const dns: DnsRecordsResponse = {
  zoneId: '7a1c0e2f-0000-4000-8000-000000000001',
  items: [
    {
      name: '@',
      type: 'A',
      ttl: 300,
      values: ['203.0.113.10', '203.0.113.11'],
      system: false,
    },
    {
      name: 'www',
      type: 'CNAME',
      ttl: 300,
      values: ['example.com.'],
      system: false,
    },
    {
      name: '@',
      type: 'MX',
      ttl: 3600,
      values: ['10 mail.example.com.'],
      system: false,
    },
    {
      name: '@',
      type: 'TXT',
      ttl: 3600,
      values: ['v=spf1 -all'],
      system: false,
    },
  ],
};

/** An in-memory NodeRingsApi for the dev app, tests and screenshots. */
export class MockNodeRingsApi implements NodeRingsApi {
  items = mockVirtualMachines.map(v => ({ ...v }));
  constructor(private readonly opts: { powerActionsEnabled?: boolean } = {}) {}

  async getEntityVirtualMachines(): Promise<EntityVirtualMachinesResponse> {
    return {
      items: this.items,
      powerActionsEnabled: this.opts.powerActionsEnabled ?? true,
    };
  }
  async getSnapshots(): Promise<SnapshotsResponse> {
    return snapshots;
  }
  async power(_e: string, vmId: string, action: PowerAction) {
    const vm = this.items.find(v => v.id === vmId)!;
    vm.status =
      action === 'stop'
        ? 'OPERATION_STATUS_STOPPED'
        : 'OPERATION_STATUS_STARTED';
    return vm;
  }
  async getEntityDnsRecords(): Promise<DnsRecordsResponse> {
    return dns;
  }
}
