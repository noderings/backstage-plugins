import type { DNSRecord, Snapshot, VirtualMachine } from 'noderings';
import type {
  DnsRecordSummary,
  SnapshotSummary,
  VirtualMachineSummary,
} from '@noderings/backstage-plugin-noderings-common';

export function toVirtualMachineSummary(
  vm: VirtualMachine,
): VirtualMachineSummary {
  return {
    id: vm.id ?? '',
    hostname: vm.hostname ?? '',
    status: vm.operationStatus ?? 'OPERATION_STATUS_UNSPECIFIED',
    regionId: vm.regionId || undefined,
    city: vm.regionCity || undefined,
    country: vm.regionCountry || undefined,
    provider: vm.providerName || undefined,
    planId: vm.planId || undefined,
    planCode: vm.planCode || undefined,
    billingType: vm.planBillingType || undefined,
    vcpus: vm.cpu || undefined,
    memoryMb: vm.memory || undefined,
    ipv4: vm.ipv4 || undefined,
    ipv6: vm.ipv6 || undefined,
    additionalIpv4: (vm.additionalIpv4 ?? [])
      .map(a => a.ipAddress ?? '')
      .filter(Boolean),
    distro: vm.distro || undefined,
    tags: vm.tags ?? [],
    createdAt: vm.createTime || undefined,
  };
}

export function toSnapshotSummary(s: Snapshot): SnapshotSummary {
  return {
    id: s.id ?? s.snapshotId ?? '',
    name: s.name || undefined,
    description: s.description || undefined,
    // A new snapshot is SNAPSHOT_STATUS_ACTIVE while it is still being taken;
    // show the operation status until the operation has completed.
    status:
      s.operationStatus &&
      s.operationStatus !== 'SNAPSHOT_OPERATION_STATUS_COMPLETED' &&
      s.operationStatus !== 'SNAPSHOT_OPERATION_STATUS_UNSPECIFIED'
        ? s.operationStatus
        : s.snapshotStatus || undefined,
    createdAt: s.createdAt || s.timestamps?.createTime || undefined,
  };
}

export function toDnsRecordSummary(r: DNSRecord): DnsRecordSummary {
  return {
    name: r.name ?? '',
    type: r.type ?? '',
    ttl: r.ttl || undefined,
    values: r.rdata ?? [],
    system: Boolean(r.system),
  };
}
