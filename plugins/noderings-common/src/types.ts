/**
 * A NodeRings virtual machine as the backend plugin returns it.
 *
 * @public
 */
export interface VirtualMachineSummary {
  id: string;
  hostname: string;
  /** The API's operation status, for example `OPERATION_STATUS_STARTED`. */
  status: string;
  regionId?: string;
  city?: string;
  country?: string;
  provider?: string;
  planId?: string;
  planCode?: string;
  /** `BILLING_TYPE_USAGE` (hourly) or `BILLING_TYPE_SUBSCRIPTION`. */
  billingType?: string;
  vcpus?: number;
  /** Memory in MB. */
  memoryMb?: number;
  ipv4?: string;
  ipv6?: string;
  additionalIpv4: string[];
  distro?: string;
  tags: string[];
  createdAt?: string;
}

/**
 * A snapshot of a NodeRings virtual machine.
 *
 * @public
 */
export interface SnapshotSummary {
  id: string;
  name?: string;
  description?: string;
  status?: string;
  createdAt?: string;
}

/**
 * A record of a NodeRings DNS zone.
 *
 * @public
 */
export interface DnsRecordSummary {
  name: string;
  type: string;
  ttl?: number;
  values: string[];
  system: boolean;
}

/**
 * Response of `GET /api/noderings/entity/virtual-machines`.
 *
 * @public
 */
export interface EntityVirtualMachinesResponse {
  items: VirtualMachineSummary[];
  /** True when the backend allows start, stop and restart (`noderings.allowPowerActions`). */
  powerActionsEnabled: boolean;
}

/**
 * Response of `GET /api/noderings/virtual-machines/:id/snapshots`.
 *
 * @public
 */
export interface SnapshotsResponse {
  items: SnapshotSummary[];
}

/**
 * Response of `GET /api/noderings/entity/dns-records`.
 *
 * @public
 */
export interface DnsRecordsResponse {
  zoneId: string;
  items: DnsRecordSummary[];
}

/**
 * A power action.
 *
 * @public
 */
export type PowerAction = 'start' | 'stop' | 'restart';

/**
 * Response of `GET /api/noderings/health`.
 *
 * @public
 */
export interface HealthResponse {
  ok: boolean;
  organizationName?: string;
}

/**
 * Short labels of the API's operation statuses.
 *
 * @public
 */
export const VM_STATUS_LABELS: Record<string, string> = {
  OPERATION_STATUS_CREATED: 'Created',
  OPERATION_STATUS_STARTED: 'Running',
  OPERATION_STATUS_STOPPED: 'Stopped',
  OPERATION_STATUS_DELETED: 'Deleted',
  OPERATION_STATUS_RESTARTED: 'Restarted',
  OPERATION_STATUS_REINSTALLING: 'Reinstalling',
};

/**
 * A short label for an operation status.
 *
 * @public
 */
export function vmStatusLabel(status: string): string {
  return (
    VM_STATUS_LABELS[status] ??
    (status.replace(/^OPERATION_STATUS_/, '').toLowerCase() || 'unknown')
  );
}
